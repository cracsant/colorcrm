import Link from "next/link";
import { Archive, CheckCircle2, Download, FolderKanban, Kanban, Table2 } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { EmptyState } from "@/components/empty-state";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { PageHeader } from "@/components/page-header";
import { ProjectsKanban } from "@/components/projects-kanban";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { getProjectStatusLabel, PROJECT_STATUSES, type ProjectTab } from "@/lib/constants";
import { getServerDictionary } from "@/lib/i18n/server";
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
  isSortDir,
  isSortKey,
  sortRows,
  type SortDir,
  type SortKey,
} from "@/lib/sorting";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";
import { ProjectsTableView } from "./_components/projects-table-view";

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

  const sortBase = `/projects${buildQuery({
    q,
    status,
    currency,
    onlyDebt: onlyDebt ? "1" : undefined,
    tab: tabParam,
    view: view === defaultView ? undefined : view,
  })}`;

  const resetHref = `/projects${buildQuery({
    tab: tabParam,
    view: view === defaultView ? undefined : view,
    sort: sortKey ?? undefined,
    dir: sortKey ? sortDir : undefined,
  })}`;

  const exportHref = `/api/export/projects${buildQuery({
    tab: tabParam,
    q,
    status,
    currency,
    onlyDebt: onlyDebt ? "1" : undefined,
    sort: sortKey ?? undefined,
    dir: sortKey ? sortDir : undefined,
    lang: locale,
  })}`;

  const validStatus =
    status && (PROJECT_STATUSES as readonly string[]).includes(status) ? status : undefined;
  const kanbanStatuses = validStatus ? [validStatus] : [...PROJECT_STATUSES];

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
      <PageHeader
        title={t.title}
        description={t.selectedCount(rows.length)}
        actions={
          rows.length > 0 ? (
            <a
              href={exportHref}
              download
              className={buttonVariants({ variant: "outline", size: "sm" })}
              title={t.exportCsvTitle}
            >
              <Download className="h-4 w-4" />
              {t.exportCsv}
            </a>
          ) : undefined
        }
      />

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
        <ProjectsTableView
          rows={rows}
          tab={tab}
          tabParam={tabParam}
          view={view}
          defaultView={defaultView}
          q={q}
          status={status}
          currency={currency}
          onlyDebt={onlyDebt}
          allowedSortKeys={allowedSortKeys}
          sortKey={sortKey}
          sortDir={sortDir}
          sortBase={sortBase}
          locale={locale}
          dict={dict}
        />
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
