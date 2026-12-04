"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import type { ActionResult } from "@/lib/actions/types";

export function useActionForm(
  action: (formData: FormData) => Promise<ActionResult<unknown>>,
  options?: { onSuccess?: (data?: unknown) => void },
) {
  const router = useRouter();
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
        } else if (isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          setError(result.error);
          setFieldErrors(result.fieldErrors ?? {});
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        const message = "Произошла ошибка. Попробуйте ещё раз.";
        setError(message);
        toast.error(message);
      }
    });
  }

  return { onSubmit, error, fieldErrors, pending, reset };
}
