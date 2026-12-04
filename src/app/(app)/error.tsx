"use client";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

export default function AppError({ reset }: { reset: () => void }) {
  const { dict } = useI18n();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-lg font-semibold">{dict.misc.errorTitle}</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        {dict.misc.errorDescriptionPrefix}
        <code className="rounded bg-surface-2 px-1.5 py-0.5 text-xs">
          docker compose logs colorcrm
        </code>
        ).
      </p>
      <Button className="mt-4" onClick={reset}>
        {dict.misc.errorRetry}
      </Button>
    </div>
  );
}
