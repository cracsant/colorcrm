"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dismissRestoreResult } from "@/lib/actions/backup";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import type { RestoreResult } from "@/lib/restore";

export function RestoreResultBanner({ result }: { result: RestoreResult }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function dismiss() {
    startTransition(async () => {
      try {
        const res = await dismissRestoreResult();
        if (res.ok) {
          router.refresh();
        } else if (isAuthExpiredMessage(res.error)) {
          toast.error(res.error);
          redirectToLogin();
        } else {
          toast.error(res.error);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        toast.error("Не удалось скрыть уведомление");
      }
    });
  }

  return (
    <Card className={result.ok ? "border-success/40" : "border-danger/40"}>
      <CardHeader>
        <CardTitle
          className={`flex items-center gap-2 ${result.ok ? "text-success" : "text-danger"}`}
        >
          {result.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {result.ok ? "База восстановлена" : "Восстановление отменено"}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted">
          {result.ok ? (
            <>
              Успешно применена копия <span className="font-medium text-text">{result.source}</span>
              . Предыдущая база сохранена как{" "}
              <span className="font-medium text-text">crm-before-restore-*.db</span>.
            </>
          ) : (
            <>
              Не удалось применить <span className="font-medium text-text">{result.source}</span>
              {result.error ? `: ${result.error}` : ""}. Рабочая база осталась нетронутой.
            </>
          )}
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={dismiss} disabled={pending}>
          Понятно
        </Button>
      </CardContent>
    </Card>
  );
}
