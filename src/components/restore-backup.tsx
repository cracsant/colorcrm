"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cancelPendingRestore, restoreFromBackup } from "@/lib/actions/backup";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";

const CONFIRM_WORD = "восстановить";

export async function waitForServerRestart(): Promise<boolean> {
  // Даём процессу время завершить старый сервер до начала опроса.
  await new Promise((resolve) => setTimeout(resolve, 1500));

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      if (response.ok) return true;
    } catch {
      // Сервер ещё перезапускается — ждём следующую попытку.
    }
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
  return false;
}

/** Восстановление разрушительное, поэтому просим ввести слово, а не нажать «Да». */
export function RestoreBackupButton({ name }: { name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [restarting, setRestarting] = useState(false);
  const [pending, startTransition] = useTransition();
  const ready = typed.trim().toLowerCase() === CONFIRM_WORD;

  function handleOpenChange(nextOpen: boolean) {
    if (restarting) return;
    setOpen(nextOpen);
    if (!nextOpen) setTyped("");
  }

  function onRestore() {
    const formData = new FormData();
    formData.set("name", name);

    startTransition(async () => {
      try {
        const result = await restoreFromBackup(formData);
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
          toast.message("Перезапускаю сервер для применения копии…");
          const backUp = await waitForServerRestart();
          if (backUp) {
            window.location.reload();
          } else {
            setRestarting(false);
            handleOpenChange(false);
            toast.warning("Сервер ещё перезапускается — обновите страницу через пару секунд.");
          }
        } else {
          handleOpenChange(false);
          toast.success("Восстановление заказано", {
            description: "Перезапустите сервер, чтобы база заменилась при старте.",
          });
          router.refresh();
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        toast.error("Не удалось заказать восстановление");
      }
    });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => handleOpenChange(true)}
        aria-label={`Восстановить из копии ${name}`}
        title={`Восстановить из копии ${name}`}
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </Button>

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title="Восстановить базу из копии"
        description={name}
      >
        {restarting ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center text-sm">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
            <p className="font-medium">Перезапускаю сервер для применения копии…</p>
            <p className="text-xs text-muted">
              Обычно это занимает 2–3 секунды. Страница обновится автоматически.
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              Текущая база будет заменена этой копией. Все проекты, платежи и часы, добавленные
              после неё, исчезнут. Копия текущей базы сохранится автоматически — файл
              <span className="font-medium"> crm-before-restore-*.db</span> в папке бэкапов.
            </div>

            <p className="text-xs text-muted">
              После подтверждения сервер автоматически перезапустится (2–3 секунды), подменит файл
              базы и обновит страницу.
            </p>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (ready && !pending) onRestore();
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
                  onClick={() => handleOpenChange(false)}
                  disabled={pending}
                >
                  Отмена
                </Button>
                <Button type="submit" variant="danger" disabled={!ready || pending}>
                  {pending ? "Заказываю…" : "Восстановить"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Dialog>
    </>
  );
}

export function CancelRestoreButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      try {
        const result = await cancelPendingRestore();
        if (result.ok) {
          toast.success("Восстановление отменено");
          router.refresh();
        } else if (isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        toast.error("Не удалось отменить восстановление");
      }
    });
  }

  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={pending}>
      {pending ? "Отменяю…" : "Отменить"}
    </Button>
  );
}
