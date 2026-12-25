import Link from "next/link";
import { format } from "date-fns";
import { enUS, ru } from "date-fns/locale";
import { Trash2 } from "lucide-react";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { ConfirmButton, type ConfirmDetail } from "@/components/confirm-button";
import { DueDate } from "@/components/due-date";
import { Money } from "@/components/money";
import { SortableTh } from "@/components/sortable-th";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, Td, Th, Thead, Tr } from "@/components/ui/table";
import { deleteProject } from "@/lib/actions/projects";
import type { ProjectTab } from "@/lib/constants";
import { pluralHours } from "@/lib/dates";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import { isCurrency } from "@/lib/money";
import type { ProjectSummary } from "@/lib/queries/projects";
import { getSortLabel, type SortDir, type SortKey } from "@/lib/sorting";
import { buildQuery } from "@/lib/url";

function formatArchivedDate(timestampMs: number | null, locale: Locale): string {
  if (!timestampMs) return "—";
  return format(new Date(timestampMs), locale === "en" ? "MMM d, yyyy" : "d MMM yyyy", {
    locale: locale === "en" ? enUS : ru,
  });
}

function buildDeleteDetails(
  row: ProjectSummary,
  locale: Locale,
  dict: Dictionary,
): ConfirmDetail[] {
  const t = dict.projects;
  const currencyCode = isCurrency(row.project.currency) ? row.project.currency : "RUB";
  return [
    {
      key: "earned",
      label: (
        <>
          {t.labelCost} <Money minor={row.earnedMinor} currency={currencyCode} />
        </>
      ),
    },
    row.debtMinor > 0
      ? {
          key: "debt",
          label: (
            <>
              {t.labelDebt} <Money minor={row.debtMinor} currency={currencyCode} />
            </>
          ),
        }
      : { key: "debt", label: t.noDebt, muted: true },
    row.hours > 0
      ? { key: "hours", label: pluralHours(row.hours, locale), muted: true }
      : { key: "hours", label: t.noTimeEntries, muted: true },
  ];
}

export function ProjectsTableView({
  rows,
  tab,
  tabParam,
  view,
  defaultView,
  q,
  status,
  currency,
  onlyDebt,
  allowedSortKeys,
  sortKey,
  sortDir,
  sortBase,
  locale,
  dict,
}: {
  rows: ProjectSummary[];
  tab: ProjectTab;
  tabParam: ProjectTab | undefined;
  view: "table" | "kanban";
  defaultView: "table" | "kanban";
  q: string | undefined;
  status: string | undefined;
  currency: string | undefined;
  onlyDebt: boolean;
  allowedSortKeys: readonly SortKey[];
  sortKey: SortKey | null;
  sortDir: SortDir;
  sortBase: string;
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.projects;

  return (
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

      {/* Мобильный список карточек */}
      <div className="space-y-2.5 md:hidden">
        {rows.map((row) => (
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
                  details={buildDeleteDetails(row, locale, dict)}
                  destructive
                  variant="ghost"
                  size="sm"
                  successText={dict.projectDetail.deletedToast}
                />
              </div>
            </div>
          </div>
        ))}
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
                      details={buildDeleteDetails(row, locale, dict)}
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
  );
}
