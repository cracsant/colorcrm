"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/actions/types";

export function ConfirmButton({
  action,
  fields,
  label,
  confirmText,
  variant = "ghost",
  size = "sm",
  successText = "Удалено",
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  fields: Record<string, string>;
  label: string;
  confirmText: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  successText?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onClick() {
    if (!window.confirm(confirmText)) return;

    const formData = new FormData();
    for (const [key, value] of Object.entries(fields)) formData.set(key, value);

    startTransition(async () => {
      const result = await action(formData);
      if (result.ok) {
        toast.success(successText);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Button variant={variant} size={size} onClick={onClick} disabled={pending}>
      {pending ? "…" : label}
    </Button>
  );
}
