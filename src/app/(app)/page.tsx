import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { getDashboard } from "@/lib/queries/dashboard";
import { pluralDays } from "@/lib/dates";

function pluralProjects(count: number): string {
  const mod100 = count % 100;
  const last = count % 10;
  if (mod100 > 10 && mod100 < 20) return `${count} проектов`;
  if (last === 1) return `${count} проект`;
  if (last >= 2 && last <= 4) return `${count} проекта`;
  return `${count} проектов`;
}

export default function DashboardPage() {
  const { burning, debtsByCurrency, deliveredUnpaid, review } = getDashboard();
  const debtEntries = Object.entries(debtsByCurrency);
  const isEmpty =
    burning.length === 0 &&
    debtEntries.length === 0 &&
    deliveredUnpaid.length === 0 &&
    review.length === 0;

  return (
    <div>
      <PageHeader
        title="Сегодня"
        description="Что горит и кто должен"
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
                <AlertTriangle className="h-4 w-4 text-warning" /> Горит
              </CardTitle>
            </CardHeader>
            <CardContent>
              {burning.length === 0 ? (
                <p className="text-sm text-muted">Ближайших дедлайнов нет.</p>
              ) : (
                <ul className="space-y-1">
                  {burning.map((row) => (
                    <li key={row.project.id}>
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{row.project.title}</p>
                          <p className="truncate text-xs text-muted">
                            {row.project.clientName ?? "Без заказчика"}
                          </p>
                        </div>
                        <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-accent" /> Должны мне
              </CardTitle>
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
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-danger" /> Сдано, но не оплачено
              </CardTitle>
            </CardHeader>
            <CardContent>
              {deliveredUnpaid.length === 0 ? (
                <p className="text-sm text-muted">Всё оплачено.</p>
              ) : (
                <ul className="space-y-1">
                  {deliveredUnpaid.map((row) => (
                    <li key={row.project.id}>
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{row.project.title}</p>
                          <p className="truncate text-xs text-muted">
                            {row.project.clientName ?? "Без заказчика"}
                          </p>
                        </div>
                        <div className="text-right">
                          <Money
                            minor={row.debtMinor}
                            currency={row.project.currency}
                            className="text-sm font-medium text-danger"
                          />
                          {row.overdue ? (
                            <p className="text-xs text-danger">{pluralDays(row.overdueDays)}</p>
                          ) : null}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-warning" /> На ревью у заказчика
              </CardTitle>
            </CardHeader>
            <CardContent>
              {review.length === 0 ? (
                <p className="text-sm text-muted">Ничего не ждёт.</p>
              ) : (
                <ul className="space-y-1">
                  {review.map((row) => (
                    <li key={row.project.id}>
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{row.project.title}</p>
                          <p className="truncate text-xs text-muted">
                            {row.project.clientName ?? "Без заказчика"}
                          </p>
                        </div>
                        <StatusBadge status={row.project.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
