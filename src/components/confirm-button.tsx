"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import type { ActionResult } from "@/lib/actions/types";

export type ConfirmDetail = {
  /** Что исчезнет: «Долг 75 000 ₽», «3 платежа». */
  label: React.ReactNode;
  key?: string;
  /** Приглушённый вариант для второстепенных строк. */
  muted?: boolean;
};

/**
 * Кнопка действия с подтверждением в своём диалоге.
 *
 * Раньше подтверждение шло через `window.confirm`: системное окно выпадает из
 * интерфейса и не даёт показать, что именно исчезнет вместе с объектом.
 *
 * Компонент используется не только для удаления — им же делаются «В архив»,
 * «Вернуть» и удаление доплат, платежей, часов, кругов правок. Поэтому
 * `destructive` отдельным флагом, а не выводом из `variant`.
 */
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
  successText = "Удалено",
  icon,
  iconOnly = false,
  ariaLabel,
  title,
  redirectTo,
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  fields: Record<string, string>;
  /** Текст на кнопке. */
  label: string;
  /** Заголовок диалога; по умолчанию — сам текст кнопки. */
  confirmTitle?: string;
  /** Описание последствий под заголовком. */
  confirmText?: string;
  /** Состав того, что исчезнет или изменится. */
  details?: ConfirmDetail[];
  /** Красная кнопка подтверждения: только для необратимых действий. */
  destructive?: boolean;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  successText?: string;
  /** Иконка вместо текста: в таблицах текстовая кнопка в каждой строке шумит. */
  icon?: React.ReactNode;
  /** Компактная квадратная кнопка только с иконкой. */
  iconOnly?: boolean;
  ariaLabel?: string;
  title?: string;
  /** Куда перейти после успеха — например, со страницы удалённого проекта. */
  redirectTo?: string;
}) {
  const router = useRouter();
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
          toast.success(successText);
          if (redirectTo) router.push(redirectTo);
          router.refresh();
        } else if (isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          setError(result.error);
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        const message = "Произошла ошибка. Попробуйте ещё раз.";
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
            <ul className="space-y-1 rounded-md bg-surface-2 px-3 py-2">
              {details.map((item, index) => (
                <li
                  key={item.key ?? (typeof item.label === "string" ? item.label : index)}
                  className={item.muted ? "text-xs text-muted" : "text-xs"}
                >
                  {item.label}
                </li>
              ))}
            </ul>
          ) : null}

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <div className="flex justify-end gap-2">
            {/* Фокус по умолчанию на безопасном действии: Enter не удалит. */}
            <Button
              variant="secondary"
              onClick={() => handleOpenChange(false)}
              autoFocus
              disabled={pending}
            >
              Отмена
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
