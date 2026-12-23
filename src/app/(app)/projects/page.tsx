import Link from "next/link";
import { format } from "date-fns";
import { enUS, ru } from "date-fns/locale";
import { Archive, CheckCircle2, FolderKanban, Kanban, Table2, Trash2 } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { ConfirmButton } from "@/components/confirm-button";
import { DueDate } from "@/components/due-date";
import { EmptyState } from "@/components/empty-state";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/page-header";
import { ProjectsKanban } from "@/components/projects-kanban";
import { SortableTh } from "@/components/sortable-th";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { deleteProject } from "@/lib/actions/projects";
import { getProjectStatusLabel, PROJECT_STATUSES, type ProjectTab } from "@/lib/constants";
import { pluralHours } from "@/lib/dates";
import { getServerDictionary } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n/types";
import { CURRENCIES, isCurrency } from "@/lib/money";
import {
  countProjectTabs,
  countSearchMatchesByTab,
  getClientSuggestions,
  listProjects,
} from "@/lib/queries/projects";
import {
  ACTIVE_SORT_KEYS,
  ARCHIVED_SORT_KEYS,
  defaultDirFor,
  getSortLabel,
  isSortDir,
  isSortKey,
  sortRows,
  type SortDir,
  type SortKey,
} from "@/lib/sorting";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";

