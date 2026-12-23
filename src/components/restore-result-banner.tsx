"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dismissRestoreResult } from "@/lib/actions/backup";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { useI18n } from "@/lib/i18n/client";
import type { RestoreResult } from "@/lib/restore";

export function RestoreResultBanner({ result }: { result: RestoreResult }) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const d = dict.dialogs.restoreBackup;
  const [pending, startTransition] = useTransition();

  function dismiss() {
    startTransition(async () => {
      try {
        const res = await dismissRestoreResult();
        if (res.ok) {
          router.refresh();
        } else if (isAuthExpiredResult(res)) {
          toast.error(res.error);
          redirectToLogin();
        } else {
          toast.error(res.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        toast.error(d.dismissNoticeError);
      }
    });
  }

  const resolvedError =
    result.errorCode === "pending_missing"
      ? d.restoreErrorPendingMissing
      : result.errorCode === "corrupt"
        ? d.restoreErrorCorrupt
        : result.errorCode === "safety_backup_failed"
          ? d.restoreErrorSafetyBackupFailed
          : result.errorCode === "replace_failed"
            ? d.restoreErrorReplaceFailed
            : result.error;

  return (
    <Card className={result.ok ? "border-success/40" : "border-danger/40"}>
      <CardHeader>
        <CardTitle
          className={`flex items-center gap-2 ${result.ok ? "text-success" : "text-danger"}`}
        >
          {result.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {result.ok ? d.restoreResultOkTitle : d.restoreResultFailTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted">
          {result.ok ? (
            <>
              {d.restoreResultSuccess(result.source)} {d.restoreResultSafetyNote}
            </>
          ) : (
            <>
              {d.restoreResultError(result.source, resolvedError)} {d.restoreResultUntouchedNote}
            </>
          )}
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={dismiss} disabled={pending}>
          {d.dismissButton}
        </Button>
      </CardContent>
    </Card>
  );
}
