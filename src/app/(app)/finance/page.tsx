import Link from "next/link";
import { Download, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { Money } from "@/components/money";
import { EmptyState } from "@/components/empty-state";
import { YearSummary } from "@/components/year-summary";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { getFinance, getPaymentYears, getYearTotals } from "@/lib/queries/finance";
import { getProjectOptions } from "@/lib/queries/projects";
import { CURRENCIES } from "@/lib/money";
import { PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { pluralDays, todayISO } from "@/lib/dates";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const month = typeof params.month === "string" ? params.month : todayISO().slice(0, 7);
  const currency = typeof params.currency === "string" ? params.currency : undefined;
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
  const projects = getProjectOptions();
  const currencies = Array.from(
    new Set([...Object.keys(received), ...Object.keys(tax), ...Object.keys(debts)]),
  ).sort();

  const exportQuery = new URLSearchParams({ month });
  if (currency) exportQuery.set("currency", currency);

  const monthOfSelected = Number(month.slice(5, 7));
  const highlightMonth = Number(month.slice(0, 4)) === year ? monthOfSelected : undefined;

  return (
    <div>
      <PageHeader
        title="Финансы"
        description="Поступления, налог, дебиторка и сводка по валютам"
        actions={
          <PaymentDialog
            key={newOpen ? "new" : "closed"}
            projects={projects}
            defaultOpen={newOpen}
          />
        }
      />

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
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
      </form>

      {currencies.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Данных пока нет"
          description="Добавь платёж или проект со ставкой — здесь появится сводка."
        />
      ) : (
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
      )}

      <p className="mb-4 text-xs text-muted">
        «Пришло» и налог считаются по фактическим поступлениям за месяц. Налог: 4% — если заказчик
        физлицо, 6% — если юрлицо. Оценка, без вычета расходов.
      </p>

      <div className="mb-6">
        <YearSummary year={year} totals={yearRows} currentMonth={highlightMonth} />
      </div>

      <h2 className="mb-2 text-sm font-semibold">Журнал платежей</h2>
      {journal.length === 0 ? (
        <p className="mb-6 text-sm text-muted">За выбранный период платежей нет.</p>
      ) : (
        <div className="mb-6">
          <Table>
            <Thead>
              <tr>
                <Th>Дата</Th>
                <Th>Проект</Th>
                <Th>Заказчик</Th>
                <Th className="text-right">Сумма</Th>
                <Th>Способ</Th>
                <Th>Заметка</Th>
                <Th className="w-10" />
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
                  </Td>
                  <Td className="text-muted">
                    {PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}
                  </Td>
                  <Td className="text-muted">{payment.note ?? "—"}</Td>
                  <Td>
                    <PaymentDialog projects={projects} payment={payment} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}

      <h2 className="mb-2 text-sm font-semibold">Дебиторка</h2>
      {debtors.length === 0 ? (
        <p className="text-sm text-muted">Долгов нет.</p>
      ) : (
        <Table>
          <Thead>
            <tr>
              <Th>Проект</Th>
              <Th>Заказчик</Th>
              <Th>Валюта</Th>
              <Th className="text-right">Долг</Th>
              <Th className="text-right">Просрочка</Th>
            </tr>
          </Thead>
          <tbody>
            {debtors.map((row) => (
              <Tr key={row.project.id}>
                <Td>
                  <Link href={`/projects/${row.project.id}`} className="hover:text-accent">
                    {row.project.title}
                  </Link>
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
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
