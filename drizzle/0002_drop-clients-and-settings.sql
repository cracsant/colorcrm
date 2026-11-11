CREATE TABLE `__new_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`client_name` text,
	`type` text NOT NULL,
	`status` text DEFAULT 'LEAD' NOT NULL,
	`currency` text DEFAULT 'RUB' NOT NULL,
	`entity_type` text DEFAULT 'LEGAL' NOT NULL,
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
INSERT INTO `__new_projects`("id", "title", "client_name", "type", "status", "currency", "entity_type", "deadline", "deadline_mode", "payment_due_date", "payment_mode", "duration_minutes", "units_label", "units_total", "units_done", "notes", "created_at", "updated_at", "archived_at") SELECT "id", "title", "client_name", "type", "status", "currency", "entity_type", "deadline", "deadline_mode", "payment_due_date", "payment_mode", "duration_minutes", "units_label", "units_total", "units_done", "notes", "created_at", "updated_at", "archived_at" FROM `projects`;--> statement-breakpoint
DROP TABLE `projects`;--> statement-breakpoint
ALTER TABLE `__new_projects` RENAME TO `projects`;--> statement-breakpoint
CREATE INDEX `projects_status_idx` ON `projects` (`status`);--> statement-breakpoint
CREATE INDEX `projects_deadline_idx` ON `projects` (`deadline`);--> statement-breakpoint
DROP TABLE `clients`;--> statement-breakpoint
DROP TABLE `settings`;
