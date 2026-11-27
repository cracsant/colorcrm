import Link from "next/link";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Archive, CheckCircle2, FolderKanban, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { ClearableSearchInput } from "@/components/clearable-search-input";
import { SortableTh } from "@/components/sortable-th";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { StatusAge } from "@/components/status-age";
import { PROJECT_STATUS_LABEL, StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { ConfirmButton } from "@/components/confirm-button";
import { ProjectsKanban } from "@/components/projects-kanban";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { countProjectTabs, listProjects } from "@/lib/queries/projects";
import { deleteProject } from "@/lib/actions/projects";
import { PROJECT_STATUSES, type ProjectTab } from "@/lib/constants";
import { CURRENCIES, formatMoney, isCurrency } from "@/lib/money";
import { pluralHours } from "@/lib/dates";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";
import { isSortDir, isSortKey, sortRows, type SortDir, type SortKey } from "@/lib/sorting";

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
  const status = typeof params.status === "string" && params.status !== "" ? params.status : undefined;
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

  // По умолчанию: для активных — канбан, для завершённых и архива — таблица.
  const defaultView = tab === "active" ? "kanban" : "table";
  const view = params.view === "table" || params.view === "kanban" ? params.view : defaultView;
  const newOpen = params.new === "1";

  const rawSort = typeof params.sort === "string" ? params.sort : undefined;
  const rawDir = typeof params.dir === "string" ? params.dir : undefined;
  const sortKey: SortKey | null = isSortKey(rawSort) ? rawSort : null;
  const sortDir: SortDir = isSortDir(rawDir) ? rawDir : "asc";

  const filtered = listProjects({ q, status, currency, onlyDebt, tab });
  const rows = sortRows(filtered, sortKey, sortDir);
  const counts = countProjectTabs();

  const tabParam = tab === "active" ? undefined : tab;

  // Фильтры переживают переключение вида и сортировки.
  const currentParams = {
    q,
    status,
    currency,
    onlyDebt: onlyDebt ? "1" : undefined,
    tab: tabParam,
    sort: sortKey ?? undefined,
    dir: sortKey ? sortDir : undefined,
  };

  // База для ссылок сортировки: те же фильтры, но без sort/dir.
  const sortBaseParams = {
    q,
    status,
    currency,
    onlyDebt: onlyDebt ? "1" : undefined,
    tab: tabParam,
    view: view === defaultView ? undefined : view,
  };
  const sortBase = `/projects${buildQuery(sortBaseParams)}`;

  // «Сбросить» убирает фильтры, но сохраняет вкладку, вид и сортировку.
  const resetHref = `/projects${buildQuery({
    tab: tabParam,
    view: view === defaultView ? undefined : view,
    sort: sortKey ?? undefined,
    dir: sortKey ? sortDir : undefined,
  })}`;

  const validStatus =
    status && (PROJECT_STATUSES as readonly string[]).includes(status) ? status : undefined;
  const kanbanStatuses = validStatus ? [validStatus] : [...PROJECT_STATUSES];

  const emptyConfig =
    tab === "completed"
      ? {
          title: "Завершённых проектов пока нет",
          description: "Закрывайте готовые проекты из карточки — они появятся здесь.",
        }
      : tab === "archive"
        ? {
            title: "Архив пуст",
            description: "Сюда попадают отменённые или отложенные проекты.",
          }
        : {
            title: "Проектов не найдено",
            description: "Измени фильтры или добавь новый проект.",
          };

  return (
    <div>
      <PageHeader
        title="Проекты"
        description={`${rows.length} в выборке`}
        actions={
          <ProjectDialog defaultOpen={newOpen} listenGlobalOpen triggerLabel="+ Проект" />
        }
      />

      <div className="mb-3 flex w-fit gap-1 rounded-md border border-border p-1">
        <Link
          href={`/projects${buildQuery({ q })}`}
          aria-current={tab === "active" ? "page" : undefined}
          className={cn(
            "rounded px-3 py-1 text-xs",
            tab === "active" ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          Активные ({counts.active})
        </Link>
        <Link
          href={`/projects${buildQuery({ tab: "completed", q })}`}
          aria-current={tab === "completed" ? "page" : undefined}
          className={cn(
            "flex items-center gap-1 rounded px-3 py-1 text-xs",
            tab === "completed" ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          <CheckCircle2 className="h-3 w-3" />
          Завершённые ({counts.completed})
        </Link>
        <Link
          href={`/projects${buildQuery({ tab: "archive", q })}`}
          aria-current={tab === "archive" ? "page" : undefined}
          className={cn(
            "flex items-center gap-1 rounded px-3 py-1 text-xs",
            tab === "archive" ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          <Archive className="h-3 w-3" />
          Архив ({counts.archive})
        </Link>
      </div>

      <AutoSubmitForm
        key={`${tabParam ?? "active"}:${view}:${q ?? ""}:${status ?? ""}:${currency ?? ""}:${onlyDebt ? "1" : "0"}`}
        className="mb-4 flex flex-wrap items-end gap-2"
      >
        {view !== defaultView ? <input type="hidden" name="view" value={view} /> : null}
        {tabParam ? <input type="hidden" name="tab" value={tabParam} /> : null}
        {sortKey ? <input type="hidden" name="sort" value={sortKey} /> : null}
        {sortKey ? <input type="hidden" name="dir" value={sortDir} /> : null}
        <ClearableSearchInput
          name="q"
          defaultValue={q ?? ""}
          placeholder="Поиск по проекту или заказчику"
          className="w-64"
        />
        <Select name="status" defaultValue={status ?? ""} className="w-40">
          <option value="">Все статусы</option>
          {PROJECT_STATUSES.map((item) => (
            <option key={item} value={item}>
              {PROJECT_STATUS_LABEL[item]}
            </option>
          ))}
        </Select>
        <Select name="currency" defaultValue={currency ?? ""} className="w-28">
          <option value="">Валюта</option>
          {CURRENCIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <label className="flex h-9 items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            name="onlyDebt"
            value="1"
            defaultChecked={onlyDebt}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
          с долгом
        </label>
        <Button type="submit" variant="secondary" size="sm">
          Фильтр
        </Button>
        <Link href={resetHref} className="text-sm text-muted hover:text-text">
          Сбросить
        </Link>
      </AutoSubmitForm>

      <div className="mb-3 flex w-fit gap-1 rounded-md border border-border p-1">
        <Link
          href={`/projects${buildQuery(currentParams, {
            view: defaultView === "kanban" ? undefined : "kanban",
          })}`}
          aria-current={view === "kanban" ? "true" : undefined}
          className={cn(
            "rounded px-3 py-1 text-xs",
            view === "kanban" ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          Канбан
        </Link>
        <Link
          href={`/projects${buildQuery(currentParams, {
            view: defaultView === "table" ? undefined : "table",
          })}`}
          aria-current={view === "table" ? "true" : undefined}
          className={cn(
            "rounded px-3 py-1 text-xs",
            view === "table" ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          Таблица
        </Link>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={emptyConfig.title}
          description={emptyConfig.description}
          action={tab === "active" ? <ProjectDialog triggerLabel="Добавить проект" /> : undefined}
        />
      ) : view === "table" ? (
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
                  {tab !== "active" && row.debtMinor > 0 ? (
                    <Badge variant="danger" className="ml-2">
                      Долг
                    </Badge>
                  ) : null}
                </Td>
                <Td className="text-muted">{row.project.clientName ?? "—"}</Td>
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
                      className="font-medium text-danger"
                    />
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </Td>
                <Td>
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
                        label: `Стоимость: ${formatMoney(row.earnedMinor, isCurrency(row.project.currency) ? row.project.currency : "RUB")}`,
                      },
                      row.debtMinor > 0
                        ? {
                            label: `Долг: ${formatMoney(row.debtMinor, isCurrency(row.project.currency) ? row.project.currency : "RUB")}`,
                          }
                        : { label: "Долга нет", muted: true },
                      row.hours > 0
                        ? { label: pluralHours(row.hours), muted: true }
                        : { label: "Часов нет", muted: true },
                    ]}
                    destructive
                    variant="ghost"
                    size="sm"
                    successText="Проект удалён"
                  />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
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
