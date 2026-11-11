import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    clientName: text("client_name"),
    type: text("type").notNull(),
    status: text("status").notNull().default("DISCUSSION"),
    statusChangedAt: integer("status_changed_at").notNull().default(0),
    currency: text("currency").notNull().default("RUB"),
    entityType: text("entity_type").notNull().default("LEGAL"),
    billingType: text("billing_type").notNull().default("FIXED"),
    fixedAmountMinor: integer("fixed_amount_minor"),
    hourlyRateMinor: integer("hourly_rate_minor"),
    deadline: text("deadline"),
    deadlineMode: text("deadline_mode").notNull().default("UNKNOWN"),
    paymentDueDate: text("payment_due_date"),
    paymentMode: text("payment_mode").notNull().default("UNKNOWN"),
    durationMinutes: integer("duration_minutes"),
    unitsLabel: text("units_label"),
    unitsTotal: integer("units_total"),
    unitsDone: integer("units_done").notNull().default(0),
    notes: text("notes"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    archivedAt: integer("archived_at"),
  },
  (table) => [
    index("projects_status_idx").on(table.status),
    index("projects_deadline_idx").on(table.deadline),
  ],
);

/** Доплаты: доп. задачи, доп. минуты и прочие разовые начисления. */
export const projectExtras = sqliteTable(
  "project_extras",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    date: text("date").notNull(),
    note: text("note"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("project_extras_project_idx").on(table.projectId)],
);

export const payments = sqliteTable(
  "payments",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency").notNull(),
    fxRateToProject: real("fx_rate_to_project"),
    paidAt: text("paid_at").notNull(),
    method: text("method").notNull().default("TRANSFER"),
    note: text("note"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("payments_project_idx").on(table.projectId),
    index("payments_paid_at_idx").on(table.paidAt),
  ],
);

export const timeEntries = sqliteTable(
  "time_entries",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    hours: real("hours").notNull().default(1),
    note: text("note"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("time_entries_project_idx").on(table.projectId),
    index("time_entries_date_idx").on(table.date),
  ],
);

export const revisions = sqliteTable(
  "revisions",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    roundNumber: integer("round_number").notNull(),
    isPaid: integer("is_paid").notNull().default(0),
    note: text("note"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("revisions_project_idx").on(table.projectId)],
);

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
export type ProjectExtra = typeof projectExtras.$inferSelect;
export type NewProjectExtra = typeof projectExtras.$inferInsert;
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type TimeEntry = typeof timeEntries.$inferSelect;
export type NewTimeEntry = typeof timeEntries.$inferInsert;
export type Revision = typeof revisions.$inferSelect;
export type NewRevision = typeof revisions.$inferInsert;
