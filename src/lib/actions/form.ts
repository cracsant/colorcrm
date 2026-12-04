"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import type { ActionResult } from "@/lib/actions/types";
import { useI18n } from "@/lib/i18n/client";

export function useActionForm(
  action: (formData: FormData) => Promise<ActionResult<unknown>>,
  options?: { onSuccess?: (data?: unknown) => void },
) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [pending, startTransition] = React.useTransition();

  const reset = React.useCallback(() => {
    setError(null);
    setFieldErrors({});
  }, []);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    setFieldErrors({});

    startTransition(async () => {
      try {
        const result = await action(formData);
        if (result.ok) {
          options?.onSuccess?.(result.data);
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          setError(result.error);
          setFieldErrors(result.fieldErrors ?? {});
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        const message = dict.errors.genericRetry;
        setError(message);
        toast.error(message);
      }
    });
  }

  return { onSubmit, error, fieldErrors, pending, reset };
}
