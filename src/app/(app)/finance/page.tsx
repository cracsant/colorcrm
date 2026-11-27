import Link from "next/link";
import { Download, Trash2, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Money } from "@/components/money";
import { EmptyState } from "@/components/empty-state";
import { YearSummary } from "@/components/year-summary";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { deletePayment } from "@/lib/actions/payments";
import { getFinance, getPaymentYears, getYearTotals } from "@/lib/queries/finance";
import { getProjectOptions } from "@/lib/queries/projects";
import { CURRENCIES, formatMoney, isCurrency } from "@/lib/money";
import { PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { currentMonthIso, pluralDays, todayISO } from "@/lib/dates";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawMonth = typeof params.month === "string" ? params.month : "";
  const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : currentMonthIso();
  const currency =
    typeof params.currency === "string" && params.currency !== "" ? params.currency : undefined;
  const newOpen = params.new === "1";
  const currentYear = Number(todayISO().slice(0, 4));
  const parsedYear = Number(params.year);
  const year =
    Number.isInteger(parsedYear) && parsedYear > 1900 && parsedYear < 2200
      ? parsedYear
      : currentYear;

  const { journal, received, tax, debts, debtors } = getFinance(month, currency);
  const yearRows = getYearTotals(year, currency);
  const years = Array.from(new Set([currentYear, ...getPaymentYears()])).sort((a, b) => b - a);
  const paymentProjects = getProjectOptions("payment");
  const allProjectsById = new Map(getProjectOptions("all").map((item) => [item.id, item]));
  const paymentProjectIds = new Set(paymentProjects.map((item) => item.id));
  const currencySet = new Set([
    ...Object.keys(received),
    ...Object.keys(tax),
    ...Object.keys(debts),
  ]);
  const currencies = [...currencySet].sort((a, b) => {
    const ai = (CURRENCIES as readonly string[]).indexOf(a);
    const bi = (CURRENCIES as readonly string[]).indexOf(b);
    return (ai === -1 ? CURRENCIES.length : ai) - (bi === -1 ? CURRENCIES.length : bi);
  });

  const exportQuery = new URLSearchParams({ month });
  if (currency) exportQuery.set("currency", currency);

  const monthOfSelected = Number(month.slice(5, 7));
  const highlightMonth = Number(month.slice(0, 4)) === year ? monthOfSelected : undefined;
  const hasAnyData =
    currencies.length > 0 || yearRows.length > 0 || journal.length > 0 || debtors.length > 0;

  return (
    <div>
      <PageHeader
        title="Финансы"
        description="Поступления, налог, дебиторка и сводка по валютам"
        actions={<PaymentDialog projects={paymentProjects} defaultOpen={newOpen} listenGlobalOpen />}
      />

      <AutoSubmitForm
        key={`${month}:${year}:${currency ?? ""}`}
        className="mb-4 flex flex-wrap items-end gap-2"
      >
        <Input type="month" name="month" defaultValue={month} className="w-40" />
        <Select name="year" defaultValue={String(year)} className="w-28">
          {years.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <Select name="currency" defaultValue={currency ?? ""} className="w-32">
          <option value="">Все валюты</option>
          {CURRENCIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary" size="sm">
          Показать
        </Button>
        <Link
          href={`/api/export/payments?${exportQuery.toString()}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Download className="h-4 w-4" />
          CSV
        </Link>
      </AutoSubmitForm>

      {!hasAnyData ? (
        <EmptyState
          icon={Wallet}
          title="Данных пока нет"
          description="Добавь платёж или проект со ставкой — здесь появится сводка."
        />
      ) : (
        <>
          {currencies.length > 0 ? (
            <>
              <div className="mb-6 grid gap-3 md:grid-cols-3">
                {currencies.map((item) => (
                  <Card key={item}>
                    <CardHeader>
                      <CardTitle>{item}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      <div className="flex items-baseline justify-between">
                        <span className="text-muted">Пришло</span>
                        <Money
                          minor={received[item] ?? 0}
                          currency={item}
                          className="font-medium text-success"
                        />
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-muted">Налог (4/6%)</span>
                        <Money minor={tax[item] ?? 0} currency={item} className="font-medium" />
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-muted">Ожидается</span>
                        <Money
                          minor={(debts[item]?.total ?? 0) - (debts[item]?.overdue ?? 0)}
                          currency={item}
                        />
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-muted">Просрочено</span>
                        <Money
                          minor={debts[item]?.overdue ?? 0}
                          currency={item}
                          className="font-medium text-danger"
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <p className="mb-4 text-xs text-muted">
                «Пришло» и налог считаются по фактическим поступлениям за месяц. Налог: 4% — если
                заказчик физлицо, 6% — если юрлицо. Оценка, без вычета расходов.
              </p>
            </>
          ) : null}

          <div className="mb-6">
            <YearSummary year={year} totals={yearRows} currentMonth={highlightMonth} />
          </div>

          <h2 className="mb-2 text-sm font-semibold">Журнал платежей</h2>
          {journal.length === 0 ? (
            <p className="mb-6 text-sm text-muted">За выбранный период платежей нет.</p>
          ) : (
            <div className="mb-6">
              <Table constrainHeight={false}>
                <Thead>
                  <tr>
                    <Th>Дата</Th>
                    <Th>Проект</Th>
                    <Th>Заказчик</Th>
                    <Th className="text-right">Сумма</Th>
                    <Th>Способ</Th>
                    <Th>Заметка</Th>
                    <Th className="w-20" />
                  </tr>
                </Thead>
                <tbody>
                  {journal.map(({ payment, project }) => (
                    <Tr key={payment.id}>
                      <Td className="text-muted">{payment.paidAt}</Td>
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
                            курс {payment.fxRateToProject} →{" "}
                            <Money
                              minor={Math.round(payment.amountMinor * payment.fxRateToProject)}
                              currency={project.currency}
                            />
                          </div>
                        ) : null}
                      </Td>
                      <Td className="text-muted">
                        {PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}
                      </Td>
                      <Td className="text-muted">{payment.note ?? "—"}</Td>
                      <Td className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <PaymentDialog
                            projects={
                              paymentProjectIds.has(payment.projectId) ||
                              !allProjectsById.has(payment.projectId)
                                ? paymentProjects
                                : [...paymentProjects, allProjectsById.get(payment.projectId)!]
                            }
                            payment={payment}
                          />
                          <ConfirmButton
                            action={deletePayment}
                            fields={{ id: payment.id, projectId: payment.projectId }}
                            label="Удалить"
                            title="Удалить платёж"
                            ariaLabel="Удалить платёж"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            iconOnly
                            confirmTitle="Удалить платёж?"
                            details={[
                              {
                                label: `Сумма: ${formatMoney(payment.amountMinor, isCurrency(payment.currency) ? payment.currency : "RUB")}`,
                              },
                              ...(project
                                ? [{ label: `Проект: ${project.title}`, muted: true }]
                                : []),
                              { label: `Дата: ${payment.paidAt}`, muted: true },
                            ]}
                            destructive
                            variant="ghost"
                            successText="Платёж удалён"
                          />
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}

          <section id="debtors" className="scroll-mt-4">
            <h2 className="mb-2 text-sm font-semibold">Дебиторка</h2>
            {debtors.length === 0 ? (
              <p className="text-sm text-muted">Долгов нет.</p>
            ) : (
              <Table constrainHeight={false}>
                <Thead>
                  <tr>
                    <Th>Проект</Th>
                    <Th>Заказчик</Th>
                    <Th>Валюта</Th>
                    <Th className="text-right">Долг</Th>
                    <Th className="text-right">Просрочка</Th>
                    <Th className="w-28" />
                  </tr>
                </Thead>
                <tbody>
                  {debtors.map((row) => (
                    <Tr key={row.project.id}>
                      <Td>
                        <Link href={`/projects/${row.project.id}`} className="hover:text-accent">
                          {row.project.title}
                        </Link>
                        {row.project.archivedAt != null ? (
                          <Badge variant="default" className="ml-2">
                            Завершён
                          </Badge>
                        ) : null}
                      </Td>
                      <Td className="text-muted">{row.project.clientName ?? "—"}</Td>
                      <Td className="text-muted">{row.project.currency}</Td>
                      <Td className="text-right">
                        <Money
                          minor={row.debtMinor}
                          currency={row.project.currency}
                          className="font-medium text-danger"
                        />
                      </Td>
                      <Td className="text-right text-muted">
                        {row.overdue ? pluralDays(row.overdueDays) : "—"}
                      </Td>
                      <Td className="text-right">
                        <PaymentDialog
                          projects={
                            paymentProjectIds.has(row.project.id)
                              ? paymentProjects
                              : [
                                  ...paymentProjects,
                                  {
                                    id: row.project.id,
                                    title: row.project.title,
                                    currency: row.project.currency,
                                  },
                                ]
                          }
                          defaultProjectId={row.project.id}
                          defaultCurrency={row.project.currency}
                          prefillAmount={row.debtMinor}
                          triggerLabel="Оплачено"
                        />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </section>
        </>
      )}
    </div>
  );
}
