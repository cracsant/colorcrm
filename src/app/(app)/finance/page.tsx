import Link from "next/link";
import { BarChart3, Download, Trash2, Wallet } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { ConfirmButton } from "@/components/confirm-button";
import { MonthSwitcher } from "@/components/month-switcher";
import { Money } from "@/components/money";
import { EmptyState } from "@/components/empty-state";
import { YearSummary } from "@/components/year-summary";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { deletePayment } from "@/lib/actions/payments";
import { getFinance, getPaymentYears, getYearTotals } from "@/lib/queries/finance";
import { getProjectOptions } from "@/lib/queries/projects";
import { CURRENCIES, isCurrency } from "@/lib/money";
import { PAYMENT_METHOD_LABEL } from "@/lib/constants";
import {
  currentMonthIso,
  formatDateSmart,
  formatMonthLabel,
  pluralDays,
  todayISO,
} from "@/lib/dates";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const tab = params.tab === "year" ? "year" : "overview";
  const rawMonth = typeof params.month === "string" ? params.month : "";
  const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : currentMonthIso();
  const currency =
    typeof params.currency === "string" && params.currency !== "" ? params.currency : undefined;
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

  const exportQuery = new URLSearchParams(tab === "year" ? { year: String(year) } : { month });
  if (currency) exportQuery.set("currency", currency);

  const monthOfSelected = Number(month.slice(5, 7));
  const highlightMonth = Number(month.slice(0, 4)) === year ? monthOfSelected : undefined;
  const hasAnyData =
    currencies.length > 0 || yearRows.length > 0 || journal.length > 0 || debtors.length > 0;

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Финансы"
        description="Поступления, налог, дебиторка и сводка по валютам"
        actions={
          <a
            href={`/api/export/payments?${exportQuery.toString()}`}
            download
            className={buttonVariants({ variant: "outline", size: "sm" })}
            title={
              tab === "year"
                ? `Экспорт платежей за ${year} год в CSV`
                : `Экспорт платежей за ${formatMonthLabel(month)} в CSV`
            }
          >
            <Download className="h-4 w-4" />
            CSV
          </a>
        }
      />

      {/* Вкладки «Обзор» / «Итоги года» + общий фильтр валюты */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex w-fit gap-1 rounded-md border border-border bg-surface p-1">
          <Link
            href={`/finance${buildQuery({ month: month === currentMonthIso() ? undefined : month, currency })}`}
            aria-current={tab === "overview" ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded px-3 py-1 text-xs transition-colors",
              tab === "overview"
                ? "bg-surface-2 font-medium text-text"
                : "text-muted hover:text-text",
            )}
          >
            <Wallet className="h-3.5 w-3.5" />
            Обзор и дебиторка
          </Link>
          <Link
            href={`/finance${buildQuery({ tab: "year", year: year === currentYear ? undefined : String(year), currency })}`}
            aria-current={tab === "year" ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded px-3 py-1 text-xs transition-colors",
              tab === "year" ? "bg-surface-2 font-medium text-text" : "text-muted hover:text-text",
            )}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Итоги года
          </Link>
        </div>

        <AutoSubmitForm
          key={`cur:${tab}:${month}:${year}:${currency ?? ""}`}
          className="flex items-center gap-2"
        >
          {tab === "year" ? <input type="hidden" name="tab" value="year" /> : null}
          {tab === "year" && year !== currentYear ? (
            <input type="hidden" name="year" value={String(year)} />
          ) : null}
          {tab === "overview" && month !== currentMonthIso() ? (
            <input type="hidden" name="month" value={month} />
          ) : null}
          <Select
            name="currency"
            defaultValue={currency ?? ""}
            aria-label="Фильтр по валюте"
            className="w-36"
          >
            <option value="">Все валюты</option>
            {CURRENCIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </AutoSubmitForm>
      </div>

      {tab === "year" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Сводка за год</h2>
            <AutoSubmitForm
              key={`year:${year}:${currency ?? ""}`}
              className="flex items-center gap-2"
            >
              <input type="hidden" name="tab" value="year" />
              {currency ? <input type="hidden" name="currency" value={currency} /> : null}
              <Select
                name="year"
                defaultValue={String(year)}
                aria-label="Год сводки"
                className="w-28"
              >
                {years.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </AutoSubmitForm>
          </div>

          <YearSummary
            year={year}
            totals={yearRows}
            currentMonth={highlightMonth}
            currencyFilter={currency}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Сводка месяца с локальным переключением месяца */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Сводка за {formatMonthLabel(month)}</h2>
              <MonthSwitcher month={month} basePath="/finance" extraParams={{ currency }} />
            </div>

            {currencies.length > 0 ? (
              <>
                <div className="grid gap-3 md:grid-cols-3">
                  {currencies.map((item) => (
                    <Card key={item}>
                      <CardHeader className="pb-2 pt-3">
                        <CardTitle className="text-xs uppercase tracking-wide text-muted">
                          {item}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3 pt-2">
                        <div>
                          <p className="text-xs text-muted">Пришло за месяц</p>
                          <Money
                            minor={received[item] ?? 0}
                            currency={item}
                            className="mt-0.5 block text-xl font-semibold text-success"
                          />
                        </div>
                        <div className="space-y-1.5 border-t border-border pt-2.5 text-sm">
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
                              className={cn(
                                "font-medium",
                                (debts[item]?.overdue ?? 0) > 0 ? "text-danger" : "text-muted",
                              )}
                            />
                          </div>
                          {(debts[item]?.total ?? 0) > 0 ? (
                            <div className="flex items-baseline justify-between border-t border-border/60 pt-1.5">
                              <span className="text-muted">Всего долг</span>
                              <Money
                                minor={debts[item]?.total ?? 0}
                                currency={item}
                                className="font-medium"
                              />
                            </div>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <p className="text-xs text-muted">
                  «Пришло» и налог — по фактическим поступлениям за выбранный месяц (4% с физлиц, 6%
                  с юрлиц). «Ожидается» и «Просрочено» — текущая дебиторка.
                </p>
              </>
            ) : !hasAnyData ? (
              <EmptyState
                icon={Wallet}
                title="Данных пока нет"
                description={
                  currency
                    ? `По валюте ${currency} нет поступлений и долгов за ${formatMonthLabel(month)}.`
                    : "Добавь платёж или проект со ставкой — здесь появится сводка."
                }
                action={
                  currency ? (
                    <Link
                      href={`/finance${buildQuery({ month: month === currentMonthIso() ? undefined : month })}`}
                      className={buttonVariants({ variant: "secondary", size: "sm" })}
                    >
                      Все валюты
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <p className="text-sm text-muted">За выбранный период и валюту поступлений нет.</p>
            )}
          </section>

          {hasAnyData ? (
            <>
              {/* 2. Дебиторка — сразу на первом экране */}
              <section id="debtors" className="scroll-mt-4 space-y-2">
                <h2 className="text-sm font-semibold">Дебиторка ({debtors.length})</h2>
                {debtors.length === 0 ? (
                  <p className="text-sm text-muted">Долгов нет.</p>
                ) : (
                  <>
                    <div className="space-y-2 md:hidden">
                      {debtors.map((row) => {
                        const dialogProjects = paymentProjectIds.has(row.project.id)
                          ? paymentProjects
                          : [
                              ...paymentProjects,
                              {
                                id: row.project.id,
                                title: row.project.title,
                                currency: row.project.currency,
                                debtMinor: row.debtMinor,
                              },
                            ];
                        return (
                          <div
                            key={row.project.id}
                            className="rounded-lg border border-border bg-surface p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Link
                                    href={`/projects/${row.project.id}`}
                                    className="break-words text-sm font-medium leading-snug hover:text-accent"
                                  >
                                    {row.project.title}
                                  </Link>
                                  {row.project.archivedAt != null ? (
                                    <Badge variant="default">Завершён</Badge>
                                  ) : null}
                                </div>
                                <p className="mt-0.5 text-xs text-muted">
                                  {row.project.clientName ?? "Без заказчика"}
                                </p>
                              </div>

                              <Money
                                minor={row.debtMinor}
                                currency={row.project.currency}
                                className="shrink-0 whitespace-nowrap text-sm font-semibold text-danger"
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
                                  ? `Просрочка: ${pluralDays(row.overdueDays)}`
                                  : "Срок не просрочен"}
                              </span>
                              <PaymentDialog
                                projects={dialogProjects}
                                defaultProjectId={row.project.id}
                                defaultCurrency={row.project.currency}
                                prefillAmount={row.debtMinor}
                                triggerLabel="Оплачено"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="hidden md:block">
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
                                <Link
                                  href={`/projects/${row.project.id}`}
                                  className="font-medium hover:text-accent"
                                >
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
                              <Td
                                className={cn(
                                  "text-right",
                                  row.overdue ? "font-medium text-danger" : "text-muted",
                                )}
                              >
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
                                            debtMinor: row.debtMinor,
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
                    </div>
                  </>
                )}
              </section>

              {/* 3. Журнал платежей за выбранный месяц */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold">
                  Журнал платежей · {formatMonthLabel(month)} ({journal.length})
                </h2>
                {journal.length === 0 ? (
                  <p className="text-sm text-muted">За выбранный месяц платежей нет.</p>
                ) : (
                  <>
                    <div className="space-y-2 md:hidden">
                      {journal.map(({ payment, project }) => {
                        const editProjects =
                          paymentProjectIds.has(payment.projectId) ||
                          !allProjectsById.has(payment.projectId)
                            ? paymentProjects
                            : [...paymentProjects, allProjectsById.get(payment.projectId)!];
                        return (
                          <div
                            key={payment.id}
                            className="rounded-lg border border-border bg-surface p-3.5"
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
                                    {formatDateSmart(payment.paidAt)}
                                  </span>
                                  {" · "}
                                  {PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}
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
                                    курс {payment.fxRateToProject} →{" "}
                                    <Money
                                      minor={Math.round(
                                        payment.amountMinor * payment.fxRateToProject,
                                      )}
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
                                  label="Удалить"
                                  title="Удалить платёж"
                                  ariaLabel="Удалить платёж"
                                  icon={<Trash2 className="h-3.5 w-3.5" />}
                                  iconOnly
                                  confirmTitle="Удалить платёж?"
                                  details={[
                                    {
                                      key: "amount",
                                      label: (
                                        <>
                                          Сумма:{" "}
                                          <Money
                                            minor={payment.amountMinor}
                                            currency={
                                              isCurrency(payment.currency)
                                                ? payment.currency
                                                : "RUB"
                                            }
                                          />
                                        </>
                                      ),
                                    },
                                    ...(project
                                      ? [
                                          {
                                            key: "project",
                                            label: `Проект: ${project.title}`,
                                            muted: true,
                                          },
                                        ]
                                      : []),
                                    {
                                      key: "date",
                                      label: `Дата: ${formatDateSmart(payment.paidAt)}`,
                                      muted: true,
                                    },
                                  ]}
                                  destructive
                                  variant="ghost"
                                  successText="Платёж удалён"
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
                              <Td className="whitespace-nowrap tabular text-muted">
                                {formatDateSmart(payment.paidAt)}
                              </Td>
                              <Td>
                                {project ? (
                                  <Link
                                    href={`/projects/${project.id}`}
                                    className="hover:text-accent"
                                  >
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
                                      minor={Math.round(
                                        payment.amountMinor * payment.fxRateToProject,
                                      )}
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
                                <div className="flex items-center justify-end gap-0.5 opacity-80 transition-opacity sm:opacity-45 sm:group-hover:opacity-100 focus-within:opacity-100">
                                  <PaymentDialog
                                    projects={
                                      paymentProjectIds.has(payment.projectId) ||
                                      !allProjectsById.has(payment.projectId)
                                        ? paymentProjects
                                        : [
                                            ...paymentProjects,
                                            allProjectsById.get(payment.projectId)!,
                                          ]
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
                                        key: "amount",
                                        label: (
                                          <>
                                            Сумма:{" "}
                                            <Money
                                              minor={payment.amountMinor}
                                              currency={
                                                isCurrency(payment.currency)
                                                  ? payment.currency
                                                  : "RUB"
                                              }
                                            />
                                          </>
                                        ),
                                      },
                                      ...(project
                                        ? [
                                            {
                                              key: "project",
                                              label: `Проект: ${project.title}`,
                                              muted: true,
                                            },
                                          ]
                                        : []),
                                      {
                                        key: "date",
                                        label: `Дата: ${formatDateSmart(payment.paidAt)}`,
                                        muted: true,
                                      },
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
                  </>
                )}
              </section>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
