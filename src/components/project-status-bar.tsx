"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { updateProjectStatus } from "@/lib/actions/projects";
import { getProjectStatusLabel, PROJECT_STATUSES, STATUS_DOT_CLASS } from "@/lib/constants";
import { formatTimestampSmart } from "@/lib/dates";
import { useI18n, useTodayIso } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function ProjectStatusBar({
  projectId,
  status,
  createdAt,
  statusChangedAt,
  disabled = false,
}: {
  projectId: string;
  status: string;
  createdAt: number;
  statusChangedAt: number;
  disabled?: boolean;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const currentYear = Number(useTodayIso().slice(0, 4));
  const p = dict.projectDetail;
  const [override, setOverride] = useState<{
    baseStatus: string;
    baseChangedAt: number;
    status: string;
    changedAt: number;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  const isOverrideValid =
    override !== null &&
    override.baseStatus === status &&
    override.baseChangedAt === statusChangedAt;
  const value = isOverrideValid ? override.status : status;
  const changedAt = isOverrideValid ? override.changedAt : statusChangedAt;

  const currentIndex = (PROJECT_STATUSES as readonly string[]).indexOf(value);

  function handleSelectStatus(next: string, now: number) {
    if (disabled || next === value || pending) return;
    setOverride({
      baseStatus: status,
      baseChangedAt: statusChangedAt,
      status: next,
      changedAt: now,
    });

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
          setOverride(null);
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        setOverride(null);
        toast.error(p.statusUpdateError);
      }
    });
  }

  const createdDate = formatTimestampSmart(createdAt, currentYear, locale);
  const statusDate = formatTimestampSmart(changedAt, currentYear, locale);

  return (
    <div className="rounded-xl border border-border bg-surface p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
          {p.statusSectionLabel}
          {disabled ? p.statusDisabledHint : ""}
        </span>
        <span className="text-xs text-muted">
          {p.createdAtLabel(createdDate)} · {p.inStatusSinceLabel(statusDate)}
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
              onClick={() => handleSelectStatus(item, Date.now())}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default disabled:opacity-70",
                isCurrent
                  ? "border-border-strong bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  : isPassed
                    ? cn(
                        "border-border bg-surface-2/40 text-text/80",
                        !disabled && "hover:border-border-strong hover:bg-surface-2/80",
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
                    ? "bg-surface-3/80"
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
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      STATUS_DOT_CLASS[item] ?? "bg-accent",
                    )}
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
