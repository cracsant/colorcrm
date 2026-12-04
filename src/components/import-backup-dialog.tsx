"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, FileUp, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { waitForServerRestart } from "@/components/restore-backup";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { confirmDatabaseImport } from "@/lib/actions/backup";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import type { ImportPreview } from "@/lib/backup-transfer";
import { cn } from "@/lib/utils";

const CONFIRM_WORD = "импортировать";

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}

export function ImportBackupDialog() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [typed, setTyped] = useState("");
  const [draggingOver, setDraggingOver] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [pending, startTransition] = useTransition();

  const readyToConfirm = typed.trim().toLowerCase() === CONFIRM_WORD;

  function cleanupStagingOnServer() {
    fetch("/api/backup/import", { method: "DELETE" }).catch(() => {
      // Игнорируем сетевую ошибку при отмене.
    });
  }

  function resetState(discardStaging: boolean) {
    if (discardStaging && preview) {
      cleanupStagingOnServer();
    }
    setSelectedFile(null);
    setUploadError(null);
    setPreview(null);
    setTyped("");
    setDraggingOver(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleOpenChange(nextOpen: boolean) {
    if (restarting || uploading) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      resetState(true);
    }
  }

  async function onInspectFile() {
    if (!selectedFile || uploading) return;

    setUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.set("file", selectedFile);

      const response = await fetch("/api/backup/import", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => null)) as
        { ok: true; preview: ImportPreview } | { ok: false; error?: string } | null;

      if (response.ok && data?.ok) {
        setPreview(data.preview);
        setTyped("");
      } else {
        setUploadError((data && !data.ok && data.error) || "Не удалось проверить файл базы данных");
      }
    } catch {
      setUploadError("Не удалось загрузить файл на сервер");
    } finally {
      setUploading(false);
    }
  }

  function onConfirmImport() {
    if (!preview || !readyToConfirm) return;
    const token = preview.token;

    startTransition(async () => {
      try {
        const result = await confirmDatabaseImport(token);
        if (!result.ok) {
          if (isAuthExpiredMessage(result.error)) {
            toast.error(result.error);
            redirectToLogin();
            return;
          }
          toast.error(result.error);
          return;
        }

        if (result.data?.autoRestart) {
          setRestarting(true);
          toast.message("Перезапускаю сервер для применения базы…");
          const backUp = await waitForServerRestart();
          if (backUp) {
            window.location.reload();
          } else {
            setRestarting(false);
            setOpen(false);
            resetState(false);
            toast.warning("Сервер ещё перезапускается — обновите страницу через пару секунд.");
          }
        } else {
          setOpen(false);
          resetState(false);
          toast.success("Импорт заказан", {
            description: "Перезапустите сервер, чтобы импортированная база применилась при старте.",
          });
          router.refresh();
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        toast.error("Не удалось применить импортированную базу");
      }
    });
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => handleOpenChange(true)}>
        <Upload className="h-4 w-4" /> Импортировать .db
      </Button>

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title="Импорт базы данных"
        description="Перенос со старой версии или восстановление из локальной копии (.db)"
      >
        {restarting ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center text-sm">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
            <p className="font-medium">Перезапускаю сервер для применения базы…</p>
            <p className="text-xs text-muted">
              Обычно это занимает 2–3 секунды. Страница обновится автоматически.
            </p>
          </div>
        ) : !preview ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-md border border-border bg-surface-2 p-3 text-xs text-muted">
              <p className="font-medium text-text">Переносите данные из старой Windows-версии?</p>
              <p className="mt-1">
                Откройте старую CRM → «Настройки» → «Сделать копию» и выберите свежий файл из папки{" "}
                <code className="rounded bg-surface px-1 text-text/90">data\backups\</code> — в нём
                гарантированно собраны все данные в одном файле.
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="import-db-file"
                onDragOver={(event) => {
                  event.preventDefault();
                  setDraggingOver(true);
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setDraggingOver(false);
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDraggingOver(false);
                  const file = event.dataTransfer.files?.[0] ?? null;
                  if (file) {
                    setSelectedFile(file);
                    setUploadError(null);
                  }
                }}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center transition-colors",
                  draggingOver
                    ? "border-accent bg-accent/10"
                    : "border-border bg-surface-2/50 hover:border-accent/60 hover:bg-surface-2",
                )}
              >
                <FileUp className="h-5 w-5 text-muted" />
                {selectedFile ? (
                  <>
                    <span className="max-w-full truncate text-sm font-medium text-text">
                      {selectedFile.name}
                    </span>
                    <span className="text-xs text-muted">
                      {formatFileSize(selectedFile.size)} · нажмите, чтобы выбрать другой файл
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-sm font-medium text-text">Выберите файл .db</span>
                    <span className="text-xs text-muted">SQLite база ColorCRM, до 50 МБ</span>
                  </>
                )}
              </label>
              <input
                ref={inputRef}
                id="import-db-file"
                type="file"
                accept=".db,application/x-sqlite3,application/octet-stream"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  setUploadError(null);
                }}
              />
            </div>

            {uploadError ? (
              <div
                role="alert"
                className="rounded-md border border-danger/40 bg-danger/10 p-3 text-xs text-danger"
              >
                {uploadError}
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => handleOpenChange(false)}
                disabled={uploading}
              >
                Отмена
              </Button>
              <Button onClick={onInspectFile} disabled={!selectedFile || uploading}>
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Проверяю…
                  </>
                ) : (
                  "Проверить файл"
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="rounded-md border border-border bg-surface-2 p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  Файл проверен: {preview.filename} ({formatFileSize(preview.sizeBytes)})
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded bg-surface px-2 py-2">
                  <p className="text-lg font-semibold tabular">{preview.projectsCount}</p>
                  <p className="text-[11px] text-muted">проектов</p>
                </div>
                <div className="rounded bg-surface px-2 py-2">
                  <p className="text-lg font-semibold tabular">{preview.paymentsCount}</p>
                  <p className="text-[11px] text-muted">платежей</p>
                </div>
                <div className="rounded bg-surface px-2 py-2">
                  <p className="text-lg font-semibold tabular">{preview.timeEntriesCount}</p>
                  <p className="text-[11px] text-muted">записей часов</p>
                </div>
              </div>

              {preview.extrasCount > 0 || preview.revisionsCount > 0 ? (
                <p className="mt-2 text-center text-xs text-muted">
                  Доплат: {preview.extrasCount} · Кругов правок: {preview.revisionsCount}
                </p>
              ) : null}

              {preview.needsMigration ? (
                <p className="mt-2.5 rounded border border-border bg-surface px-2.5 py-1.5 text-xs text-muted">
                  Обнаружена база более старой версии — миграции схемы применятся автоматически
                  после перезапуска.
                </p>
              ) : null}
            </div>

            {preview.projectsCount === 0 ? (
              <div className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  В этом файле 0 проектов. Если вы переносите базу с Windows, убедитесь, что выбрали
                  копию из <code className="font-medium">data\backups\</code>, а не пустой{" "}
                  <code className="font-medium">crm.db</code> без файла{" "}
                  <code className="font-medium">-wal</code>.
                </span>
              </div>
            ) : null}

            <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              Текущая база будет заменена этим файлом. Копия текущей базы сохранится автоматически —
              файл <span className="font-medium">crm-before-restore-*.db</span> в папке бэкапов.
              Текущая сессия входа сохранится.
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (readyToConfirm && !pending) onConfirmImport();
              }}
              className="space-y-4"
            >
              <Field label={`Введите «${CONFIRM_WORD}», чтобы подтвердить`}>
                <Input
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  placeholder={CONFIRM_WORD}
                  autoComplete="off"
                />
              </Field>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => resetState(true)}
                  disabled={pending}
                >
                  Назад
                </Button>
                <Button type="submit" variant="danger" disabled={!readyToConfirm || pending}>
                  {pending ? "Применяю…" : "Импортировать"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Dialog>
    </>
  );
}
