import { randomUUID } from "node:crypto";
import { format, addDays } from "date-fns";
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
const today = new Date();
const isoOffset = (days: number) => format(addDays(today, days), "yyyy-MM-dd");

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
    deadline: isoOffset(3),
    deadlineMode: "DATE",
    paymentDueDate: isoOffset(9),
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
    date: isoOffset(-3),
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
    paidAt: isoOffset(-6),
    method: "TRANSFER",
    note: "Аванс",
    createdAt: now,
  })
  .run();

for (const [date, hours, note] of [
  [isoOffset(-1), 8, "Основной грейд"],
  [isoOffset(0), 4, "Доделки"],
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
    deadline: isoOffset(9),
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
  [isoOffset(-5), 12],
  [isoOffset(-2), 6],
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
    paidAt: isoOffset(-4),
    method: "CASH",
    note: "Частично наличными",
    createdAt: now,
  })
  .run();

// 3. Завершённый с непогашенным долгом: остаётся в дебиторке.
const completedId = randomUUID();
db.insert(projects)
  .values({
    id: completedId,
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
    archiveReason: "COMPLETED",
  })
  .run();

db.insert(payments)
  .values({
    id: randomUUID(),
    projectId: completedId,
    amountMinor: 6_000_000,
    currency: "USD",
    paidAt: isoOffset(-20),
    method: "CRYPTO",
    createdAt: now,
  })
  .run();

console.log("Демо-данные добавлены.");
