"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { DueDate } from "@/components/due-date";
import { Money } from "@/components/money";
import { PROJECT_STATUS_LABEL } from "@/components/status-badge";
import { StatusAge } from "@/components/status-age";
import { updateProjectStatus } from "@/lib/actions/projects";
import type { ProjectSummary } from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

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

  function handleDrop(event: React.DragEvent<HTMLDivElement>, nextStatus: string) {
    if (!enableDrag) return;
    event.preventDefault();
    setDragOverStatus(null);
    setDraggedId(null);

    const projectId = event.dataTransfer.getData("text/plain");
    if (!projectId) return;

    const current = items.find((item) => item.project.id === projectId);
    if (!current || current.project.status === nextStatus) return;

    const previousItems = items;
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
          toast.success("Статус обновлён");
          router.refresh();
        } else {
          setItems(previousItems);
          toast.error(result.error);
        }
      } catch {
        setItems(previousItems);
        toast.error("Не удалось сменить статус");
      }
    });
  }

  const singleColumn = statuses.length === 1;

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {statuses.map((statusKey) => {
        const columnItems = items.filter((row) => row.project.status === statusKey);
        const isDragOver = enableDrag && dragOverStatus === statusKey;

        return (
          <div
            key={statusKey}
            onDragOver={(event) => handleDragOver(event, statusKey)}
            onDragLeave={(event) => handleDragLeave(event, statusKey)}
            onDrop={(event) => handleDrop(event, statusKey)}
            className={cn(
              "shrink-0 rounded-lg border border-border bg-surface transition-colors",
              singleColumn ? "w-80" : "w-64",
              isDragOver && "bg-accent/5 ring-1 ring-accent",
            )}
          >
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <span className="text-xs font-medium text-muted">
                {PROJECT_STATUS_LABEL[statusKey] ?? statusKey}
              </span>
              <span className="text-xs tabular text-muted">{columnItems.length}</span>
            </div>

            <div className="space-y-2 p-2">
              {columnItems.map((row) => {
                const showUnits = row.project.unitsTotal != null && row.project.unitsTotal > 0;
                const showMoneyRow = row.earnedMinor > 0 || row.debtMinor > 0 || showUnits;
                const canClose =
                  row.project.archivedAt == null && row.project.status === "DELIVERY";

                return (
                  <div
                    key={row.project.id}
                    draggable={enableDrag}
                    onDragStart={(event) => handleDragStart(event, row.project.id)}
                    onDragEnd={handleDragEnd}
                    className={cn(
                      "rounded-md border border-border bg-bg px-3 py-2 transition-colors hover:border-accent/40",
                      enableDrag && "cursor-grab active:cursor-grabbing",
                      draggedId === row.project.id && "opacity-50",
                    )}
                  >
                    <Link
                      href={`/projects/${row.project.id}`}
                      draggable={false}
                      className="block truncate text-sm font-medium hover:text-accent"
                    >
                      {row.project.title}
                    </Link>

                    {row.project.clientName ? (
                      <p className="mt-0.5 truncate text-xs text-muted">{row.project.clientName}</p>
                    ) : null}

                    {showMoneyRow ? (
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          {row.earnedMinor > 0 ? (
                            <Money minor={row.earnedMinor} currency={row.project.currency} />
                          ) : null}
                          {row.debtMinor > 0 ? (
                            <span
                              className={cn(
                                "font-medium",
                                row.overdue ? "text-danger" : "text-warning",
                              )}
                            >
                              долг <Money minor={row.debtMinor} currency={row.project.currency} />
                            </span>
                          ) : null}
                        </div>
                        {showUnits ? (
                          <span className="shrink-0 tabular text-muted">
                            {row.project.unitsDone}/{row.project.unitsTotal}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                        <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                        <StatusAge since={row.project.statusChangedAt} />
                      </div>
                      {canClose ? (
                        <CloseProjectDialog
                          projectId={row.project.id}
                          projectTitle={row.project.title}
                          currency={row.project.currency}
                          debtMinor={row.debtMinor}
                          trigger={
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              className="h-6 px-2 text-[11px]"
                            >
                              Закрыть
                            </Button>
                          }
                        />
                      ) : null}
                    </div>
                  </div>
                );
              })}

              {columnItems.length === 0 ? (
                <p className="px-1 py-2 text-xs text-muted">Пусто</p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
