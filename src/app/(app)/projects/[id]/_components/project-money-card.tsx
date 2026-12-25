import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { ExtraDialog } from "@/components/forms/extra-dialog";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { Money } from "@/components/money";
import { PaymentStateBadge } from "@/components/payment-state-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteExtra } from "@/lib/actions/extras";
import { deletePayment } from "@/lib/actions/payments";
import { getBillingTypeLabel, getPaymentMethodLabel } from "@/lib/constants";
import { formatDateSmart, formatHours } from "@/lib/dates";
import type { Payment, Project, ProjectExtra } from "@/lib/db/schema";
import type { PaymentState } from "@/lib/derived";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import { isCurrency, type Currency } from "@/lib/money";
import type { ProjectOption } from "@/lib/project-options";
import { cn } from "@/lib/utils";

export function ProjectMoneyCard({
  project,
  currency,
  taxRate,
  projectOptions,
  extras,
  payments,
  baseMinor,
  extrasMinor,
  earnedMinor,
  paidMinor,
  debtMinor,
  taxMinor,
  taxByCurrency,
  paymentState,
  billable,
  overdue,
  hours,
  awaitingPaymentDelivery,
  locale,
  dict,
}: {
  project: Project;
  currency: Currency;
  taxRate: number;
  projectOptions: ProjectOption[];
  extras: ProjectExtra[];
  payments: Payment[];
  baseMinor: number;
  extrasMinor: number;
  earnedMinor: number;
  paidMinor: number;
  debtMinor: number;
  taxMinor: number;
  taxByCurrency: Array<{ currency: string; taxMinor: number }>;
  paymentState: PaymentState;
  billable: boolean;
  overdue: boolean;
  hours: number;
  awaitingPaymentDelivery: boolean;
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.projectDetail;

  const billingLine =
    project.billingType === "HOURLY" ? (
      <>
        <Money minor={project.hourlyRateMinor ?? 0} currency={currency} />
        {`${t.effectiveRateUnit} × ${formatHours(hours, locale)} ${t.hourLabel} = `}
        <Money minor={baseMinor} currency={currency} className="font-medium" />
      </>
    ) : (
      <Money minor={project.fixedAmountMinor ?? 0} currency={currency} className="font-medium" />
    );

  function renderExtraActions(extra: ProjectExtra) {
    return (
      <>
        <ExtraDialog projectId={project.id} extra={extra} />
        <ConfirmButton
          action={deleteExtra}
          fields={{ id: extra.id, projectId: project.id }}
          label={dict.common.delete}
          title={t.extraDeleteTitle(extra.title)}
          ariaLabel={t.extraDeleteTitle(extra.title)}
          icon={<Trash2 className="h-3.5 w-3.5" />}
          iconOnly
          confirmTitle={t.extraDeleteTitle(extra.title)}
          details={[
            {
              key: "amount",
              label: (
                <>
                  {t.amountLabel} <Money minor={extra.amountMinor} currency={currency} />
                </>
              ),
            },
            {
              key: "date",
              label: `${t.dateLabel} ${formatDateSmart(extra.date, undefined, locale)}`,
              muted: true,
            },
          ]}
          destructive
          variant="ghost"
        />
      </>
    );
  }

  function renderPaymentActions(payment: Payment) {
    return (
      <>
        <PaymentDialog projects={projectOptions} projectId={project.id} payment={payment} />
        <ConfirmButton
          action={deletePayment}
          fields={{ id: payment.id, projectId: project.id }}
          label={dict.common.delete}
          title={t.paymentDeleteTitle}
          ariaLabel={t.paymentDeleteTitle}
          icon={<Trash2 className="h-3.5 w-3.5" />}
          iconOnly
          confirmTitle={t.paymentDeleteTitle}
          details={[
            {
              key: "amount",
              label: (
                <>
                  {t.amountLabel}{" "}
                  <Money
                    minor={payment.amountMinor}
                    currency={isCurrency(payment.currency) ? payment.currency : "RUB"}
                  />
                </>
              ),
            },
            {
              key: "date",
              label: `${t.dateLabel} ${formatDateSmart(payment.paidAt, undefined, locale)}`,
              muted: true,
            },
            { key: "debt", label: t.paymentDeleteDebtHint, muted: true },
          ]}
          destructive
          variant="ghost"
          successText={t.paymentDeletedToast}
        />
      </>
    );
  }

  return (
    <Card className="min-w-0 border-l-2 border-l-accent lg:col-span-7">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          {t.moneyTitle} <PaymentStateBadge state={paymentState} overdue={overdue && billable} />
        </CardTitle>
        <div className="flex flex-wrap gap-2">
          <ExtraDialog projectId={project.id} />
          <PaymentDialog
            projects={projectOptions}
            projectId={project.id}
            prefillAmount={debtMinor > 0 ? debtMinor : undefined}
            triggerLabel={debtMinor > 0 ? t.paidButton : dict.dialogs.payment.addButton}
            triggerVariant={debtMinor > 0 && !awaitingPaymentDelivery ? "default" : "secondary"}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Главные финансовые цифры сверху */}
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/60 bg-surface-2 p-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-muted">{t.costTile}</p>
            <Money minor={earnedMinor} currency={project.currency} className="font-semibold" />
            {extrasMinor > 0 ? <p className="text-[11px] text-muted">{t.basePlusExtras}</p> : null}
          </div>
          <div>
            <p className="text-xs text-muted">{t.paidTile}</p>
            <Money
              minor={paidMinor}
              currency={project.currency}
              className={cn("font-semibold", paidMinor > 0 ? "text-success" : "text-muted")}
            />
          </div>
          <div>
            <p className="text-xs text-muted">
              {debtMinor < 0
                ? earnedMinor === 0
                  ? t.advanceTile
                  : t.overpayTile
                : debtMinor > 0 && !billable
                  ? t.remainingLabel
                  : t.debtTile}
            </p>
            <Money
              minor={debtMinor < 0 ? Math.abs(debtMinor) : debtMinor}
              currency={project.currency}
              className={cn(
                "font-semibold",
                debtMinor < 0
                  ? "text-success"
                  : debtMinor > 0 && billable
                    ? overdue
                      ? "text-danger"
                      : "text-text"
                    : "text-muted",
              )}
            />
          </div>
          <div>
            <p className="text-xs text-muted">{t.taxTile(taxRate)}</p>
            {taxByCurrency.length <= 1 ? (
              <Money
                minor={taxByCurrency[0]?.taxMinor ?? taxMinor}
                currency={taxByCurrency[0]?.currency ?? project.currency}
                className="font-medium"
              />
            ) : (
              <div className="space-y-0.5">
                {taxByCurrency.map((item) => (
                  <Money
                    key={item.currency}
                    minor={item.taxMinor}
                    currency={item.currency}
                    className="block font-medium"
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="break-words rounded-lg border border-border px-3 py-2 text-sm">
          <span className="text-muted">{getBillingTypeLabel(project.billingType, locale)}: </span>
          {billingLine}
        </div>

        {extras.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">
              {t.extrasHeading}
            </p>
            <div className="divide-y divide-border rounded-lg border border-border">
              {extras.map((extra) => (
                <div
                  key={extra.id}
                  className="group px-3 py-2.5 transition-colors hover:bg-surface-2/60"
                >
                  <div className="flex items-start justify-between gap-2 sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm">{extra.title}</p>
                      <p className="mt-0.5 hidden break-words text-xs text-muted sm:block">
                        {formatDateSmart(extra.date, undefined, locale)}
                        {extra.note ? ` · ${extra.note}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Money
                        minor={extra.amountMinor}
                        currency={project.currency}
                        className="whitespace-nowrap text-sm font-medium sm:font-normal"
                      />
                      <div className="hidden items-center gap-0.5 opacity-55 transition-opacity group-hover:opacity-100 focus-within:opacity-100 sm:flex">
                        {renderExtraActions(extra)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2 sm:hidden">
                    <p className="min-w-0 flex-1 break-words text-xs text-muted">
                      {formatDateSmart(extra.date, undefined, locale)}
                      {extra.note ? ` · ${extra.note}` : ""}
                    </p>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {renderExtraActions(extra)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">
            {t.paymentsHeading}
          </p>
          {payments.length > 0 ? (
            <div className="divide-y divide-border/60 rounded-lg border border-border/60 sm:divide-y-0 sm:border-0">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="group px-2.5 py-2 text-sm transition-colors hover:bg-surface-2/60 sm:rounded-md sm:px-2 sm:py-1.5"
                >
                  <div className="flex items-start justify-between gap-2 sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-muted">
                        <span className="tabular text-text/90">
                          {formatDateSmart(payment.paidAt, undefined, locale)}
                        </span>
                        {" · "}
                        <span>{getPaymentMethodLabel(payment.method, locale)}</span>
                      </p>
                      {payment.note ? (
                        <p className="mt-0.5 hidden break-words text-xs text-muted sm:block">
                          {payment.note}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="flex flex-col items-end">
                        <Money
                          minor={payment.amountMinor}
                          currency={payment.currency}
                          className="whitespace-nowrap font-medium"
                        />
                        {payment.currency !== project.currency &&
                        payment.fxRateToProject != null ? (
                          <span className="whitespace-nowrap text-xs tabular text-muted">
                            {dict.finance.fxRatePrefix} {payment.fxRateToProject} →{" "}
                            <Money
                              minor={Math.round(payment.amountMinor * payment.fxRateToProject)}
                              currency={currency}
                            />
                          </span>
                        ) : null}
                      </div>
                      <div className="hidden items-center gap-0.5 opacity-55 transition-opacity group-hover:opacity-100 focus-within:opacity-100 sm:flex">
                        {renderPaymentActions(payment)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2 sm:hidden">
                    <p className="min-w-0 flex-1 break-words text-xs text-muted">
                      {payment.note ?? ""}
                    </p>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {renderPaymentActions(payment)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">{t.paymentsEmpty}.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
