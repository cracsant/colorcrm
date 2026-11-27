"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Клиентская GET-форма, которая автоматически отправляется при изменении
 * select, checkbox, month и date — без лишней кнопки «Фильтр».
 *
 * Отправляет через router.push, отбрасывая пустые поля, чтобы URL оставался чистым.
 */
export function AutoSubmitForm({
  children,
  className,
  ...props
}: React.FormHTMLAttributes<HTMLFormElement>) {
  const router = useRouter();
  const pathname = usePathname();

  function handleChange(event: React.ChangeEvent<HTMLFormElement>) {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    if (target.tagName === "SELECT") {
      event.currentTarget.requestSubmit();
      return;
    }

    if (target.tagName === "INPUT") {
      const type = (target as HTMLInputElement).type;
      if (type === "checkbox" || type === "month" || type === "date") {
        event.currentTarget.requestSubmit();
      }
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const [key, value] of formData.entries()) {
      if (typeof value === "string" && value.trim() !== "") {
        params.append(key, value.trim());
      }
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <form
      method="get"
      onChange={handleChange}
      onSubmit={handleSubmit}
      className={className}
      {...props}
    >
      {children}
    </form>
  );
}