function formatArchivedDate(timestampMs: number | null, locale: Locale): string {
  if (!timestampMs) return "—";
  return format(new Date(timestampMs), locale === "en" ? "MMM d, yyyy" : "d MMM yyyy", {
    locale: locale === "en" ? enUS : ru,
  });
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, dict } = await getServerDictionary();
  const t = dict.projects;

  const params = await searchParams;
  const q = typeof params.q === "string" && params.q.trim() !== "" ? params.q : undefined;
  const rawStatus =
    typeof params.status === "string" && params.status !== "" ? params.status : undefined;
  const rawCurrency = typeof params.currency === "string" ? params.currency : "";
  const currency = isCurrency(rawCurrency) ? rawCurrency : undefined;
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

  const allowedSortKeys: readonly SortKey[] =
    tab === "active" ? ACTIVE_SORT_KEYS : ARCHIVED_SORT_KEYS;
  const rawSort = typeof params.sort === "string" ? params.sort : undefined;
  const rawDir = typeof params.dir === "string" ? params.dir : undefined;
  const sortKey: SortKey | null =
    isSortKey(rawSort) && allowedSortKeys.includes(rawSort) ? rawSort : null;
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
              label: t.matchesInActive(otherTabMatches.active),
            }
          : null,
        tab !== "completed" && otherTabMatches.completed > 0
          ? {
              href: `/projects${buildQuery({ tab: "completed", q })}`,
              label: t.matchesInCompleted(otherTabMatches.completed),
            }
          : null,
        tab !== "archive" && otherTabMatches.archive > 0
          ? {
              href: `/projects${buildQuery({ tab: "archive", q })}`,
              label: t.matchesInArchive(otherTabMatches.archive),
            }
          : null,
      ].filter(Boolean) as Array<{ href: string; label: string }>)
    : [];

  const emptyConfig =
    tab === "completed"
      ? {
          title: q ? t.emptySearchTitle(q) : t.emptyCompletedTitle,
          description: q ? t.noMatchingDescription : t.emptyCompletedDesc,
        }
      : tab === "archive"
        ? {
            title: q ? t.emptySearchTitle(q) : t.emptyArchiveTitle,
            description: q ? t.noMatchingDescription : t.emptyArchiveDesc,
          }
        : {
            title: q ? t.emptySearchTitle(q) : t.noMatchingTitle,
            description: hasActiveFilters ? t.noMatchingDescription : t.noProjectsYetDescription,
          };

  return (
    <div className="mx-auto max-w-[1600px] min-w-0">
      <PageHeader title={t.title} description={t.selectedCount(rows.length)} />

      {/* Единый тулбар: вкладки слева, переключатель вида справа (только для активных) */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-lg border border-border bg-surface p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Link
            href={`/projects${buildQuery({ q })}`}
            aria-current={tab === "active" ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition-colors sm:px-3",
              tab === "active"
                ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-muted hover:text-text",
            )}
          >
            {t.tabActive} ({counts.active})
          </Link>
          <Link
            href={`/projects${buildQuery({ tab: "completed", q })}`}
            aria-current={tab === "completed" ? "page" : undefined}
            className={cn(
              "flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition-colors sm:px-3",
              tab === "completed"
                ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-muted hover:text-text",
            )}
          >
            <CheckCircle2 className="h-3 w-3" />
            {t.tabCompleted} ({counts.completed})
          </Link>
          <Link
            href={`/projects${buildQuery({ tab: "archive", q })}`}
            aria-current={tab === "archive" ? "page" : undefined}
            className={cn(
              "flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition-colors sm:px-3",
              tab === "archive"
                ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-muted hover:text-text",
            )}
          >
            <Archive className="h-3 w-3" />
            {t.tabArchive} ({counts.archive})
          </Link>
        </div>

        {tab === "active" ? (
          <div className="flex w-fit gap-1 rounded-lg border border-border bg-surface p-1">
            <Link
              href={`/projects${buildQuery(currentParams, {
                view: defaultView === "kanban" ? undefined : "kanban",
              })}`}
              aria-current={view === "kanban" ? "true" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors",
                view === "kanban"
                  ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  : "text-muted hover:text-text",
              )}
            >
              <Kanban className="h-3.5 w-3.5" />
              {t.viewKanban}
            </Link>
            <Link
              href={`/projects${buildQuery(currentParams, {
                view: defaultView === "table" ? undefined : "table",
              })}`}
              aria-current={view === "table" ? "true" : undefined}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors",
                view === "table"
                  ? "bg-surface-2 font-medium text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  : "text-muted hover:text-text",
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              {t.viewTable}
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
            className="min-w-[140px] flex-1 sm:w-44 sm:flex-none"
          >
            <option value="">{t.allStatuses}</option>
            {PROJECT_STATUSES.map((item) => (
              <option key={item} value={item}>
                {getProjectStatusLabel(item, locale)}
              </option>
            ))}
          </Select>
        ) : null}
        <Select name="currency" defaultValue={currency ?? ""} className="w-40 shrink-0">
          <option value="">{t.allCurrencies}</option>
          {CURRENCIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 text-sm text-muted transition-colors hover:border-border-strong hover:text-text">
          <input
            type="checkbox"
            name="onlyDebt"
            value="1"
            defaultChecked={onlyDebt}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
          {t.onlyDebt}
        </label>
        {hasActiveFilters ? (
          <Link href={resetHref} className="px-2 text-xs text-muted hover:text-text">
            {dict.common.reset}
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
                    {link.label}
                  </Link>
                ))}
              </div>
            ) : tab === "active" && !hasActiveFilters ? (
              <ProjectDialog clientSuggestions={clientSuggestions} triggerLabel={t.addProject} />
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
                aria-label={t.sortMobileLabel}
                className="flex-1"
              >
                <option value="">{t.sortDefaultOption}</option>
                {allowedSortKeys.map((key) => {
                  const optionLabel =
                    key === "archivedAt"
                      ? tab === "completed"
                        ? t.colCompletedAt
                        : t.colArchivedAt
                      : getSortLabel(key, locale);
                  return (
                    <option key={key} value={key}>
                      {t.sortMobileLabel}: {optionLabel}
                    </option>
                  );
                })}
              </Select>
              {sortKey ? (
                <Link
                  href={`${sortBase}${sortBase.includes("?") ? "&" : "?"}sort=${sortKey}&dir=${sortDir === "asc" ? "desc" : "asc"}`}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                  title={
                    sortDir === "asc"
                      ? t.sortAscArrowTitle(getSortLabel(sortKey, locale))
                      : t.sortDescArrowTitle(getSortLabel(sortKey, locale))
                  }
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
                  className="rounded-xl border border-border bg-surface p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/projects/${row.project.id}`}
                        className="block break-words text-sm font-medium leading-snug text-text hover:text-accent"
                      >
                        {row.project.title}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {row.project.clientName ? (
                          <Link
                            href={`/projects${buildQuery({ tab: tabParam, view: view === defaultView ? undefined : view, q: row.project.clientName })}`}
                            className="hover:text-text"
                          >
                            {row.project.clientName}
                          </Link>
                        ) : (
                          <span>{dict.common.noClient}</span>
                        )}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted">
                        {tab === "active" ? (
                          <DueDate
                            iso={row.project.deadline}
                            mode={row.project.deadlineMode}
                            className="text-xs"
                          />
                        ) : (
                          <span>
                            {tab === "completed" ? t.colCompletedAt : t.colArchivedAt}{" "}
                            {formatArchivedDate(row.project.archivedAt, locale)}
                          </span>
                        )}
                        {row.project.unitsTotal ? (
                          <span className="tabular">
                            {row.project.unitsDone}/{row.project.unitsTotal}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {tab === "active" ? (
                        <StatusBadge status={row.project.status} />
                      ) : row.billable && row.debtMinor > 0 ? (
                        <Badge variant={row.overdue ? "danger" : "default"}>{t.debtBadge}</Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <div>
                        <span className="text-muted">{t.labelCost} </span>
                        <Money
                          minor={row.earnedMinor}
                          currency={row.project.currency}
                          className="font-medium text-text"
                        />
                      </div>
                      {row.paidMinor > 0 && row.debtMinor > 0 ? (
                        <div>
                          <span className="text-muted">{t.paidShort}: </span>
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
                            {row.billable ? `${t.labelDebt} ` : `${t.remainingPrefix} `}
                          </span>
                          <Money
                            minor={row.debtMinor}
                            currency={row.project.currency}
                            className={
                              row.billable
                                ? row.overdue
                                  ? "font-medium text-danger"
                                  : "font-medium text-text"
                                : "text-muted"
                            }
                          />
                        </div>
                      ) : row.debtMinor < 0 ? (
                        <div>
                          <span className="text-muted">{dict.kanban.advancePrefix}: </span>
                          <Money
                            minor={Math.abs(row.debtMinor)}
                            currency={row.project.currency}
                            className="font-medium text-success"
                          />
                        </div>
                      ) : row.earnedMinor > 0 ? (
                        <span className="font-medium text-success">{t.colPaid}</span>
                      ) : null}
                    </div>

                    <div className="shrink-0">
                      <ConfirmButton
                        action={deleteProject}
                        fields={{ id: row.project.id }}
                        label={dict.common.delete}
                        title={t.deleteConfirmTitle(row.project.title)}
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        iconOnly
                        confirmTitle={t.deleteConfirmTitle(row.project.title)}
                        confirmText={t.deleteShortDesc}
                        details={[
                          {
                            key: "earned",
                            label: (
                              <>
                                {t.labelCost}{" "}
                                <Money minor={row.earnedMinor} currency={currencyCode} />
                              </>
                            ),
                          },
                          row.debtMinor > 0
                            ? {
                                key: "debt",
                                label: (
                                  <>
                                    {t.labelDebt}{" "}
                                    <Money minor={row.debtMinor} currency={currencyCode} />
                                  </>
                                ),
                              }
                            : { key: "debt", label: t.noDebt, muted: true },
                          row.hours > 0
                            ? { key: "hours", label: pluralHours(row.hours, locale), muted: true }
                            : { key: "hours", label: t.noTimeEntries, muted: true },
                        ]}
                        destructive
                        variant="ghost"
                        size="sm"
                        successText={dict.projectDetail.deletedToast}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Десктопная таблица */}
          <div className="hidden md:block">
            <Table constrainHeight={false}>
              <Thead>
                <tr>
                  <SortableTh
                    sortKey="title"
                    label={t.colProject}
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="client"
                    label={t.colClient}
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  {tab === "active" ? (
                    <SortableTh
                      sortKey="status"
                      label={t.colStatus}
                      activeKey={sortKey}
                      activeDir={sortDir}
                      baseHref={sortBase}
                    />
                  ) : null}
                  {tab === "active" ? (
                    <SortableTh
                      sortKey="deadline"
                      label={t.colDeadline}
                      activeKey={sortKey}
                      activeDir={sortDir}
                      baseHref={sortBase}
                    />
                  ) : (
                    <SortableTh
                      sortKey="archivedAt"
                      label={tab === "completed" ? t.colCompletedAt : t.colArchivedAt}
                      activeKey={sortKey}
                      activeDir={sortDir}
                      baseHref={sortBase}
                    />
                  )}
                  <SortableTh
                    sortKey="units"
                    label={t.colUnits}
                    align="right"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="earned"
                    label={t.colCost}
                    align="right"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="paid"
                    label={t.colPaid}
                    align="right"
                    activeKey={sortKey}
                    activeDir={sortDir}
                    baseHref={sortBase}
                  />
                  <SortableTh
                    sortKey="debt"
                    label={t.colDebt}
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
                    <Td className="min-w-[180px]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Link
                          href={`/projects/${row.project.id}`}
                          className="font-medium hover:text-accent"
                        >
                          {row.project.title}
                        </Link>
                        {tab !== "active" && row.billable && row.debtMinor > 0 ? (
                          <Badge variant={row.overdue ? "danger" : "default"}>{t.debtBadge}</Badge>
                        ) : null}
                      </div>
                    </Td>
                    <Td className="text-muted">
                      {row.project.clientName ? (
                        <Link
                          href={`/projects${buildQuery({ tab: tabParam, view: view === defaultView ? undefined : view, q: row.project.clientName })}`}
                          className="hover:text-text"
                          title={t.allClientProjectsHint(row.project.clientName)}
                        >
                          {row.project.clientName}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </Td>
                    {tab === "active" ? (
                      <Td>
                        <StatusBadge status={row.project.status} />
                      </Td>
                    ) : null}
                    <Td className="whitespace-nowrap text-muted">
                      {tab === "active" ? (
                        <DueDate
                          iso={row.project.deadline}
                          mode={row.project.deadlineMode}
                          className="whitespace-nowrap"
                        />
                      ) : (
                        formatArchivedDate(row.project.archivedAt, locale)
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
                          className={
                            row.billable
                              ? row.overdue
                                ? "font-medium text-danger"
                                : "font-medium text-text"
                              : "text-muted"
                          }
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
                      <div className="opacity-80 transition-opacity focus-within:opacity-100 sm:opacity-45 sm:group-hover:opacity-100">
                        <ConfirmButton
                          action={deleteProject}
                          fields={{ id: row.project.id }}
                          label={dict.common.delete}
                          title={t.deleteConfirmTitle(row.project.title)}
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          iconOnly
                          confirmTitle={t.deleteConfirmTitle(row.project.title)}
                          confirmText={t.deleteShortDesc}
                          details={[
                            {
                              key: "earned",
                              label: (
                                <>
                                  {t.labelCost}{" "}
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
                                      {t.labelDebt}{" "}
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
                              : { key: "debt", label: t.noDebt, muted: true },
                            row.hours > 0
                              ? { key: "hours", label: pluralHours(row.hours, locale), muted: true }
                              : { key: "hours", label: t.noTimeEntries, muted: true },
                          ]}
                          destructive
                          variant="ghost"
                          size="sm"
                          successText={dict.projectDetail.deletedToast}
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
