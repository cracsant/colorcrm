"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/actions/types";

export type ConfirmDetail = {
  /** Что исчезнет: «Долг 75 000 ₽», «3 платежа». */
  label: string;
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
  title?: string;
  /** Куда перейти после успеха — например, со страницы удалённого проекта. */
  redirectTo?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function run() {
    const formData = new FormData();
    for (const [key, value] of Object.entries(fields)) formData.set(key, value);

    startTransition(async () => {
      const result = await action(formData);
      if (result.ok) {
        setOpen(false);
        toast.success(successText);
        if (redirectTo) router.push(redirectTo);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <>
      <Button
        variant={variant ?? (destructive ? "danger" : "ghost")}
        size={size}
        onClick={() => setOpen(true)}
        disabled={pending}
        aria-label={title ?? label}
        title={title ?? (icon ? label : undefined)}
      >
        {icon ?? label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen} title={confirmTitle ?? label}>
        <div className="space-y-4 text-sm">
          {confirmText ? <p className="text-muted">{confirmText}</p> : null}

          {details && details.length > 0 ? (
            <ul className="space-y-1 rounded-md bg-surface-2 px-3 py-2">
              {details.map((item) => (
                <li key={item.label} className={item.muted ? "text-xs text-muted" : "text-xs"}>
                  {item.label}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="flex justify-end gap-2">
            {/* Фокус по умолчанию на безопасном действии: Enter не удалит. */}
            <Button variant="secondary" onClick={() => setOpen(false)} autoFocus disabled={pending}>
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
