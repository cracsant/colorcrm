import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { runMigrations } from "../src/lib/db/migrate";
import { payments, projectExtras, projects, revisions, timeEntries } from "../src/lib/db/schema";

// Демо-данные пишутся только в явно указанную папку, чтобы случайно
// не засеять рабочую базу в Documents\ColorCRM.
if (!process.env.CRM_DATA_DIR && !process.env.CRM_DB_PATH) {
  console.error(
    "Укажите CRM_DATA_DIR (или CRM_DB_PATH) — скрипт не должен трогать рабочую базу.\n" +
      "Пример: CRM_DATA_DIR=.tmp-data npx tsx scripts/seed.ts",
  );
  process.exit(1);
}

runMigrations();

const existingProjects = db.select().from(projects).all();
if (existingProjects.length > 0) {
  console.log("База не пуста — демо-данные не добавлены.");
  process.exit(0);
}

const now = Date.now();

// 1. Фикс, юрлицо 6%, в работе, с доплатой.
const fixedId = randomUUID();
db.insert(projects)
  .values({
    id: fixedId,
    title: "Реклама «Ветер»",
    clientName: "Студия «Кадр»",
    type: "AD",
    status: "IN_PROGRESS",
    statusChangedAt: now,
    currency: "RUB",
    entityType: "LEGAL",
    billingType: "FIXED",
    fixedAmountMinor: 15_000_000,
    deadline: "2026-11-14",
    deadlineMode: "DATE",
    paymentDueDate: "2026-11-20",
    paymentMode: "DATE",
    durationMinutes: 90,
    unitsLabel: "сниппетов",
    unitsTotal: 6,
    unitsDone: 3,
    createdAt: now,
    updatedAt: now,
  })
  .run();

db.insert(projectExtras)
  .values({
    id: randomUUID(),
    projectId: fixedId,
    title: "Доп. минуты",
    amountMinor: 2_500_000,
    date: "2026-11-08",
    note: "Хронометраж вырос на 5 минут",
    createdAt: now,
  })
  .run();

db.insert(payments)
  .values({
    id: randomUUID(),
    projectId: fixedId,
    amountMinor: 10_000_000,
    currency: "RUB",
    paidAt: "2026-11-05",
    method: "TRANSFER",
    note: "Аванс",
    createdAt: now,
  })
  .run();

for (const [date, hours, note] of [
  ["2026-11-10", 8, "Основной грейд"],
  ["2026-11-11", 4, "Доделки"],
] as const) {
  db.insert(timeEntries)
    .values({ id: randomUUID(), projectId: fixedId, date, hours, note, createdAt: now })
    .run();
}

db.insert(revisions)
  .values({ id: randomUUID(), projectId: fixedId, roundNumber: 1, isPaid: 0, createdAt: now })
  .run();
db.insert(revisions)
  .values({
    id: randomUUID(),
    projectId: fixedId,
    roundNumber: 2,
    isPaid: 1,
    note: "Платные — оформлены доплатой",
    createdAt: now,
  })
  .run();

// 2. Почасовая, физлицо 4%, на проверке, оплата плавающая.
const hourlyId = randomUUID();
db.insert(projects)
  .values({
    id: hourlyId,
    title: "YouTube-серия",
    clientName: "Бренд X",
    type: "YOUTUBE",
    status: "REVIEW",
    statusChangedAt: now,
    currency: "RUB",
    entityType: "INDIVIDUAL",
    billingType: "HOURLY",
    hourlyRateMinor: 300_000,
    deadline: "2026-11-20",
    deadlineMode: "DATE",
    paymentMode: "FLOATING",
    unitsLabel: "серий",
    unitsTotal: 3,
    unitsDone: 3,
    createdAt: now,
    updatedAt: now,
  })
  .run();

for (const [date, hours] of [
  ["2026-11-06", 12],
  ["2026-11-09", 6],
] as const) {
  db.insert(timeEntries)
    .values({ id: randomUUID(), projectId: hourlyId, date, hours, createdAt: now })
    .run();
}

db.insert(payments)
  .values({
    id: randomUUID(),
    projectId: hourlyId,
    amountMinor: 3_000_000,
    currency: "RUB",
    paidAt: "2026-11-07",
    method: "CASH",
    note: "Частично наличными",
    createdAt: now,
  })
  .run();

// 3. Архив с непогашенным долгом: должен остаться в дебиторке.
const archivedId = randomUUID();
db.insert(projects)
  .values({
    id: archivedId,
    title: "Старый клип",
    clientName: "Режиссёр А.",
    type: "MUSIC_VIDEO",
    status: "DELIVERY",
    statusChangedAt: now,
    currency: "USD",
    entityType: "LEGAL",
    billingType: "FIXED",
    fixedAmountMinor: 12_000_000,
    deadlineMode: "UNKNOWN",
    paymentMode: "UNKNOWN",
    createdAt: now,
    updatedAt: now,
    archivedAt: now,
  })
  .run();

db.insert(payments)
  .values({
    id: randomUUID(),
    projectId: archivedId,
    amountMinor: 6_000_000,
    currency: "USD",
    paidAt: "2026-10-20",
    method: "CRYPTO",
    createdAt: now,
  })
  .run();

console.log("Демо-данные добавлены.");
