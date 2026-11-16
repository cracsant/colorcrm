import Link from "next/link";
import { Archive, FolderKanban, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { SortableTh } from "@/components/sortable-th";
import { Money } from "@/components/money";
import { DueDate } from "@/components/due-date";
import { StatusAge } from "@/components/status-age";
import { PROJECT_STATUS_LABEL, StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { ConfirmButton } from "@/components/confirm-button";
import { ProjectDialog } from "@/components/forms/project-dialog";
import { countArchived, listProjects } from "@/lib/queries/projects";
import { deleteProject } from "@/lib/actions/projects";
import { PROJECT_STATUSES } from "@/lib/constants";
import { CURRENCIES, formatMoney, isCurrency } from "@/lib/money";
import { pluralHours } from "@/lib/dates";
import { buildQuery } from "@/lib/url";
import { cn } from "@/lib/utils";
import { isSortDir, isSortKey, sortRows, type SortDir, type SortKey } from "@/lib/sorting";

const KANBAN_STATUSES = [...PROJECT_STATUSES];

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const status = typeof params.status === "string" ? params.status : undefined;
  const currency = typeof params.currency === "string" ? params.currency : undefined;
  const onlyDebt = params.onlyDebt === "1";
  const archived = params.archived === "1";
  // Канбан — вид по умолчанию: это обзор работы, таблица нужна реже.
  const view = params.view === "table" ? "table" : "kanban";
  const newOpen = params.new === "1";

  const rawSort = typeof params.sort === "string" ? params.sort : undefined;
  const rawDir = typeof params.dir === "string" ? params.dir : undefined;
  const sortKey: SortKey | null = isSortKey(rawSort) ? rawSort : null;
  const sortDir: SortDir = isSortDir(rawDir) ? rawDir : "asc";

  const filtered = listProjects({ q, status, currency, onlyDebt, archived });
  const rows = sortRows(filtered, sortKey, sortDir);
  const archivedCount = countArchived();

  // Фильтры переживают переключение вида и сортировки.
  const currentParams = {
    q,
    status,
    currency,
    onlyDebt: onlyDebt ? "1" : undefined,
    archived: archived ? "1" : undefined,
    sort: sortKey ?? undefined,
    dir: sortKey ? sortDir : undefined,
  };

  // База для ссылок сортировки: те же фильтры, но без sort/dir.
  const sortBaseParams = {
    q,
    status,
    currency,
    onlyDebt: onlyDebt ? "1" : undefined,
    archived: archived ? "1" : undefined,
    view: view === "table" ? "table" : undefined,
  };
  const sortBase = `/projects${buildQuery(sortBaseParams)}`;

  return (
    <div>
      <PageHeader
        title={archived ? "Архив" : "Проекты"}
        description={`${rows.length} в выборке`}
        actions={
          <ProjectDialog
            key={newOpen ? "new" : "closed"}
            defaultOpen={newOpen}
            triggerLabel="+ Проект"
          />
        }
      />

      <div className="mb-3 flex w-fit gap-1 rounded-md border border-border p-1">
        <Link
          href="/projects"
          className={cn(
            "rounded px-3 py-1 text-xs",
            !archived ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          Активные
        </Link>
        <Link
          href="/projects?archived=1"
          className={cn(
            "flex items-center gap-1 rounded px-3 py-1 text-xs",
            archived ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          <Archive className="h-3 w-3" />
          Архив{archivedCount > 0 ? ` (${archivedCount})` : ""}
        </Link>
      </div>

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
        <input type="hidden" name="view" value={view} />
        {archived ? <input type="hidden" name="archived" value="1" /> : null}
        {sortKey ? <input type="hidden" name="sort" value={sortKey} /> : null}
        {sortKey ? <input type="hidden" name="dir" value={sortDir} /> : null}
        <Input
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
        <Link
          href={archived ? "/projects?archived=1" : "/projects"}
          className="text-sm text-muted hover:text-text"
        >
          Сбросить
        </Link>
      </form>

      <div className="mb-3 flex w-fit gap-1 rounded-md border border-border p-1">
        <Link
          href={`/projects${buildQuery(currentParams, { view: undefined })}`}
          className={cn(
            "rounded px-3 py-1 text-xs",
            view === "kanban" ? "bg-surface-2 text-text" : "text-muted hover:text-text",
          )}
        >
          Канбан
        </Link>
        <Link
          href={`/projects${buildQuery(currentParams, { view: "table" })}`}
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
          title={archived ? "Архив пуст" : "Проектов не найдено"}
          description={
            archived
              ? "Сюда попадают завершённые и отменённые проекты."
              : "Измени фильтры или добавь новый проект."
          }
          action={archived ? undefined : <ProjectDialog triggerLabel="Добавить проект" />}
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
              <SortableTh
                sortKey="deadline"
                label="Дедлайн"
                activeKey={sortKey}
                activeDir={sortDir}
                baseHref={sortBase}
              />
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
                </Td>
                <Td className="text-muted">{row.project.clientName ?? "—"}</Td>
                <Td>
                  <StatusBadge status={row.project.status} />
                  <StatusAge since={row.project.statusChangedAt} className="ml-2" />
                </Td>
                <Td>
                  <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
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
        <div className="flex gap-3 overflow-x-auto pb-2">
          {KANBAN_STATUSES.map((statusKey) => {
            const items = rows.filter((row) => row.project.status === statusKey);
            return (
              <div
                key={statusKey}
                className="w-64 shrink-0 rounded-lg border border-border bg-surface"
              >
                <div className="flex items-center justify-between border-b border-border px-3 py-2">
                  <span className="text-xs font-medium text-muted">
                    {PROJECT_STATUS_LABEL[statusKey]}
                  </span>
                  <span className="text-xs text-muted">{items.length}</span>
                </div>
                <div className="space-y-2 p-2">
                  {items.map((row) => (
                    <Link
                      key={row.project.id}
                      href={`/projects/${row.project.id}`}
                      className="block rounded-md border border-border bg-bg px-3 py-2 hover:border-accent/40"
                    >
                      <p className="text-sm font-medium">{row.project.title}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {row.project.clientName ?? "Без заказчика"}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <Money
                          minor={row.earnedMinor}
                          currency={row.project.currency}
                          className="text-xs"
                        />
                        <DueDate iso={row.project.deadline} mode={row.project.deadlineMode} />
                      </div>
                    </Link>
                  ))}
                  {items.length === 0 ? (
                    <p className="px-1 py-2 text-xs text-muted">Пусто</p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
