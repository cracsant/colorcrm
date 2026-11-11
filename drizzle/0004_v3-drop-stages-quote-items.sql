DROP TABLE `quote_items`;--> statement-breakpoint
DROP TABLE `stages`;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`fx_rate_to_project` real,
	`paid_at` text NOT NULL,
	`method` text DEFAULT 'TRANSFER' NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_payments`("id", "project_id", "amount_minor", "currency", "fx_rate_to_project", "paid_at", "method", "note", "created_at") SELECT "id", "project_id", "amount_minor", "currency", "fx_rate_to_project", "paid_at", "method", "note", "created_at" FROM `payments`;--> statement-breakpoint
DROP TABLE `payments`;--> statement-breakpoint
ALTER TABLE `__new_payments` RENAME TO `payments`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `payments_project_idx` ON `payments` (`project_id`);--> statement-breakpoint
CREATE INDEX `payments_paid_at_idx` ON `payments` (`paid_at`);--> statement-breakpoint
CREATE TABLE `__new_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`client_name` text,
	`type` text NOT NULL,
	`status` text DEFAULT 'DISCUSSION' NOT NULL,
	`status_changed_at` integer DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'RUB' NOT NULL,
	`entity_type` text DEFAULT 'LEGAL' NOT NULL,
	`billing_type` text DEFAULT 'FIXED' NOT NULL,
	`fixed_amount_minor` integer,
	`hourly_rate_minor` integer,
	`deadline` text,
	`deadline_mode` text DEFAULT 'UNKNOWN' NOT NULL,
	`payment_due_date` text,
	`payment_mode` text DEFAULT 'UNKNOWN' NOT NULL,
	`duration_minutes` integer,
	`units_label` text,
	`units_total` integer,
	`units_done` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`archived_at` integer
);
--> statement-breakpoint
INSERT INTO `__new_projects`("id", "title", "client_name", "type", "status", "status_changed_at", "currency", "entity_type", "billing_type", "fixed_amount_minor", "hourly_rate_minor", "deadline", "deadline_mode", "payment_due_date", "payment_mode", "duration_minutes", "units_label", "units_total", "units_done", "notes", "created_at", "updated_at", "archived_at") SELECT "id", "title", "client_name", "type", "status", "status_changed_at", "currency", "entity_type", "billing_type", "fixed_amount_minor", "hourly_rate_minor", "deadline", "deadline_mode", "payment_due_date", "payment_mode", "duration_minutes", "units_label", "units_total", "units_done", "notes", "created_at", "updated_at", "archived_at" FROM `projects`;--> statement-breakpoint
DROP TABLE `projects`;--> statement-breakpoint
ALTER TABLE `__new_projects` RENAME TO `projects`;--> statement-breakpoint
CREATE INDEX `projects_status_idx` ON `projects` (`status`);--> statement-breakpoint
CREATE INDEX `projects_deadline_idx` ON `projects` (`deadline`);--> statement-breakpoint
CREATE TABLE `__new_time_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`date` text NOT NULL,
	`hours` real DEFAULT 1 NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_time_entries`("id", "project_id", "date", "hours", "note", "created_at") SELECT "id", "project_id", "date", "hours", "note", "created_at" FROM `time_entries`;--> statement-breakpoint
DROP TABLE `time_entries`;--> statement-breakpoint
ALTER TABLE `__new_time_entries` RENAME TO `time_entries`;--> statement-breakpoint
CREATE INDEX `time_entries_project_idx` ON `time_entries` (`project_id`);--> statement-breakpoint
CREATE INDEX `time_entries_date_idx` ON `time_entries` (`date`);--> statement-breakpoint
ALTER TABLE `revisions` DROP COLUMN `amount_minor`;