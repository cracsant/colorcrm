import Link from "next/link";
import { AlertTriangle, CheckCircle2, Inbox, Send, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { StatusAge } from "@/components/status-age";
import { EmptyState } from "@/components/empty-state";
import { QuickAddHourButton } from "@/components/quick-add-hour";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { getDashboard } from "@/lib/queries/dashboard";
import type { ProjectSummary } from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

function pluralProjects(count: number): string {
  const mod100 = count % 100;
  const last = count % 10;
  if (mod100 > 10 && mod100 < 20) return `${count} проектов`;
  if (last === 1) return `${count} проект`;
  if (last >= 2 && last <= 4) return `${count} проекта`;
  return `${count} проектов`;
}

function ProjectRow({
  row,
  trailing,
  actions,
}: {
  row: ProjectSummary;
  trailing?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <li className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-surface-2">
      <Link
        href={`/projects/${row.project.id}`}
        className="flex min-w-0 flex-1 items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{row.project.title}</p>
          <p className="truncate text-xs text-muted">
            {row.project.clientName ?? "Без заказчика"}
            {row.project.unitsTotal ? ` · ${row.project.unitsDone}/${row.project.unitsTotal}` : ""}
          </p>
        </div>
        {trailing}
      </Link>
      {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
    </li>
  );
}

export default function DashboardPage() {
  const { burning, awaitingMe, awaitingClient, debtsByCurrency } = getDashboard();
  const debtEntries = Object.entries(debtsByCurrency);
  const isEmpty =
    burning.length === 0 &&
    debtEntries.length === 0 &&
    awaitingMe.length === 0 &&
    awaitingClient.length === 0;

  return (
    <div>
      <PageHeader
        title="Сегодня"
        description="Что горит, что ждёт меня и кто должен"
        actions={<ProjectDialog triggerLabel="+ Проект" />}
      />

      {isEmpty ? (
        <EmptyState
          icon={CheckCircle2}
          title="Пока пусто"
          description="Добавь первый проект — здесь появится сводка по дедлайнам и долгам."
          action={<ProjectDialog triggerLabel="Добавить проект" />}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Inbox className="h-4 w-4 text-accent" /> Ждут меня ({awaitingMe.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {awaitingMe.length === 0 ? (
                <p className="text-sm text-muted">Ничего не ждёт.</p>
              ) : (
                <ul className="space-y-1">
                  {awaitingMe.map((row) => (
                    <ProjectRow
                      key={row.project.id}
                      row={row}
                      trailing={
                        <span className="flex flex-col items-end whitespace-nowrap text-xs text-muted">
                          <span className="flex items-center gap-1.5">
                            <span>
                              {row.project.status === "DISCUSSION"
                                ? "обсуждение"
                                : row.project.status === "IN_PROGRESS"
                                  ? "в работе"
                                  : row.project.status === "REVISIONS"
                                    ? "правки"
                                    : "сдача"}
                            </span>
                            <StatusAge since={row.project.statusChangedAt} />
                          </span>
                          {row.project.deadlineMode === "DATE" && row.project.deadline ? (
                            <DueDate
                              iso={row.project.deadline}
                              mode={row.project.deadlineMode}
                              className="text-[11px]"
                            />
                          ) : null}
                          {row.debtMinor > 0 ? (
                            <span
                              className={cn(
                                "text-[11px] font-medium",
                                row.overdue ? "text-danger" : "text-warning",
                              )}
                            >
                              долг <Money minor={row.debtMinor} currency={row.project.currency} />
                            </span>
                          ) : null}
                        </span>
                      }
                      actions={
                        <>
                          {row.project.billingType === "HOURLY" ? (
                            <QuickAddHourButton projectId={row.project.id} />
                          ) : null}
                          {row.project.status === "DELIVERY" ? (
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
                        </>
                      }
                    />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-4 w-4 text-warning" /> Ждут заказчика ({awaitingClient.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {awaitingClient.length === 0 ? (
                <p className="text-sm text-muted">Ничего не висит.</p>
              ) : (
                <ul className="space-y-1">
                  {awaitingClient.map((row) => (
                    <ProjectRow
                      key={row.project.id}
                      row={row}
                      trailing={
                        <span className="flex flex-col items-end whitespace-nowrap text-xs text-muted">
                          <span>
                            {row.project.status === "REVIEW" ? "на проверке" : "ждём материал"}
                          </span>
                          <StatusAge since={row.project.statusChangedAt} />
                        </span>
                      }
                    />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning" /> Горит ({burning.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {burning.length === 0 ? (
                <p className="text-sm text-muted">Ближайших дедлайнов нет.</p>
              ) : (
                <ul className="space-y-1">
                  {burning.map((row) => (
                    <ProjectRow
                      key={row.project.id}
                      row={row}
                      trailing={
                        <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                      }
                      actions={
                        row.project.status === "DELIVERY" ? (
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
                        ) : undefined
                      }
                    />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-accent" /> Должны мне
              </CardTitle>
              <Link href="/finance#debtors" className="text-xs text-muted hover:text-accent">
                Дебиторка →
              </Link>
            </CardHeader>
            <CardContent>
              {debtEntries.length === 0 ? (
                <p className="text-sm text-muted">Долгов нет.</p>
              ) : (
                <div className="space-y-3">
                  {debtEntries.map(([currency, total]) => (
                    <div key={currency} className="flex items-baseline justify-between">
                      <Money
                        minor={total.total}
                        currency={currency}
                        className="text-lg font-semibold"
                      />
                      <span className="text-xs text-muted">{pluralProjects(total.projects)}</span>
                    </div>
                  ))}
                  <p className="text-xs text-muted">
                    Считаются проекты от «В работе» и дальше, включая архив с долгом.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
