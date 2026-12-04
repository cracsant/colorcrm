"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { createBackup } from "@/lib/actions/backup";
import { useI18n } from "@/lib/i18n/client";

export function BackupButton() {
  const { locale, dict } = useI18n();
  const s = dict.settings;
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    try {
      const result = await createBackup();
      if (result.ok) {
        toast.success(result.data ? s.backupCreatedToast : dict.errors.dbNotCreatedYet);
      } else if (isAuthExpiredResult(result)) {
        toast.error(result.error);
        redirectToLogin();
      } else {
        toast.error(result.error);
      }
    } catch {
      if (await redirectIfUnauthenticated(locale)) return;
      toast.error(s.backupCreateError);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={pending}>
      {pending ? s.creatingBackup : s.createBackupButton}
    </Button>
  );
}

export function CopyPath({ path }: { path: string }) {
  const { dict } = useI18n();
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard
          .writeText(path)
          .then(() => toast.success(dict.settings.pathCopied))
          .catch(() => toast.error(dict.errors.operationFailed));
      }}
      className="break-all rounded-lg border border-border bg-surface-2/80 px-2.5 py-1.5 text-left font-mono text-xs text-muted transition-colors hover:border-border-strong hover:text-text"
      title={dict.settings.copyPathTitle}
    >
      {path}
    </button>
  );
}
