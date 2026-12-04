import Link from "next/link";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Archive, CheckCircle2, FolderKanban, Kanban, Table2, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { SortableTh } from "@/components/sortable-th";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { StatusAge } from "@/components/status-age";
import { PROJECT_STATUS_LABEL, StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { ConfirmButton } from "@/components/confirm-button";
import { ProjectsKanban } from "@/components/projects-kanban";
import { ProjectDialog } from "@/components/forms/project-dialog";
import {
  countProjectTabs,
  countSearchMatchesByTab,
  getClientSuggestions,
  listProjects,
} from "@/lib/queries/projects";
import { deleteProject } from "@/lib/actions/projects";
import { PROJECT_STATUSES, type ProjectTab } from "@/lib/constants";
import { CURRENCIES, isCurrency } from "@/lib/money";
import { pluralHours } from "@/lib/dates";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";
import {
  defaultDirFor,
  isSortDir,
  isSortKey,
  SORT_KEYS,
  SORT_LABEL,
  sortRows,
  type SortDir,
  type SortKey,
} from "@/lib/sorting";

function formatArchivedDate(timestampMs: number | null): string {
  if (!timestampMs) return "—";
  return format(new Date(timestampMs), "d MMM yyyy", { locale: ru });
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" && params.q.trim() !== "" ? params.q : undefined;
  const rawStatus =
    typeof params.status === "string" && params.status !== "" ? params.status : undefined;
  const currency =
    typeof params.currency === "string" && params.currency !== "" ? params.currency : undefined;
  const onlyDebt = params.onlyDebt === "1";

  const rawTab = typeof params.tab === "string" ? params.tab : undefined;
  const tab: ProjectTab =
    rawTab === "completed" || rawTab === "archive" || rawTab === "active"
      ? rawTab
      : params.archived === "1"
        ? "archive"
        : "active";

  // Фильтр по рабочему статусу и канбан имеют смысл только для активных проектов.
  const status = tab === "active" ? rawStatus : undefined;
  const defaultView = tab === "active" ? "kanban" : "table";
  const view =
    tab === "active" && (params.view === "table" || params.view === "kanban")
      ? params.view
      : defaultView;

  const rawSort = typeof params.sort === "string" ? params.sort : undefined;
  const rawDir = typeof params.dir === "string" ? params.dir : undefined;
  const sortKey: SortKey | null = isSortKey(rawSort) ? rawSort : null;
  const sortDir: SortDir = isSortDir(rawDir) ? rawDir : sortKey ? defaultDirFor(sortKey) : "asc";

  const filtered = listProjects({ q, status, currency, onlyDebt, tab });
  const rows = sortRows(filtered, sortKey, sortDir);
  const counts = countProjectTabs();
  const clientSuggestions = getClientSuggestions();

  const tabParam = tab === "active" ? undefined : tab;
  const hasActiveFilters = Boolean(q || status || currency || onlyDebt);

  const currentParams = {
    q,
    status,
    currency,
    onlyDebt: onlyDebt ? "1" : undefined,
    tab: tabParam,
    sort: sortKey ?? undefined,
    dir: sortKey ? sortDir : undefined,
  };

  const sortBaseParams = {
    q,
    status,
    currency,
    onlyDebt: onlyDebt ? "1" : undefined,
    tab: tabParam,
    view: view === defaultView ? undefined : view,
  };
  const sortBase = `/projects${buildQuery(sortBaseParams)}`;

  const resetHref = `/projects${buildQuery({
    tab: tabParam,
    view: view === defaultView ? undefined : view,
    sort: sortKey ?? undefined,
    dir: sortKey ? sortDir : undefined,
  })}`;

  const validStatus =
    status && (PROJECT_STATUSES as readonly string[]).includes(status) ? status : undefined;
  const kanbanStatuses = validStatus ? [validStatus] : [...PROJECT_STATUSES];

  // Если поиск в текущей вкладке ничего не нашёл, проверяем совпадения в других вкладках.
  const otherTabMatches = rows.length === 0 && q ? countSearchMatchesByTab(q) : null;
  const otherTabLinks = otherTabMatches
    ? ([
        tab !== "active" && otherTabMatches.active > 0
          ? {
              href: `/projects${buildQuery({ q })}`,
              label: `Активные (${otherTabMatches.active})`,
            }
          : null,
        tab !== "completed" && otherTabMatches.completed > 0
          ? {
              href: `/projects${buildQuery({ tab: "completed", q })}`,
              label: `Завершённые (${otherTabMatches.completed})`,
            }
          : null,
        tab !== "archive" && otherTabMatches.archive > 0
          ? {
              href: `/projects${buildQuery({ tab: "archive", q })}`,
              label: `Архив (${otherTabMatches.archive})`,
            }
          : null,
      ].filter(Boolean) as Array<{ href: string; label: string }>)
    : [];

  const emptyConfig =
    tab === "completed"
      ? {
          title: q ? `По запросу «${q}» в завершённых пусто` : "Завершённых проектов пока нет",
          description: q
            ? "Попробуй изменить запрос или проверь другие вкладки."
            : "Закрывай готовые проекты из карточки — они появятся здесь.",
        }
      : tab === "archive"
        ? {
            title: q ? `По запросу «${q}» в архиве пусто` : "Архив пуст",
            description: q
              ? "Попробуй изменить запрос или проверь другие вкладки."
              : "Сюда попадают отменённые или отложенные проекты.",
          }
        : {
            title: q ? `По запросу «${q}» среди активных пусто` : "Проектов не найдено",
            description: hasActiveFilters
              ? "Измени фильтры или проверь другие вкладки."
              : "Добавь первый проект, чтобы начать работу.",
          };

  return (
    <div>
      <PageHeader title="Проекты" description={`${rows.length} в выборке`} />

      {/* Единый тулбар: вкладки слева, переключатель вида справа (только для активных) */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-md border border-border bg-surface p-1">
          <Link
            href={`/projects${buildQuery({ q })}`}
            aria-current={tab === "active" ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded px-3 py-1 text-xs transition-colors",
              tab === "active"
                ? "bg-surface-2 font-medium text-text"
                : "text-muted hover:text-text",
            )}
          >
            Активные ({counts.active})
          </Link>
          <Link
            href={`/projects${buildQuery({ tab: "completed", q })}`}
            aria-current={tab === "completed" ? "page" : undefined}
            className={cn(
              "flex items-center gap-1 whitespace-nowrap rounded px-3 py-1 text-xs transition-colors",
              tab === "completed"
                ? "bg-surface-2 font-medium text-text"
                : "text-muted hover:text-text",
            )}
          >
            <CheckCircle2 className="h-3 w-3" />
            Завершённые ({counts.completed})
          </Link>
          <Link
            href={`/projects${buildQuery({ tab: "archive", q })}`}
            aria-current={tab === "archive" ? "page" : undefined}
            className={cn(
              "flex items-center gap-1 whitespace-nowrap rounded px-3 py-1 text-xs transition-colors",
              tab === "archive"
                ? "bg-surface-2 font-medium text-text"
                : "text-muted hover:text-text",
            )}
          >
            <Archive className="h-3 w-3" />
            Архив ({counts.archive})
          </Link>
        </div>

        {tab === "active" ? (
          <div className="flex w-fit gap-1 rounded-md border border-border bg-surface p-1">
            <Link
              href={`/projects${buildQuery(currentParams, {
                view: defaultView === "kanban" ? undefined : "kanban",
              })}`}
              aria-current={view === "kanban" ? "true" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs transition-colors",
                view === "kanban"
                  ? "bg-surface-2 font-medium text-text"
                  : "text-muted hover:text-text",
              )}
            >
              <Kanban className="h-3.5 w-3.5" />
              Канбан
            </Link>
            <Link
              href={`/projects${buildQuery(currentParams, {
                view: defaultView === "table" ? undefined : "table",
              })}`}
              aria-current={view === "table" ? "true" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs transition-colors",
                view === "table"
                  ? "bg-surface-2 font-medium text-text"
                  : "text-muted hover:text-text",
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              Таблица
            </Link>
          </div>
        ) : null}
      </div>

      <AutoSubmitForm
        key={`${tabParam ?? "active"}:${view}:${q ?? ""}:${status ?? ""}:${currency ?? ""}:${onlyDebt ? "1" : "0"}:${sortKey ?? ""}:${sortDir}`}
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        {view !== defaultView ? <input type="hidden" name="view" value={view} /> : null}
        {tabParam ? <input type="hidden" name="tab" value={tabParam} /> : null}
        {q ? <input type="hidden" name="q" value={q} /> : null}
        {sortKey ? <input type="hidden" name="sort" value={sortKey} /> : null}
        {sortKey ? <input type="hidden" name="dir" value={sortDir} /> : null}
        {tab === "active" ? (
          <Select
            name="status"
            defaultValue={status ?? ""}
            className="min-w-[140px] flex-1 sm:w-40 sm:flex-none"
          >
            <option value="">Все статусы</option>
            {PROJECT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {PROJECT_STATUS_LABEL[item]}
              </option>
            ))}
          </Select>
        ) : null}
        <Select name="currency" defaultValue={currency ?? ""} className="w-28">
          <option value="">Валюта</option>
          {CURRENCIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-2 px-3 text-sm text-muted transition-colors hover:border-muted/50 hover:text-text">
          <input
            type="checkbox"
            name="onlyDebt"
            value="1"
            defaultChecked={onlyDebt}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
          с долгом
        </label>
        {hasActiveFilters ? (
          <Link href={resetHref} className="px-2 text-xs text-muted hover:text-text">
            Сбросить
          </Link>
        ) : null}
      </AutoSubmitForm>

      {rows.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={emptyConfig.title}
          description={emptyConfig.description}
          action={
            otherTabLinks.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {otherTabLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    Показать: {link.label}
                  </Link>
                ))}
              </div>
            ) : tab === "active" && !hasActiveFilters ? (
              <ProjectDialog clientSuggestions={clientSuggestions} triggerLabel="Добавить проект" />
            ) : undefined
          }
        />
      ) : view === "table" ? (
        <>
          {/* Мобильная сортировка для карточек (< md) */}
          <div className="mb-2.5 flex items-center gap-2 md:hidden">
            <AutoSubmitForm
              key={`msort:${tabParam ?? "active"}:${view}:${q ?? ""}:${status ?? ""}:${currency ?? ""}:${onlyDebt ? "1" : "0"}:${sortKey ?? ""}:${sortDir}`}
              className="flex flex-1 items-center gap-2"
            >
              {view !== defaultView ? <input type="hidden" name="view" value={view} /> : null}
              {tabParam ? <input type="hidden" name="tab" value={tabParam} /> : null}
              {q ? <input type="hidden" name="q" value={q} /> : null}
              {status ? <input type="hidden" name="status" value={status} /> : null}
              {currency ? <input type="hidden" name="currency" value={currency} /> : null}
              {onlyDebt ? <input type="hidden" name="onlyDebt" value="1" /> : null}
              <Select
                name="sort"
                defaultValue={sortKey ?? ""}
                aria-label="Сортировка проектов"
                className="flex-1"
              >
                <option value="">По дате обновления</option>
                {SORT_KEYS.map((key) => (
                  <option key={key} value={key}>
                    Сортировка: {SORT_LABEL[key]}
                  </option>
                ))}
              </Select>
              {sortKey ? (
                <Link
                  href={`${sortBase}${sortBase.includes("?") ? "&" : "?"}sort=${sortKey}&dir=${sortDir === "asc" ? "desc" : "asc"}`}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                  title="Изменить направление сортировки"
                >
                  {sortDir === "asc" ? "↑" : "↓"}
                </Link>
              ) : null}
            </AutoSubmitForm>
          </div>

          {/* Мобильный список карточек — вся информация без обрезки колонок */}
          <div className="space-y-2.5 md:hidden">
            {rows.map((row) => {
              const currencyCode = isCurrency(row.project.currency) ? row.project.currency : "RUB";
              return (
                <div
                  key={row.project.id}
                  className="rounded-lg border border-border bg-surface p-3.5"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="block break-words text-sm font-medium leading-snug text-text hover:text-accent"
                      >
                        {row.project.title}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                        {row.project.clientName ? (
                          <Link
                            href={`/projects${buildQuery({ tab: tabParam, view: view === defaultView ? undefined : view, q: row.project.clientName })}`}
                            className="hover:text-text"
                          >
                            {row.project.clientName}
                          </Link>
                        ) : (
                          <span>Без заказчика</span>
                        )}
                        {tab === "active" ? (
                          <>
                            <span>·</span>
                            <DueDate
                              iso={row.project.deadline}
                              mode={row.project.deadlineMode}
                              className="text-xs"
                            />
                          </>
                        ) : (
                          <>
                            <span>·</span>
                            <span>
                              {tab === "completed" ? "Закрыт" : "В архиве"}{" "}
                              {formatArchivedDate(row.project.archivedAt)}
                            </span>
                          </>
                        )}
                        {row.project.unitsTotal ? (
                          <>
                            <span>·</span>
                            <span className="tabular">
                              {row.project.unitsDone}/{row.project.unitsTotal}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge status={row.project.status} />
                      {tab === "active" ? (
                        <StatusAge since={row.project.statusChangedAt} />
                      ) : row.billable && row.debtMinor > 0 ? (
                        <Badge variant="danger">Долг</Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <div>
                        <span className="text-muted">Стоимость: </span>
                        <Money
                          minor={row.earnedMinor}
                          currency={row.project.currency}
                          className="font-medium text-text"
                        />
                      </div>
                      {row.paidMinor > 0 && row.debtMinor > 0 ? (
                        <div>
                          <span className="text-muted">Опл.: </span>
                          <Money
                            minor={row.paidMinor}
                            currency={row.project.currency}
                            className="text-text/90"
                          />
                        </div>
                      ) : null}
                      {row.debtMinor > 0 ? (
                        <div>
                          <span className="text-muted">
                            {row.billable ? "Долг: " : "Остаток: "}
                          </span>
                          <Money
                            minor={row.debtMinor}
                            currency={row.project.currency}
                            className={row.billable ? "font-medium text-danger" : "text-muted"}
                          />
                        </div>
                      ) : row.debtMinor < 0 ? (
                        <div>
                          <span className="text-muted">Аванс: </span>
                          <Money
                            minor={Math.abs(row.debtMinor)}
                            currency={row.project.currency}
                            className="font-medium text-success"
                          />
                        </div>
                      ) : row.earnedMinor > 0 ? (
                        <span className="font-medium text-success">Оплачен</span>
                      ) : null}
                    </div>

                    <div className="shrink-0">
                      <ConfirmButton
                        action={deleteProject}
                        fields={{ id: row.project.id }}
                        label="Удалить"
                        title={`Удалить «${row.project.title}»`}
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        iconOnly
                        confirmTitle={`Удалить «${row.project.title}»?`}
                        confirmText="Исчезнет всё: доплаты, платежи, часы и правки. Отменить это будет нельзя."
                        details={[
                          {
                            key: "earned",
                            label: (
                              <>
                                Стоимость: <Money minor={row.earnedMinor} currency={currencyCode} />
                              </>
                            ),
                          },
                          row.debtMinor > 0
                            ? {
                                key: "debt",
                                label: (
                                  <>
                                    Долг: <Money minor={row.debtMinor} currency={currencyCode} />
                                  </>
                                ),
                              }
                            : { key: "debt", label: "Долга нет", muted: true },
                          row.hours > 0
                            ? { key: "hours", label: pluralHours(row.hours), muted: true }
                            : { key: "hours", label: "Часов нет", muted: true },
                        ]}
                        destructive
                        variant="ghost"
                        size="sm"
                        successText="Проект удалён"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Десктопная таблица */}
          <div className="hidden md:block">
            <Table>
              <Thead>
                <tr>
                  <SortableTh
                    sortKey="title"
                    label="Проект"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="client"
                    label="Заказчик"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="status"
                    label="Статус"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  {tab === "active" ? (
                    <SortableTh
                      sortKey="deadline"
                      label="Дедлайн"
                      activeKey={sortKey}
                      activeDir={sortDir}
                      baseHref={sortBase}
                    />
                  ) : (
                    <Th>{tab === "completed" ? "Закрыт" : "В архиве"}</Th>
                  )}
                  <SortableTh
                    sortKey="units"
                    label="Объём"
                    align="right"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="earned"
                    label="Стоимость"
                    align="right"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="paid"
                    label="Оплачено"
                    align="right"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="debt"
                    label="Долг"
                    align="right"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <Th className="w-10" />
                </tr>
              </Thead>
              <tbody>
                {rows.map((row) => (
                  <Tr key={row.project.id}>
                    <Td>
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="font-medium hover:text-accent"
                      >
                        {row.project.title}
                      </Link>
                      {tab !== "active" && row.billable && row.debtMinor > 0 ? (
                        <Badge variant="danger" className="ml-2">
                          Долг
                        </Badge>
                      ) : null}
                    </Td>
                    <Td className="text-muted">
                      {row.project.clientName ? (
                        <Link
                          href={`/projects${buildQuery({ tab: tabParam, view: view === defaultView ? undefined : view, q: row.project.clientName })}`}
                          className="hover:text-text"
                          title={`Все проекты заказчика «${row.project.clientName}»`}
                        >
                          {row.project.clientName}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td>
                      <StatusBadge status={row.project.status} />
                      {tab === "active" ? (
                        <StatusAge since={row.project.statusChangedAt} className="ml-2" />
                      ) : null}
                    </Td>
                    <Td className="text-muted">
                      {tab === "active" ? (
                        <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                      ) : (
                        formatArchivedDate(row.project.archivedAt)
                      )}
                    </Td>
                    <Td className="text-right tabular text-muted">
                      {row.project.unitsTotal
                        ? `${row.project.unitsDone}/${row.project.unitsTotal}`
                        : "—"}
                    </Td>
                    <Td className="text-right">
                      <Money minor={row.earnedMinor} currency={row.project.currency} />
                    </Td>
                    <Td className="text-right">
                      <Money minor={row.paidMinor} currency={row.project.currency} />
                    </Td>
                    <Td className="text-right">
                      {row.debtMinor > 0 ? (
                        <Money
                          minor={row.debtMinor}
                          currency={row.project.currency}
                          className={row.billable ? "font-medium text-danger" : "text-muted"}
                        />
                      ) : row.debtMinor < 0 ? (
                        <Money
                          minor={Math.abs(row.debtMinor)}
                          currency={row.project.currency}
                          prefix="+"
                          className="font-medium text-success"
                        />
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </Td>
                    <Td>
                      <div className="opacity-80 transition-opacity sm:opacity-45 sm:group-hover:opacity-100 focus-within:opacity-100">
                        <ConfirmButton
                          action={deleteProject}
                          fields={{ id: row.project.id }}
                          label="Удалить"
                          title={`Удалить «${row.project.title}»`}
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle={`Удалить «${row.project.title}»?`}
                          confirmText="Исчезнет всё: доплаты, платежи, часы и правки. Отменить это будет нельзя."
                          details={[
                            {
                              key: "earned",
                              label: (
                                <>
                                  Стоимость:{" "}
                                  <Money
                                    minor={row.earnedMinor}
                                    currency={
                                      isCurrency(row.project.currency)
                                        ? row.project.currency
                                        : "RUB"
                                    }
                                  />
                                </>
                              ),
                            },
                            row.debtMinor > 0
                              ? {
                                  key: "debt",
                                  label: (
                                    <>
                                      Долг:{" "}
                                      <Money
                                        minor={row.debtMinor}
                                        currency={
                                          isCurrency(row.project.currency)
                                            ? row.project.currency
                                            : "RUB"
                                        }
                                      />
                                    </>
                                  ),
                                }
                              : { key: "debt", label: "Долга нет", muted: true },
                            row.hours > 0
                              ? { key: "hours", label: pluralHours(row.hours), muted: true }
                              : { key: "hours", label: "Часов нет", muted: true },
                          ]}
                          destructive
                          variant="ghost"
                          size="sm"
                          successText="Проект удалён"
                        />
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      ) : (
        <ProjectsKanban
          rows={rows}
          statuses={kanbanStatuses}
          enableDrag={tab === "active" && !validStatus}
        />
      )}
    </div>
  );
}
