"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { DueDate } from "@/components/due-date";
import { Money } from "@/components/money";
import { QuickAddHourButton } from "@/components/quick-add-hour";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { updateProjectStatus } from "@/lib/actions/projects";
import { AWAITING_CLIENT_STATUSES, getProjectStatusLabel, PROJECT_STATUSES } from "@/lib/constants";
import { useI18n } from "@/lib/i18n/client";
import type { ProjectSummary } from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

const STATUS_DOT: Record<string, string> = {
  DISCUSSION: "bg-muted",
  AWAITING_MATERIAL: "bg-warning",
  IN_PROGRESS: "bg-accent",
  REVIEW: "bg-warning",
  REVISIONS: "bg-warning",
  DELIVERY: "bg-success",
};

export function ProjectsKanban({
  rows,
  statuses,
  enableDrag,
}: {
  rows: ProjectSummary[];
  statuses: readonly string[];
  enableDrag: boolean;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const k = dict.kanban;
  const [items, setItems] = useState<ProjectSummary[]>(rows);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setItems(rows);
  }, [rows]);

  function handleDragStart(event: React.DragEvent<HTMLDivElement>, projectId: string) {
    if (!enableDrag) return;
    event.dataTransfer.setData("text/plain", projectId);
    event.dataTransfer.effectAllowed = "move";
    setDraggedId(projectId);
  }

  function handleDragEnd() {
    setDraggedId(null);
    setDragOverStatus(null);
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>, statusKey: string) {
    if (!enableDrag) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverStatus !== statusKey) {
      setDragOverStatus(statusKey);
    }
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>, statusKey: string) {
    if (!enableDrag) return;
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      if (dragOverStatus === statusKey) {
        setDragOverStatus(null);
      }
    }
  }

  function moveCard(projectId: string, nextStatus: string) {
    const current = items.find((item) => item.project.id === projectId);
    if (!current || current.project.status === nextStatus) return;

    const previousStatus = current.project.status;
    const previousChangedAt = current.project.statusChangedAt;
    const now = Date.now();

    setItems((prev) =>
      prev.map((item) =>
        item.project.id === projectId
          ? {
              ...item,
              project: {
                ...item.project,
                status: nextStatus,
                statusChangedAt: now,
              },
            }
          : item,
      ),
    );

    const formData = new FormData();
    formData.set("id", projectId);
    formData.set("status", nextStatus);

    startTransition(async () => {
      try {
        const result = await updateProjectStatus(formData);
        if (result.ok) {
          toast.success(k.statusUpdated);
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          setItems((prev) =>
            prev.map((item) =>
              item.project.id === projectId
                ? {
                    ...item,
                    project: {
                      ...item.project,
                      status: previousStatus,
                      statusChangedAt: previousChangedAt,
                    },
                  }
                : item,
            ),
          );
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        setItems((prev) =>
          prev.map((item) =>
            item.project.id === projectId
              ? {
                  ...item,
                  project: {
                    ...item.project,
                    status: previousStatus,
                    statusChangedAt: previousChangedAt,
                  },
                }
              : item,
          ),
        );
        toast.error(k.statusUpdateError);
      }
    });
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>, nextStatus: string) {
    if (!enableDrag) return;
    event.preventDefault();
    setDragOverStatus(null);
    setDraggedId(null);

    const projectId = event.dataTransfer.getData("text/plain");
    if (!projectId) return;
    moveCard(projectId, nextStatus);
  }

  const singleColumn = statuses.length === 1;

  return (
    <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2 sm:snap-none">
      {statuses.map((statusKey) => {
        const columnItems = items.filter((row) => row.project.status === statusKey);
        const isDragOver = enableDrag && dragOverStatus === statusKey;
        const isClientHold = (AWAITING_CLIENT_STATUSES as readonly string[]).includes(statusKey);

        return (
          <div
            key={statusKey}
            onDragOver={(event) => handleDragOver(event, statusKey)}
            onDragLeave={(event) => handleDragLeave(event, statusKey)}
            onDrop={(event) => handleDrop(event, statusKey)}
            className={cn(
              "flex snap-start flex-col rounded-xl border border-border transition-colors",
              singleColumn
                ? "w-full sm:w-80 sm:shrink-0"
                : "w-[82vw] max-w-[300px] shrink-0 sm:w-[216px] sm:max-w-none xl:w-auto xl:min-w-0 xl:flex-1",
              isClientHold ? "bg-surface/45" : "bg-surface/80",
              isDragOver && "border-accent/60 bg-accent/5 ring-1 ring-accent/40",
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border/80 px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    STATUS_DOT[statusKey] ?? "bg-muted",
                  )}
                  aria-hidden="true"
                />
                <span className="truncate text-xs font-medium text-text">
                  {getProjectStatusLabel(statusKey, locale)}
                </span>
              </div>
              <span className="shrink-0 text-xs tabular text-muted">{columnItems.length}</span>
            </div>

            <div className="flex-1 space-y-2 p-2">
              {columnItems.map((row) => {
                const showUnits = row.project.unitsTotal != null && row.project.unitsTotal > 0;
                const unitsPercent = showUnits
                  ? Math.min(
                      100,
                      Math.round((row.project.unitsDone / row.project.unitsTotal!) * 100),
                    )
                  : 0;
                const showMoney = row.earnedMinor > 0 || row.debtMinor < 0;
                const showMoneyRow = showMoney || showUnits;
                const hasDeadline =
                  row.project.deadlineMode === "FLOATING" ||
                  (row.project.deadlineMode === "DATE" && Boolean(row.project.deadline));
                const canClose =
                  row.project.archivedAt == null && row.project.status === "DELIVERY";
                const canQuickHour =
                  row.project.archivedAt == null &&
                  row.project.billingType === "HOURLY" &&
                  (row.project.status === "IN_PROGRESS" || row.project.status === "REVISIONS");
                const showFooter = hasDeadline || canQuickHour || canClose;

                return (
                  <div
                    key={row.project.id}
                    draggable={enableDrag}
                    onDragStart={(event) => handleDragStart(event, row.project.id)}
                    onDragEnd={handleDragEnd}
                    className={cn(
                      "rounded-lg border border-border bg-surface-2 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-colors hover:border-border-strong hover:bg-surface-3/65",
                      enableDrag && "cursor-grab active:cursor-grabbing",
                      draggedId === row.project.id && "opacity-50",
                    )}
                  >
                    <Link
                      href={`/projects/${row.project.id}`}
                      draggable={false}
                      className="block truncate text-sm font-medium leading-snug text-text transition-colors hover:text-accent"
                      title={row.project.title}
                    >
                      {row.project.title}
                    </Link>

                    {row.project.clientName ? (
                      <p className="mt-0.5 truncate text-xs text-muted">{row.project.clientName}</p>
                    ) : null}

                    {showMoneyRow ? (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                            {row.earnedMinor > 0 ? (
                              <>
                                <Money
                                  minor={row.earnedMinor}
                                  currency={row.project.currency}
                                  className={cn(
                                    "font-medium",
                                    row.paidMinor === 0 && row.billable && row.overdue
                                      ? "text-danger"
                                      : "text-text",
                                  )}
                                />
                                {row.paidMinor > 0 && row.debtMinor > 0 ? (
                                  <span
                                    className={cn(
                                      row.billable && row.overdue
                                        ? "font-medium text-danger"
                                        : "text-muted",
                                    )}
                                  >
                                    · {k.remainingShort}{" "}
                                    <Money minor={row.debtMinor} currency={row.project.currency} />
                                  </span>
                                ) : row.debtMinor === 0 ? (
                                  <span className="text-success">{k.paidShort}</span>
                                ) : row.debtMinor < 0 ? (
                                  <span className="text-success">
                                    {k.advancePrefix}{" "}
                                    <Money
                                      minor={Math.abs(row.debtMinor)}
                                      currency={row.project.currency}
                                    />
                                  </span>
                                ) : null}
                              </>
                            ) : row.debtMinor < 0 ? (
                              <span className="text-success">
                                {k.advancePrefix}{" "}
                                <Money
                                  minor={Math.abs(row.debtMinor)}
                                  currency={row.project.currency}
                                />
                              </span>
                            ) : null}
                          </div>

                          {showUnits ? (
                            <span className="shrink-0 tabular text-muted">
                              {row.project.unitsDone}/{row.project.unitsTotal}
                            </span>
                          ) : null}
                        </div>

                        {showUnits ? (
                          <div className="h-1 overflow-hidden rounded-full bg-bg">
                            <div
                              className="h-full rounded-full bg-accent transition-all"
                              style={{ width: `${unitsPercent}%` }}
                            />
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {showFooter ? (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                        {hasDeadline ? (
                          <div className="min-w-0">
                            <DueDate
                              iso={row.project.deadline}
                              mode={row.project.deadlineMode}
                              className="block"
                            />
                          </div>
                        ) : null}
                        {canQuickHour || canClose ? (
                          <div className="ml-auto flex shrink-0 items-center gap-1">
                            {canQuickHour ? (
                              <QuickAddHourButton
                                projectId={row.project.id}
                                projectTitle={row.project.title}
                              />
                            ) : null}
                            {canClose ? (
                              <CloseProjectDialog
                                projectId={row.project.id}
                                projectTitle={row.project.title}
                                currency={row.project.currency}
                                debtMinor={row.debtMinor}
                                compact
                                compactLabel={
                                  row.debtMinor > 0
                                    ? dict.dashboard.paymentButton
                                    : dict.dashboard.closeButton
                                }
                              />
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="mt-2 border-t border-border/60 pt-1.5 sm:sr-only sm:focus-within:not-sr-only">
                      <select
                        aria-label={k.statusSelectLabel(row.project.title)}
                        value={row.project.status}
                        onChange={(event) => moveCard(row.project.id, event.target.value)}
                        className="h-7 w-full rounded-md border border-border bg-surface px-2 text-xs text-muted focus:border-accent focus:text-text focus:outline-none"
                      >
                        {PROJECT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {getProjectStatusLabel(st, locale)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}

              {columnItems.length === 0 ? (
                <p className="px-1 py-4 text-center text-xs text-muted/60">{k.emptyColumn}</p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
