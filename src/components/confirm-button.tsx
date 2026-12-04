"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import type { ActionResult } from "@/lib/actions/types";
import { useI18n } from "@/lib/i18n/client";

export type ConfirmDetail = {
  label: React.ReactNode;
  key?: string;
  muted?: boolean;
};

export function ConfirmButton({
  action,
  fields,
  label,
  confirmTitle,
  confirmText,
  details,
  destructive = false,
  variant,
  size = "sm",
  successText,
  icon,
  iconOnly = false,
  ariaLabel,
  title,
  redirectTo,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  fields: Record<string, string>;
  label: string;
  confirmTitle?: string;
  confirmText?: string;
  details?: ConfirmDetail[];
  destructive?: boolean;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  successText?: string;
  icon?: React.ReactNode;
  iconOnly?: boolean;
  ariaLabel?: string;
  title?: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) setError(null);
  }

  function run() {
    const formData = new FormData();
    for (const [key, value] of Object.entries(fields)) formData.set(key, value);
    setError(null);

    startTransition(async () => {
      try {
        const result = await action(formData);
        if (result.ok) {
          handleOpenChange(false);
          toast.success(successText ?? dict.common.done);
          if (redirectTo) router.push(redirectTo);
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          setError(result.error);
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        const message = dict.errors.genericRetry;
        setError(message);
        toast.error(message);
      }
    });
  }

  return (
    <>
      <Button
        variant={variant ?? (destructive ? "danger" : "ghost")}
        size={size}
        className={iconOnly ? "h-8 w-8 px-0" : undefined}
        onClick={() => handleOpenChange(true)}
        disabled={pending}
        aria-label={ariaLabel ?? title ?? label}
        title={title ?? (icon || iconOnly ? label : undefined)}
      >
        {icon ?? label}
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange} title={confirmTitle ?? label}>
        <div className="space-y-4 text-sm">
          {confirmText ? <p className="text-muted">{confirmText}</p> : null}

          {details && details.length > 0 ? (
            <ul className="space-y-1 rounded-xl border border-border bg-surface-2/80 px-3.5 py-2.5">
              {details.map((item, index) => (
                <li
                  key={item.key ?? (typeof item.label === "string" ? item.label : index)}
                  className={item.muted ? "text-xs text-muted" : "text-xs text-text"}
                >
                  {item.label}
                </li>
              ))}
            </ul>
          ) : null}

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => handleOpenChange(false)}
              autoFocus
              disabled={pending}
            >
              {dict.common.cancel}
            </Button>
            <Button variant={destructive ? "danger" : "default"} onClick={run} disabled={pending}>
              {pending ? "…" : label}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
