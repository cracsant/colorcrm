import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const clients = sqliteTable(
  "clients",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    contactName: text("contact_name"),
    email: text("email"),
    phone: text("phone"),
    telegram: text("telegram"),
    legalName: text("legal_name"),
    inn: text("inn"),
    defaultCurrency: text("default_currency").notNull().default("RUB"),
    note: text("note"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("clients_name_idx").on(table.name)],
);

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    type: text("type").notNull(),
    status: text("status").notNull().default("LEAD"),
    currency: text("currency").notNull().default("RUB"),
    deadline: text("deadline"),
    paymentDueDate: text("payment_due_date"),
    durationMinutes: integer("duration_minutes"),
    notes: text("notes"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
    archivedAt: integer("archived_at"),
  },
  (table) => [
    index("projects_client_idx").on(table.clientId),
    index("projects_status_idx").on(table.status),
    index("projects_deadline_idx").on(table.deadline),
  ],
);

export const stages = sqliteTable(
  "stages",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    status: text("status").notNull().default("PENDING"),
    orderIndex: integer("order_index").notNull().default(0),
    dueDate: text("due_date"),
    completedAt: integer("completed_at"),
    note: text("note"),
  },
  (table) => [index("stages_project_idx").on(table.projectId)],
);

export const quoteItems = sqliteTable(
  "quote_items",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    kind: text("kind").notNull(),
    qty: real("qty").notNull().default(1),
    unitPriceMinor: integer("unit_price_minor").notNull().default(0),
    amountMinor: integer("amount_minor").notNull().default(0),
    orderIndex: integer("order_index").notNull().default(0),
    note: text("note"),
  },
  (table) => [index("quote_items_project_idx").on(table.projectId)],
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
    method: text("method").notNull().default("BANK"),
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
    days: real("days").notNull().default(1),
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
    amountMinor: integer("amount_minor"),
    note: text("note"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("revisions_project_idx").on(table.projectId)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Client = typeof clients.$inferSelect;
export type NewClient = typeof clients.$inferInsert;
export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
export type Stage = typeof stages.$inferSelect;
export type NewStage = typeof stages.$inferInsert;
export type QuoteItem = typeof quoteItems.$inferSelect;
export type NewQuoteItem = typeof quoteItems.$inferInsert;
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type TimeEntry = typeof timeEntries.$inferSelect;
export type NewTimeEntry = typeof timeEntries.$inferInsert;
export type Revision = typeof revisions.$inferSelect;
export type NewRevision = typeof revisions.$inferInsert;
