import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";
import { ENTITY_TYPE_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { escapeCsv, formatCsvAmount } from "@/lib/csv";
import { taxMinor, taxRatePercent } from "@/lib/derived";
import { getPaymentJournal } from "@/lib/queries/finance";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authStatus = await getServerAuthStatus();
  if (authStatus === "misconfigured") {
    return NextResponse.json(
      { ok: false, error: "Сервер не настроен: не задан CRM_PASSWORD" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (authStatus === "unauthenticated") {
    return NextResponse.json(
      { ok: false, error: "Требуется авторизация" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { searchParams } = new URL(request.url);
  const rawMonth = searchParams.get("month") ?? "";
  const rawYear = searchParams.get("year") ?? "";
  const rawCurrency = searchParams.get("currency") ?? "";

  const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : undefined;
  const year = /^\d{4}$/.test(rawYear) ? rawYear : undefined;
  const period = month ?? year;
  const currency = rawCurrency || undefined;

  const journal = getPaymentJournal(period, currency);

  const header = [
    "Дата",
    "Проект",
    "Заказчик",
    "Тип заказчика",
    "Ставка налога",
    "Сумма",
    "Валюта",
    "Налог",
    "Валюта проекта",
    "Курс",
    "В валюте проекта",
    "Способ",
    "Заметка",
  ]
    .map(escapeCsv)
    .join(";");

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

    return [
      payment.paidAt,
      project?.title ?? "",
      project?.clientName ?? "",
      ENTITY_TYPE_LABEL[entityType] ?? entityType,
      `${rate}%`,
      formatCsvAmount(payment.amountMinor),
      payment.currency,
      formatCsvAmount(tax),
      projectCurrency,
      payment.currency !== projectCurrency && payment.fxRateToProject != null
        ? String(payment.fxRateToProject).replace(".", ",")
        : "",
      inProjectCurrency != null ? formatCsvAmount(inProjectCurrency) : "",
      PAYMENT_METHOD_LABEL[payment.method] ?? payment.method,
      payment.note ?? "",
    ]
      .map(escapeCsv)
      .join(";");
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
