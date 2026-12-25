import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { CollapsibleList } from "@/components/collapsible-list";
import { DueDate } from "@/components/due-date";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { Money } from "@/components/money";
import { pluralDays } from "@/lib/dates";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import type { ProjectOption } from "@/lib/project-options";
import type { ProjectSummary } from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

export function SectionCard({
  id,
  title,
  count,
  headerRight,
  children,
}: {
  id?: string;
  title: string;
  count: number;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-4 overflow-hidden rounded-xl border border-border bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
          <span>{title}</span>
          <span className="tabular text-text/80">{count}</span>
        </h2>
        {headerRight ? <div className="shrink-0">{headerRight}</div> : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function DashboardRow({
  row,
  inlineBadge,
  meta,
  actions,
  stackClient = false,
}: {
  row: ProjectSummary;
  inlineBadge?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  stackClient?: boolean;
}) {
  const href = `/projects/${row.project.id}`;
  const hasRight = Boolean(meta || actions);

  return (
    <li className="group flex min-w-0 flex-col gap-1.5 px-3 py-2 transition-colors hover:bg-surface-2/60 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-3.5">
      <Link href={href} className="min-w-0 flex-1">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <span
            className="min-w-0 shrink break-words text-sm font-medium leading-snug text-text transition-colors group-hover:text-accent sm:truncate"
            title={row.project.title}
          >
            {row.project.title}
          </span>
          {inlineBadge}
          {!stackClient && row.project.clientName ? (
            <span
              className="hidden min-w-0 shrink-[5] truncate text-xs text-muted sm:inline"
              title={row.project.clientName}
            >
              · {row.project.clientName}
            </span>
          ) : null}
        </div>
        {row.project.clientName ? (
          <p
            className={cn("mt-0.5 truncate text-xs text-muted", !stackClient && "sm:hidden")}
            title={row.project.clientName}
          >
            {row.project.clientName}
          </p>
        ) : null}
      </Link>

      {hasRight ? (
        <div className="flex items-center justify-between gap-2 sm:shrink-0 sm:justify-end sm:gap-2.5">
          {meta ? (
            <Link
              href={href}
              className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs"
            >
              {meta}
            </Link>
          ) : (
            <span />
          )}
          {actions ? (
            <div className="flex shrink-0 items-center gap-1.5 transition-opacity sm:opacity-75 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
              {actions}
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function DashboardKpiStrip({
  inWorkCount,
  awaitingClientCount,
  awaitingPaymentCount,
  totalDebtorsCount,
  debtEntries,
  dict,
}: {
  inWorkCount: number;
  awaitingClientCount: number;
  awaitingPaymentCount: number;
  totalDebtorsCount: number;
  debtEntries: Array<[string, { total: number; overdue: number }]>;
  dict: Dictionary;
}) {
  const t = dict.dashboard;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
      <div className="grid grid-cols-2 divide-y divide-border/70 max-lg:[&>*:nth-child(odd)]:border-r max-lg:[&>*:nth-child(odd)]:border-border/70 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <a
          href="#in-work"
          className="min-w-0 px-3.5 py-3 transition-colors hover:bg-surface-2/50 sm:px-4"
        >
          <p className="text-xs text-muted">{t.kpiInWork}</p>
          <p className="mt-1 text-xl font-semibold tracking-tight tabular text-text sm:text-2xl">
            {inWorkCount}
          </p>
        </a>

        <a
          href="#awaiting-client"
          className="min-w-0 px-3.5 py-3 transition-colors hover:bg-surface-2/50 sm:px-4"
        >
          <p className="text-xs text-muted">{t.kpiAwaitingClient}</p>
          <p className="mt-1 text-xl font-semibold tracking-tight tabular text-text sm:text-2xl">
            {awaitingClientCount}
          </p>
        </a>

        <a
          href="#awaiting-payment"
          className="min-w-0 px-3.5 py-3 transition-colors hover:bg-surface-2/50 sm:px-4"
        >
          <p className="text-xs text-muted">{t.kpiAwaitingPayment}</p>
          <p className="mt-1 text-xl font-semibold tracking-tight tabular text-text sm:text-2xl">
            {awaitingPaymentCount}
          </p>
        </a>

        <Link
          href="/finance#debtors"
          className="group min-w-0 px-3.5 py-3 transition-colors hover:bg-surface-2/50 sm:px-4"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">{t.kpiReceivables}</p>
            {totalDebtorsCount > 0 ? (
              <span className="whitespace-nowrap text-[11px] tabular text-muted transition-colors group-hover:text-accent">
                {totalDebtorsCount} →
              </span>
            ) : null}
          </div>

          {debtEntries.length === 0 ? (
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-semibold tracking-tight tabular text-muted sm:text-2xl">
                0
              </span>
              <span className="text-xs text-muted">{t.kpiNoDebt}</span>
            </div>
          ) : (
            <div className="mt-1 space-y-0.5">
              {debtEntries.map(([currency, total]) => (
                <div
                  key={currency}
                  className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5"
                >
                  <Money
                    minor={total.total}
                    currency={currency}
                    className="text-base font-semibold leading-tight text-text sm:text-lg"
                  />
                  {total.overdue > 0 ? (
                    <span className="text-[11px] font-medium text-danger">
                      {t.kpiOverduePrefix} <Money minor={total.overdue} currency={currency} />
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Link>
      </div>
    </div>
  );
}

export function DashboardUrgentBanner({
  burning,
  overduePaymentOnly,
  hasOverdue,
  urgentUniqueCount,
  optionsForPayment,
  locale,
  dict,
}: {
  burning: ProjectSummary[];
  overduePaymentOnly: ProjectSummary[];
  hasOverdue: boolean;
  urgentUniqueCount: number;
  optionsForPayment: (row: ProjectSummary) => ProjectOption[];
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.dashboard;

  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border border-border border-l-2 bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
        hasOverdue ? "border-l-danger" : "border-l-warning",
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/60 px-3.5 py-2">
        <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text">
          <AlertTriangle
            className={cn("h-3.5 w-3.5 shrink-0", hasOverdue ? "text-danger" : "text-warning")}
          />
          <span>{hasOverdue ? t.urgentBannerTitle : t.burningOnlyTitle}</span>
          <span className="tabular text-muted">{urgentUniqueCount}</span>
        </h2>
      </div>

      <CollapsibleList limit={6} className="divide-y divide-border/50">
        {burning.map((row) => (
          <DashboardRow
            key={`burn-${row.project.id}`}
            row={row}
            meta={
              <>
                <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                {row.billable && row.overdue ? (
                  <span className="font-medium text-danger">
                    {t.badgePaymentOverdue(pluralDays(row.overdueDays, locale))} ·{" "}
                    <Money minor={row.debtMinor} currency={row.project.currency} />
                  </span>
                ) : null}
              </>
            }
            actions={
              row.project.status === "DELIVERY" ? (
                <CloseProjectDialog
                  projectId={row.project.id}
                  projectTitle={row.project.title}
                  currency={row.project.currency}
                  debtMinor={row.debtMinor}
                  compact
                  compactLabel={row.debtMinor > 0 ? t.paymentButton : t.closeButton}
                />
              ) : row.billable && row.overdue ? (
                <PaymentDialog
                  projects={optionsForPayment(row)}
                  defaultProjectId={row.project.id}
                  defaultCurrency={row.project.currency}
                  prefillAmount={row.debtMinor}
                  triggerLabel={t.paymentButton}
                  triggerClassName="h-6 px-2 text-[11px]"
                />
              ) : undefined
            }
          />
        ))}

        {overduePaymentOnly.map((row) => {
          const isDelivery = row.project.archivedAt == null && row.project.status === "DELIVERY";
          return (
            <DashboardRow
              key={`pay-${row.project.id}`}
              row={row}
              inlineBadge={
                row.project.archivedAt != null ? (
                  <span className="shrink-0 rounded border border-border bg-surface-2 px-1.5 py-px text-[10px] text-muted">
                    {dict.projectDetail.badgeCompleted}
                  </span>
                ) : undefined
              }
              meta={
                <>
                  <Money
                    minor={row.debtMinor}
                    currency={row.project.currency}
                    className="font-medium text-danger"
                  />
                  <span className="text-danger">
                    {t.badgePaymentOverdue(pluralDays(row.overdueDays, locale))}
                  </span>
                </>
              }
              actions={
                isDelivery ? (
                  <CloseProjectDialog
                    projectId={row.project.id}
                    projectTitle={row.project.title}
                    currency={row.project.currency}
                    debtMinor={row.debtMinor}
                    compact
                    compactLabel={t.paymentButton}
                  />
                ) : (
                  <PaymentDialog
                    projects={optionsForPayment(row)}
                    defaultProjectId={row.project.id}
                    defaultCurrency={row.project.currency}
                    prefillAmount={row.debtMinor}
                    triggerLabel={t.paymentButton}
                    triggerClassName="h-6 px-2 text-[11px]"
                  />
                )
              }
            />
          );
        })}
      </CollapsibleList>
    </section>
  );
}
