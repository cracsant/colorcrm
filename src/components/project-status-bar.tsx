"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { StatusAge } from "@/components/status-age";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { updateProjectStatus } from "@/lib/actions/projects";
import { getProjectStatusLabel, PROJECT_STATUSES } from "@/lib/constants";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const ACTIVE_TONE: Record<string, string> = {
  DISCUSSION: "border-border-strong bg-surface-2 text-text",
  AWAITING_MATERIAL: "border-warning/50 bg-warning/12 text-warning",
  IN_PROGRESS: "border-accent/60 bg-accent/15 text-accent",
  REVIEW: "border-warning/50 bg-warning/12 text-warning",
  REVISIONS: "border-warning/50 bg-warning/12 text-warning",
  DELIVERY: "border-success/50 bg-success/12 text-success",
};

const ACTIVE_DOT: Record<string, string> = {
  DISCUSSION: "bg-text",
  AWAITING_MATERIAL: "bg-warning",
  IN_PROGRESS: "bg-accent",
  REVIEW: "bg-warning",
  REVISIONS: "bg-warning",
  DELIVERY: "bg-success",
};

export function ProjectStatusBar({
  projectId,
  status,
  statusChangedAt,
  disabled = false,
}: {
  projectId: string;
  status: string;
  statusChangedAt: number;
  disabled?: boolean;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const p = dict.projectDetail;
  const [value, setValue] = useState(status);
  const [changedAt, setChangedAt] = useState(statusChangedAt);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setValue(status);
  }, [status]);

  useEffect(() => {
    setChangedAt(statusChangedAt);
  }, [statusChangedAt]);

  const currentIndex = (PROJECT_STATUSES as readonly string[]).indexOf(value);

  function selectStatus(next: string) {
    if (disabled || next === value || pending) return;
    const previous = value;
    const previousChangedAt = changedAt;
    setValue(next);
    setChangedAt(Date.now());

    const formData = new FormData();
    formData.set("id", projectId);
    formData.set("status", next);

    startTransition(async () => {
      try {
        const result = await updateProjectStatus(formData);
        if (result.ok) {
          toast.success(p.statusUpdated);
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          setValue(previous);
          setChangedAt(previousChangedAt);
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        setValue(previous);
        setChangedAt(previousChangedAt);
        toast.error(p.statusUpdateError);
      }
    });
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
          {p.statusSectionLabel}
          {disabled ? p.statusDisabledHint : ""}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span>{p.inStatusLabel}</span>
          <StatusAge since={changedAt} className="text-xs" />
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label={p.statusAriaLabel}
        className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6"
      >
        {PROJECT_STATUSES.map((item, index) => {
          const isCurrent = item === value;
          const isPassed = currentIndex > -1 && index < currentIndex;

          return (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={isCurrent}
              disabled={pending || disabled}
              onClick={() => selectStatus(item)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default disabled:opacity-70",
                isCurrent
                  ? cn(
                      "font-medium shadow-xs",
                      ACTIVE_TONE[item] ?? "border-accent bg-accent/15 text-accent",
                    )
                  : isPassed
                    ? cn(
                        "border-border bg-surface-2/60 text-text/85",
                        !disabled && "hover:border-border-strong hover:bg-surface-2",
                      )
                    : cn(
                        "border-border/70 bg-bg/50 text-muted",
                        !disabled &&
                          "hover:border-border-strong hover:bg-surface-2/60 hover:text-text",
                      ),
              )}
            >
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px]",
                  isCurrent
                    ? "bg-current/15"
                    : isPassed
                      ? "bg-success/15 text-success"
                      : "border border-border text-muted",
                )}
                aria-hidden="true"
              >
                {isPassed ? (
                  <Check className="h-2.5 w-2.5" />
                ) : isCurrent ? (
                  <span
                    className={cn("h-1.5 w-1.5 rounded-full", ACTIVE_DOT[item] ?? "bg-accent")}
                  />
                ) : (
                  index + 1
                )}
              </span>
              <span className="truncate">{getProjectStatusLabel(item, locale)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
