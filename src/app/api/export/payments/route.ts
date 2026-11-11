import { NextResponse } from "next/server";
import { PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { formatAmount } from "@/lib/money";
import { getPaymentJournal } from "@/lib/queries/finance";

/**
 * Excel и Google Sheets исполняют ячейки, начинающиеся с =, +, -, @.
 * Названия проектов и заметки вводит пользователь, поэтому экранируем:
 * апостроф заставляет таблицу показать значение как текст.
 */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function escapeCsv(value: string): string {
  const safe = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month") ?? undefined;
  const currency = searchParams.get("currency") ?? undefined;

  const journal = getPaymentJournal(month, currency);

  const header = ["Дата", "Проект", "Заказчик", "Сумма", "Валюта", "Способ", "Заметка"]
    .map(escapeCsv)
    .join(",");

  const lines = journal.map(({ payment, project }) =>
    [
      payment.paidAt,
      project?.title ?? "",
      project?.clientName ?? "",
      formatAmount(payment.amountMinor).replace(/\s/g, " "),
      payment.currency,
      PAYMENT_METHOD_LABEL[payment.method] ?? payment.method,
      payment.note ?? "",
    ]
      .map(escapeCsv)
      .join(","),
  );

  const csv = "﻿" + [header, ...lines].join("\r\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="payments.csv"',
    },
  });
}
