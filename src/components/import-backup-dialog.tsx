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
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import type { ImportPreview } from "@/lib/backup-transfer";
import type { Locale } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

function formatFileSize(bytes: number, locale: Locale): string {
  const mbUnit = locale === "en" ? "MB" : "МБ";
  const kbUnit = locale === "en" ? "KB" : "КБ";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} ${mbUnit}`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} ${kbUnit}`;
}

export function ImportBackupDialog() {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const d = dict.dialogs.importBackup;
  const r = dict.dialogs.restoreBackup;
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

  const readyToConfirm = typed.trim().toLowerCase() === d.confirmWord;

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

      if (response.status === 401) {
        toast.error(dict.errors.sessionExpired);
        redirectToLogin();
        return;
      }

      const data = (await response.json().catch(() => null)) as
        { ok: true; preview: ImportPreview } | { ok: false; error?: string } | null;

      if (response.ok && data?.ok) {
        setPreview(data.preview);
        setTyped("");
      } else {
        setUploadError((data && !data.ok && data.error) || d.uploadError);
      }
    } catch {
      setUploadError(d.networkError);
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
          if (isAuthExpiredResult(result)) {
            toast.error(result.error);
            redirectToLogin();
            return;
          }
          toast.error(result.error);
          return;
        }

        if (result.data?.autoRestart) {
          setRestarting(true);
          toast.message(d.restartQueuedToast);
          const backUp = await waitForServerRestart();
          if (backUp) {
            window.location.reload();
          } else {
            setRestarting(false);
            setOpen(false);
            resetState(false);
            toast.warning(r.restartingTimeoutWarning);
          }
        } else {
          setOpen(false);
          resetState(false);
          toast.success(d.manualQueuedToast);
          router.refresh();
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        toast.error(d.applyError);
      }
    });
  }

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => handleOpenChange(true)}
        title={d.triggerTitle}
      >
        <Upload className="h-4 w-4" /> {d.triggerButton}
      </Button>

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title={d.dialogTitle}
        description={d.dialogDescription}
      >
        {restarting ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center text-sm">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
            <p className="font-medium">{r.restartingOverlayTitle}</p>
            <p className="text-xs text-muted">{r.restartingOverlaySubtitle}</p>
          </div>
        ) : !preview ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-border bg-surface-2/60 p-3 text-xs text-muted">
              <p className="font-medium text-text">{d.windowsHintTitle}</p>
              <p className="mt-1">{d.windowsHintBody}</p>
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
                  "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
                  draggingOver
                    ? "border-accent bg-accent/10"
                    : "border-border bg-surface-2/40 hover:border-accent/60 hover:bg-surface-2/80",
                )}
              >
                <FileUp className="h-5 w-5 text-muted" />
                {selectedFile ? (
                  <>
                    <span className="max-w-full truncate text-sm font-medium text-text">
                      {selectedFile.name}
                    </span>
                    <span className="text-xs text-muted">
                      {formatFileSize(selectedFile.size, locale)} · {d.dropzoneTapChange}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-sm font-medium text-text">{d.dropzoneSelectTitle}</span>
                    <span className="text-xs text-muted">{d.dropzoneHint}</span>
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
                className="rounded-lg border border-danger/35 bg-danger/10 p-3 text-xs text-danger"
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
                {d.cancelUpload}
              </Button>
              <Button onClick={onInspectFile} disabled={!selectedFile || uploading}>
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> {d.uploading}
                  </>
                ) : (
                  d.inspectButton
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-border bg-surface-2/60 p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {d.verifiedHeader} {preview.filename} ({formatFileSize(preview.sizeBytes, locale)}
                  )
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-surface px-2 py-2">
                  <p className="text-lg font-semibold tabular">{preview.projectsCount}</p>
                  <p className="text-[11px] text-muted">{d.statsProjects}</p>
                </div>
                <div className="rounded-lg bg-surface px-2 py-2">
                  <p className="text-lg font-semibold tabular">{preview.paymentsCount}</p>
                  <p className="text-[11px] text-muted">{d.statsPayments}</p>
                </div>
                <div className="rounded-lg bg-surface px-2 py-2">
                  <p className="text-lg font-semibold tabular">{preview.timeEntriesCount}</p>
                  <p className="text-[11px] text-muted">{d.statsHours}</p>
                </div>
              </div>

              {preview.extrasCount > 0 || preview.revisionsCount > 0 ? (
                <p className="mt-2 text-center text-xs text-muted">
                  {d.statsExtrasRevisions} {preview.extrasCount} / {preview.revisionsCount}
                </p>
              ) : null}

              {preview.needsMigration ? (
                <p className="mt-2.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-muted">
                  {d.needsMigrationNote}
                </p>
              ) : null}
            </div>

            {preview.projectsCount === 0 ? (
              <div className="flex items-start gap-2 rounded-xl border border-warning/35 bg-warning/10 p-3 text-xs text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{d.emptyProjectsWarning}</span>
              </div>
            ) : null}

            <div className="rounded-xl border border-warning/35 bg-warning/10 p-3 text-xs text-warning">
              {d.safetyBackupWarning}
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (readyToConfirm && !pending) onConfirmImport();
              }}
              className="space-y-4"
            >
              <Field label={d.confirmFieldLabel(d.confirmWord)}>
                <Input
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  placeholder={d.confirmWord}
                  autoComplete="off"
                  autoFocus
                />
              </Field>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => resetState(true)}
                  disabled={pending}
                >
                  {dict.common.back}
                </Button>
                <Button type="submit" variant="danger" disabled={!readyToConfirm || pending}>
                  {pending ? d.confirming : d.confirmButton}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Dialog>
    </>
  );
}
