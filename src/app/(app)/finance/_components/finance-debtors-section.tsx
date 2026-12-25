import Link from "next/link";
import { CloseProjectDialog } from "@/components/close-project-dialog";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { Money } from "@/components/money";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { getShortProjectStatusLabel, STATUS_DOT_CLASS } from "@/lib/constants";
import { pluralDays } from "@/lib/dates";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import { appendProjectOptionIfMissing, type ProjectOption } from "@/lib/project-options";
import type { ProjectSummary } from "@/lib/queries/projects";
import { cn } from "@/lib/utils";

export function FinanceDebtorsSection({
  debtors,
  paymentProjects,
  paymentProjectIds,
  locale,
  dict,
}: {
  debtors: ProjectSummary[];
  paymentProjects: ProjectOption[];
  paymentProjectIds: ReadonlySet<string>;
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.finance;
  const pd = dict.projectDetail;

  function optionsForRow(row: ProjectSummary): ProjectOption[] {
    return appendProjectOptionIfMissing(paymentProjects, paymentProjectIds, {
      id: row.project.id,
      title: row.project.title,
      currency: row.project.currency,
      earnedMinor: row.earnedMinor,
      debtMinor: row.debtMinor,
    });
  }

  return (
    <section id="debtors" className="scroll-mt-4 space-y-2">
      <h2 className="text-sm font-semibold">
        {t.receivablesTitle} ({debtors.length})
      </h2>
      {debtors.length === 0 ? (
        <p className="text-sm text-muted">{t.receivablesEmpty}</p>
      ) : (
        <>
          <div className="space-y-2.5 md:hidden">
            {debtors.map((row) => {
              const isDelivery =
                row.project.archivedAt == null && row.project.status === "DELIVERY";
              const statusLabel =
                row.project.archivedAt != null
                  ? pd.badgeCompleted
                  : getShortProjectStatusLabel(row.project.status, locale);
              const statusDot =
                row.project.archivedAt != null
                  ? "bg-success/70"
                  : (STATUS_DOT_CLASS[row.project.status] ?? "bg-muted");

              return (
                <div
                  key={row.project.id}
                  className="rounded-xl border border-border bg-surface p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="block break-words text-sm font-medium leading-snug hover:text-accent"
                      >
                        {row.project.title}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                        <span>{row.project.clientName ?? dict.common.noClient}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            aria-hidden="true"
                            className={cn("h-1.5 w-1.5 rounded-full", statusDot)}
                          />
                          {statusLabel}
                        </span>
                      </p>
                    </div>

                    <Money
                      minor={row.debtMinor}
                      currency={row.project.currency}
                      className={cn(
                        "shrink-0 whitespace-nowrap text-sm font-semibold",
                        row.overdue ? "text-danger" : "text-text",
                      )}
                    />
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                    <span
                      className={cn(
                        "text-xs",
                        row.overdue ? "font-medium text-danger" : "text-muted",
                      )}
                    >
                      {row.overdue
                        ? `${t.overduePrefix} ${pluralDays(row.overdueDays, locale)}`
                        : t.noDelayLabel}
                    </span>
                    {isDelivery ? (
                      <CloseProjectDialog
                        projectId={row.project.id}
                        projectTitle={row.project.title}
                        currency={row.project.currency}
                        debtMinor={row.debtMinor}
                        compact
                        compactLabel={dict.dashboard.paymentButton}
                        className="h-8 px-3 text-xs"
                      />
                    ) : (
                      <PaymentDialog
                        projects={optionsForRow(row)}
                        defaultProjectId={row.project.id}
                        defaultCurrency={row.project.currency}
                        prefillAmount={row.debtMinor}
                        triggerLabel={dict.dashboard.paymentButton}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block">
            <Table constrainHeight={false}>
              <Thead>
                <tr>
                  <Th>{t.colProject}</Th>
                  <Th>{t.colClient}</Th>
                  <Th>{t.colStatus}</Th>
                  <Th>{dict.dialogs.project.currencyLabel}</Th>
                  <Th className="text-right">{t.colDebt}</Th>
                  <Th className="text-right">{t.overdueDaysCol}</Th>
                  <Th className="w-28" />
                </tr>
              </Thead>
              <tbody>
                {debtors.map((row) => {
                  const isDelivery =
                    row.project.archivedAt == null && row.project.status === "DELIVERY";
                  const statusLabel =
                    row.project.archivedAt != null
                      ? pd.badgeCompleted
                      : getShortProjectStatusLabel(row.project.status, locale);
                  const statusDot =
                    row.project.archivedAt != null
                      ? "bg-success/70"
                      : (STATUS_DOT_CLASS[row.project.status] ?? "bg-muted");
                  return (
                    <Tr key={row.project.id}>
                      <Td>
                        <Link
                          href={`/projects/${row.project.id}`}
                          className="font-medium hover:text-accent"
                        >
                          {row.project.title}
                        </Link>
                      </Td>
                      <Td className="text-muted">{row.project.clientName ?? "—"}</Td>
                      <Td className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                          <span
                            aria-hidden="true"
                            className={cn("h-1.5 w-1.5 shrink-0 rounded-full", statusDot)}
                          />
                          <span>{statusLabel}</span>
                        </span>
                      </Td>
                      <Td className="text-muted">{row.project.currency}</Td>
                      <Td className="text-right">
                        <Money
                          minor={row.debtMinor}
                          currency={row.project.currency}
                          className={cn("font-medium", row.overdue ? "text-danger" : "text-text")}
                        />
                      </Td>
                      <Td
                        className={cn(
                          "text-right",
                          row.overdue ? "font-medium text-danger" : "text-muted",
                        )}
                      >
                        {row.overdue ? pluralDays(row.overdueDays, locale) : "—"}
                      </Td>
                      <Td className="text-right">
                        {isDelivery ? (
                          <CloseProjectDialog
                            projectId={row.project.id}
                            projectTitle={row.project.title}
                            currency={row.project.currency}
                            debtMinor={row.debtMinor}
                            compact
                            compactLabel={dict.dashboard.paymentButton}
                            className="h-8 px-3 text-xs"
                          />
                        ) : (
                          <PaymentDialog
                            projects={optionsForRow(row)}
                            defaultProjectId={row.project.id}
                            defaultCurrency={row.project.currency}
                            prefillAmount={row.debtMinor}
                            triggerLabel={dict.dashboard.paymentButton}
                          />
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
