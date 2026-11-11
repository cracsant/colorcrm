import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { runMigrations } from "../src/lib/db/migrate";
import { payments, projects, quoteItems, revisions, stages, timeEntries } from "../src/lib/db/schema";

runMigrations();

const existingProjects = db.select().from(projects).all();
if (existingProjects.length > 0) {
  console.log("База не пуста — демо-данные не добавлены.");
  process.exit(0);
}

const now = Date.now();

const projectId = randomUUID();
db.insert(projects)
  .values({
    id: projectId,
    title: "Реклама «Ветер»",
    clientName: "Студия «Кадр»",
    type: "AD",
    status: "IN_PROGRESS",
    currency: "RUB",
    entityType: "LEGAL",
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

["CONFORM", "PRIMARY", "LOOK_DEV", "REVIEW", "REVISIONS", "FINAL", "DELIVERY"].forEach(
  (kind, index) => {
    db.insert(stages)
      .values({
        id: randomUUID(),
        projectId,
        kind,
        status: index < 3 ? "DONE" : index === 3 ? "ACTIVE" : "PENDING",
        orderIndex: index,
        completedAt: index < 3 ? now : null,
      })
      .run();
  },
);

db.insert(quoteItems)
  .values({
    id: randomUUID(),
    projectId,
    title: "Фикс за проект",
    kind: "FIXED",
    qty: 1,
    unitPriceMinor: 10_000_000,
    amountMinor: 10_000_000,
    orderIndex: 0,
  })
  .run();

db.insert(quoteItems)
  .values({
    id: randomUUID(),
    projectId,
    title: "Смены на пересъёмку",
    kind: "DAY",
    qty: 2,
    unitPriceMinor: 2_500_000,
    amountMinor: 5_000_000,
    orderIndex: 1,
  })
  .run();

db.insert(payments)
  .values({
    id: randomUUID(),
    projectId,
    amountMinor: 10_000_000,
    currency: "RUB",
    paidAt: "2026-11-05",
    method: "BANK",
    note: "Аванс",
    createdAt: now,
  })
  .run();

db.insert(timeEntries)
  .values({
    id: randomUUID(),
    projectId,
    date: "2026-11-10",
    days: 1,
    note: "Пересъёмка",
    createdAt: now,
  })
  .run();

db.insert(timeEntries)
  .values({ id: randomUUID(), projectId, date: "2026-11-11", days: 1, createdAt: now })
  .run();

db.insert(revisions)
  .values({ id: randomUUID(), projectId, roundNumber: 1, isPaid: 0, createdAt: now })
  .run();

db.insert(revisions)
  .values({
    id: randomUUID(),
    projectId,
    roundNumber: 2,
    isPaid: 1,
    amountMinor: 2_500_000,
    note: "Доп. минуты",
    createdAt: now,
  })
  .run();

const youtubeId = randomUUID();
db.insert(projects)
  .values({
    id: youtubeId,
    title: "YouTube-серия",
    clientName: "Бренд X",
    type: "YOUTUBE",
    status: "DELIVERED",
    currency: "USD",
    entityType: "INDIVIDUAL",
    deadline: "2026-11-05",
    deadlineMode: "DATE",
    paymentMode: "FLOATING",
    unitsLabel: "серий",
    unitsTotal: 3,
    unitsDone: 3,
    createdAt: now,
    updatedAt: now,
  })
  .run();

db.insert(quoteItems)
  .values({
    id: randomUUID(),
    projectId: youtubeId,
    title: "Фикс за серию",
    kind: "FIXED",
    qty: 1,
    unitPriceMinor: 120_000,
    amountMinor: 120_000,
    orderIndex: 0,
  })
  .run();

console.log("Демо-данные добавлены.");
