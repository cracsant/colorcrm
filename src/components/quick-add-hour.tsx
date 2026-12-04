"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { createTimeEntry } from "@/lib/actions/time-entries";
import { todayISO } from "@/lib/dates";
import { useI18n } from "@/lib/i18n/client";

export function QuickAddHourButton({
  projectId,
  projectTitle,
}: {
  projectId: string;
  projectTitle?: string;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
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
          toast.success(
            projectTitle
              ? dict.dialogs.timeEntry.quickAddedToast(projectTitle)
              : dict.dialogs.timeEntry.createdToast,
          );
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        toast.error(dict.dialogs.timeEntry.quickAddError);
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
      title={dict.dialogs.timeEntry.quickButtonTitle}
    >
      {pending ? "…" : dict.dialogs.timeEntry.quickButtonLabel}
    </Button>
  );
}
