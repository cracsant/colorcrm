import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";
import {
  getBillingTypeLabel,
  getDateModeLabel,
  getEntityTypeLabel,
  getProjectStatusLabel,
  getProjectTypeLabel,
  type ProjectTab,
} from "@/lib/constants";
import { csvDelimiter, escapeCsv, formatCsvAmount } from "@/lib/csv";
import { formatHours, todayISO } from "@/lib/dates";
import { taxRatePercent } from "@/lib/derived";
import { getDictionary, getLocaleFromRequest, parseLocale } from "@/lib/i18n";
import { isCurrency } from "@/lib/money";
import { listProjects } from "@/lib/queries/projects";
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

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const langParam = searchParams.get("lang");
  const locale = langParam ? parseLocale(langParam) : getLocaleFromRequest(request);
  const dict = getDictionary(locale);

  const authStatus = await getServerAuthStatus();
  if (authStatus === "misconfigured") {
    return NextResponse.json(
      { ok: false, error: dict.errors.serverMisconfigured },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (authStatus === "unauthenticated") {
    return NextResponse.json(
      { ok: false, error: dict.errors.authRequired },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const rawTab = searchParams.get("tab") ?? undefined;
  const tab: ProjectTab =
    rawTab === "completed" || rawTab === "archive" || rawTab === "active" ? rawTab : "active";
  const rawQ = searchParams.get("q");
  const q = rawQ && rawQ.trim() !== "" ? rawQ : undefined;
  const rawStatus = searchParams.get("status");
  const status = tab === "active" && rawStatus && rawStatus !== "" ? rawStatus : undefined;
  const rawCurrency = searchParams.get("currency") ?? "";
  const currency = isCurrency(rawCurrency) ? rawCurrency : undefined;
  const onlyDebt = searchParams.get("onlyDebt") === "1";

  const allowedSortKeys: readonly SortKey[] =
    tab === "active" ? ACTIVE_SORT_KEYS : ARCHIVED_SORT_KEYS;
  const rawSort = searchParams.get("sort") ?? undefined;
  const rawDir = searchParams.get("dir") ?? undefined;
  const sortKey: SortKey | null =
    isSortKey(rawSort) && allowedSortKeys.includes(rawSort) ? rawSort : null;
  const sortDir: SortDir = isSortDir(rawDir) ? rawDir : sortKey ? defaultDirFor(sortKey) : "asc";

  const rows = sortRows(listProjects({ q, status, currency, onlyDebt, tab }), sortKey, sortDir);
  const delimiter = csvDelimiter(locale);
  const h = dict.csv.projectHeaders;

  const header = [
    h.project,
    h.client,
    h.status,
    h.type,
    h.entityType,
    h.taxRate,
    h.billingType,
    h.currency,
    h.deadline,
    h.units,
    h.hours,
    h.base,
    h.extras,
    h.cost,
    h.paid,
    h.debt,
    h.tax,
    h.notes,
  ]
    .map(escapeCsv)
    .join(delimiter);

  const lines = rows.map((row) => {
    const { project } = row;
    const statusText =
      project.archivedAt != null
        ? project.archiveReason === "COMPLETED"
          ? dict.projectDetail.badgeCompleted
          : dict.projectDetail.badgeArchived
        : getProjectStatusLabel(project.status, locale);
    const deadlineText =
      project.deadlineMode === "DATE" && project.deadline
        ? project.deadline
        : project.deadlineMode === "FLOATING"
          ? getDateModeLabel("FLOATING", locale)
          : "";
    const unitsText =
      project.unitsTotal && project.unitsTotal > 0
        ? project.unitsLabel
          ? `${project.unitsDone}/${project.unitsTotal} ${project.unitsLabel}`
          : `${project.unitsDone}/${project.unitsTotal}`
        : "";
    const hoursText = row.hours > 0 ? formatHours(row.hours, locale) : "0";
    const rate = taxRatePercent(project.entityType);

    return [
      project.title,
      project.clientName ?? "",
      statusText,
      getProjectTypeLabel(project.type, locale),
      getEntityTypeLabel(project.entityType, locale),
      `${rate}%`,
      getBillingTypeLabel(project.billingType, locale),
      project.currency,
      deadlineText,
      unitsText,
      hoursText,
      formatCsvAmount(row.baseMinor, locale),
      formatCsvAmount(row.extrasMinor, locale),
      formatCsvAmount(row.earnedMinor, locale),
      formatCsvAmount(row.paidMinor, locale),
      formatCsvAmount(row.debtMinor, locale),
      formatCsvAmount(row.taxMinor, locale),
      project.notes ?? "",
    ]
      .map(escapeCsv)
      .join(delimiter);
  });

  const csv = "\uFEFF" + [header, ...lines].join("\r\n");
  const suffix = tab === "active" ? todayISO() : `${tab}-${todayISO()}`;
  const filename = `projects-${suffix}.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
