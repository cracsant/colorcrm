import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";
import { getEntityTypeLabel, getPaymentMethodLabel } from "@/lib/constants";
import { csvDelimiter, escapeCsv, formatCsvAmount } from "@/lib/csv";
import { parseMonthIso, parseYearParam } from "@/lib/dates";
import { taxMinor, taxRatePercent } from "@/lib/derived";
import { getDictionary, getLocaleFromRequest, parseLocale } from "@/lib/i18n";
import { isCurrency } from "@/lib/money";
import { getPaymentJournal } from "@/lib/queries/finance";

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

  const rawMonth = searchParams.get("month") ?? "";
  const rawYear = searchParams.get("year") ?? "";
  const rawCurrency = searchParams.get("currency") ?? "";

  const month = parseMonthIso(rawMonth);
  const parsedYear = parseYearParam(rawYear);
  const year = parsedYear != null ? String(parsedYear) : undefined;
  const period = month ?? year;
  const currency = isCurrency(rawCurrency) ? rawCurrency : undefined;

  const journal = getPaymentJournal(period, currency);
  const delimiter = csvDelimiter(locale);
  const h = dict.csv.headers;

  const header = [
    h.date,
    h.project,
    h.client,
    h.entityType,
    h.taxRate,
    h.amount,
    h.currency,
    h.tax,
    h.projectCurrency,
    h.fxRate,
    h.inProjectCurrency,
    h.method,
    h.note,
  ]
    .map(escapeCsv)
    .join(delimiter);

  const lines = journal.map(({ payment, project }) => {
    const entityType = project?.entityType ?? "INDIVIDUAL";
    const rate = taxRatePercent(entityType);
    const tax = taxMinor(payment.amountMinor, entityType);
    const projectCurrency = project?.currency ?? payment.currency;
    const inProjectCurrency =
      payment.currency === projectCurrency
        ? payment.amountMinor
        : payment.fxRateToProject != null
          ? Math.round(payment.amountMinor * payment.fxRateToProject)
          : null;

    const fxRateFormatted =
      payment.currency !== projectCurrency && payment.fxRateToProject != null
        ? locale === "en"
          ? String(payment.fxRateToProject)
          : String(payment.fxRateToProject).replace(".", ",")
        : "";

    return [
      payment.paidAt,
      project?.title ?? "",
      project?.clientName ?? "",
      getEntityTypeLabel(entityType, locale),
      `${rate}%`,
      formatCsvAmount(payment.amountMinor, locale),
      payment.currency,
      formatCsvAmount(tax, locale),
      projectCurrency,
      fxRateFormatted,
      inProjectCurrency != null ? formatCsvAmount(inProjectCurrency, locale) : "",
      getPaymentMethodLabel(payment.method, locale),
      payment.note ?? "",
    ]
      .map(escapeCsv)
      .join(delimiter);
  });

  const csv = "\uFEFF" + [header, ...lines].join("\r\n");
  const filename = month ? `payments-${month}.csv` : year ? `payments-${year}.csv` : "payments.csv";

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
