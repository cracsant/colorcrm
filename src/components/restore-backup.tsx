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
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { useI18n } from "@/lib/i18n/client";

export async function waitForServerRestart(): Promise<boolean> {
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

export function RestoreBackupButton({ name }: { name: string }) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const d = dict.dialogs.restoreBackup;
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [restarting, setRestarting] = useState(false);
  const [pending, startTransition] = useTransition();
  const ready = typed.trim().toLowerCase() === d.confirmWord;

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
            handleOpenChange(false);
            toast.warning(d.restartingTimeoutWarning);
          }
        } else {
          handleOpenChange(false);
          toast.success(d.manualQueuedToast);
          router.refresh();
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        toast.error(d.restoreError);
      }
    });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => handleOpenChange(true)}
        aria-label={dict.settings.backupsRestoreTitle(name)}
        title={dict.settings.backupsRestoreTitle(name)}
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange} title={d.dialogTitle} description={name}>
        {restarting ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center text-sm">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
            <p className="font-medium">{d.restartingOverlayTitle}</p>
            <p className="text-xs text-muted">{d.restartingOverlaySubtitle}</p>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-warning/35 bg-warning/10 p-3 text-xs text-warning">
              {d.warningBanner}
            </div>

            <p className="text-xs text-muted">{d.autoRestartParagraph}</p>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (ready && !pending) onRestore();
              }}
              className="space-y-4"
            >
              <Field label={d.confirmInstruction(d.confirmWord)}>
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
                  onClick={() => handleOpenChange(false)}
                  disabled={pending}
                >
                  {dict.common.cancel}
                </Button>
                <Button type="submit" variant="danger" disabled={!ready || pending}>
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

export function CancelRestoreButton() {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const d = dict.dialogs.restoreBackup;
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      try {
        const result = await cancelPendingRestore();
        if (result.ok) {
          toast.success(d.cancelledToast);
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        toast.error(d.cancelError);
      }
    });
  }

  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={pending}>
      {pending ? d.cancelling : d.cancelButton}
    </Button>
  );
}
