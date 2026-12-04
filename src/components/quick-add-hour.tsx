"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { createTimeEntry } from "@/lib/actions/time-entries";
import { todayISO } from "@/lib/dates";

export function QuickAddHourButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function addHour() {
    const formData = new FormData();
    formData.set("projectId", projectId);
    formData.set("date", todayISO());
    formData.set("hours", "1");

    startTransition(async () => {
      try {
        const result = await createTimeEntry(formData);
        if (result.ok) {
          toast.success("+1 ч добавлено");
          router.refresh();
        } else if (isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        toast.error("Не удалось добавить час");
      }
    });
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={addHour}
      disabled={pending}
      className="h-6 px-2 text-[11px] tabular"
      title="Добавить 1 час за сегодня"
    >
      {pending ? "…" : "+1 ч"}
    </Button>
  );
}
