import Link from "next/link";
import { Trash2 } from "lucide-react";
import { ConfirmButton, type ConfirmDetail } from "@/components/confirm-button";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { Money } from "@/components/money";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { deletePayment } from "@/lib/actions/payments";
import { getPaymentMethodLabel } from "@/lib/constants";
import { formatDateSmart } from "@/lib/dates";
import type { Payment, Project } from "@/lib/db/schema";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import { isCurrency } from "@/lib/money";
import { appendProjectOptionIfMissing, type ProjectOption } from "@/lib/project-options";

type JournalRow = {
  payment: Payment;
  project: Project | null;
};

function buildPaymentDeleteDetails(
  payment: Payment,
  project: Project | null,
  locale: Locale,
  dict: Dictionary,
): ConfirmDetail[] {
  const pd = dict.projectDetail;
  return [
    {
      key: "amount",
      label: (
        <>
          {pd.amountLabel}{" "}
          <Money
            minor={payment.amountMinor}
            currency={isCurrency(payment.currency) ? payment.currency : "RUB"}
          />
        </>
      ),
    },
    ...(project
      ? [{ key: "project", label: `${pd.projectLabel} ${project.title}`, muted: true }]
      : []),
    {
      key: "date",
      label: `${pd.dateLabel} ${formatDateSmart(payment.paidAt, undefined, locale)}`,
      muted: true,
    },
  ];
}

export function FinanceJournalSection({
  journal,
  monthLabel,
  paymentProjects,
  paymentProjectIds,
  allProjectsById,
  locale,
  dict,
}: {
  journal: JournalRow[];
  monthLabel: string;
  paymentProjects: ProjectOption[];
  paymentProjectIds: ReadonlySet<string>;
  allProjectsById: ReadonlyMap<string, ProjectOption>;
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.finance;
  const pd = dict.projectDetail;

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">
        {t.journalTitle} · {monthLabel} ({journal.length})
      </h2>
      {journal.length === 0 ? (
        <p className="text-sm text-muted">{t.journalEmpty}</p>
      ) : (
        <>
          <div className="space-y-2.5 md:hidden">
            {journal.map(({ payment, project }) => {
              const editProjects = appendProjectOptionIfMissing(
                paymentProjects,
                paymentProjectIds,
                allProjectsById.get(payment.projectId),
              );
              return (
                <div
                  key={payment.id}
                  className="rounded-xl border border-border bg-surface p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      {project ? (
                        <Link
                          href={`/projects/${project.id}`}
                          className="block break-words text-sm font-medium leading-snug hover:text-accent"
                        >
                          {project.title}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium text-muted">—</span>
                      )}
                      <p className="mt-0.5 text-xs text-muted">
                        <span className="tabular text-text/80">
                          {formatDateSmart(payment.paidAt, undefined, locale)}
                        </span>
                        {" · "}
                        {getPaymentMethodLabel(payment.method, locale)}
                        {project?.clientName ? ` · ${project.clientName}` : ""}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <Money
                        minor={payment.amountMinor}
                        currency={payment.currency}
                        className="whitespace-nowrap text-sm font-semibold text-success"
                      />
                      {project &&
                      payment.currency !== project.currency &&
                      payment.fxRateToProject != null &&
                      isCurrency(project.currency) ? (
                        <div className="text-[11px] tabular text-muted">
                          {t.fxRatePrefix} {payment.fxRateToProject} →{" "}
                          <Money
                            minor={Math.round(payment.amountMinor * payment.fxRateToProject)}
                            currency={project.currency}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="min-w-0 flex-1 break-words text-xs text-muted">
                      {payment.note ?? ""}
                    </p>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <PaymentDialog projects={editProjects} payment={payment} />
                      <ConfirmButton
                        action={deletePayment}
                        fields={{ id: payment.id, projectId: payment.projectId }}
                        label={dict.common.delete}
                        title={pd.paymentDeleteTitle}
                        ariaLabel={pd.paymentDeleteTitle}
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        iconOnly
                        confirmTitle={pd.paymentDeleteTitle}
                        details={buildPaymentDeleteDetails(payment, project, locale, dict)}
                        destructive
                        variant="ghost"
                        successText={pd.paymentDeletedToast}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block">
            <Table constrainHeight={false}>
              <Thead>
                <tr>
                  <Th>{t.colDate}</Th>
                  <Th>{t.colProject}</Th>
                  <Th>{t.colClient}</Th>
                  <Th className="text-right">{t.colAmount}</Th>
                  <Th>{t.colMethod}</Th>
                  <Th>{t.colNote}</Th>
                  <Th className="w-20" />
                </tr>
              </Thead>
              <tbody>
                {journal.map(({ payment, project }) => (
                  <Tr key={payment.id}>
                    <Td className="whitespace-nowrap tabular text-muted">
                      {formatDateSmart(payment.paidAt, undefined, locale)}
                    </Td>
                    <Td>
                      {project ? (
                        <Link href={`/projects/${project.id}`} className="hover:text-accent">
                          {project.title}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td className="text-muted">{project?.clientName ?? "—"}</Td>
                    <Td className="text-right">
                      <Money minor={payment.amountMinor} currency={payment.currency} />
                      {project &&
                      payment.currency !== project.currency &&
                      payment.fxRateToProject != null &&
                      isCurrency(project.currency) ? (
                        <div className="text-xs tabular text-muted">
                          {t.fxRatePrefix} {payment.fxRateToProject} →{" "}
                          <Money
                            minor={Math.round(payment.amountMinor * payment.fxRateToProject)}
                            currency={project.currency}
                          />
                        </div>
                      ) : null}
                    </Td>
                    <Td className="text-muted">{getPaymentMethodLabel(payment.method, locale)}</Td>
                    <Td className="text-muted">{payment.note ?? "—"}</Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-0.5 opacity-80 transition-opacity focus-within:opacity-100 sm:opacity-45 sm:group-hover:opacity-100">
                        <PaymentDialog
                          projects={appendProjectOptionIfMissing(
                            paymentProjects,
                            paymentProjectIds,
                            allProjectsById.get(payment.projectId),
                          )}
                          payment={payment}
                        />
                        <ConfirmButton
                          action={deletePayment}
                          fields={{ id: payment.id, projectId: payment.projectId }}
                          label={dict.common.delete}
                          title={pd.paymentDeleteTitle}
                          ariaLabel={pd.paymentDeleteTitle}
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle={pd.paymentDeleteTitle}
                          details={buildPaymentDeleteDetails(payment, project, locale, dict)}
                          destructive
                          variant="ghost"
                          successText={pd.paymentDeletedToast}
                        />
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
