CREATE TABLE `project_extras` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`date` text NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `project_extras_project_idx` ON `project_extras` (`project_id`);--> statement-breakpoint
ALTER TABLE `projects` ADD `status_changed_at` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `billing_type` text DEFAULT 'FIXED' NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `fixed_amount_minor` integer;--> statement-breakpoint
ALTER TABLE `projects` ADD `hourly_rate_minor` integer;--> statement-breakpoint
ALTER TABLE `time_entries` ADD `hours` real;--> statement-breakpoint
UPDATE `projects` SET `status_changed_at` = `updated_at` WHERE `status_changed_at` = 0;--> statement-breakpoint
UPDATE `projects` SET `fixed_amount_minor` = COALESCE((SELECT SUM(`amount_minor`) FROM `quote_items` WHERE `quote_items`.`project_id` = `projects`.`id`), 0) WHERE `fixed_amount_minor` IS NULL;--> statement-breakpoint
UPDATE `time_entries` SET `hours` = `days` * 8 WHERE `hours` IS NULL;--> statement-breakpoint
UPDATE `payments` SET `method` = 'TRANSFER' WHERE `method` IN ('BANK', 'CARD', 'OTHER');--> statement-breakpoint
UPDATE `projects` SET `archived_at` = `updated_at` WHERE `archived_at` IS NULL AND `status` IN ('PAID', 'CLOSED', 'CANCELLED');--> statement-breakpoint
UPDATE `projects` SET `status` = CASE `status`
	WHEN 'LEAD' THEN 'DISCUSSION'
	WHEN 'QUOTED' THEN 'DISCUSSION'
	WHEN 'APPROVED' THEN 'IN_PROGRESS'
	WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'
	WHEN 'ON_HOLD' THEN 'IN_PROGRESS'
	WHEN 'REVIEW' THEN 'REVIEW'
	WHEN 'REVISIONS' THEN 'REVISIONS'
	WHEN 'DELIVERED' THEN 'DELIVERY'
	WHEN 'PAID' THEN 'DELIVERY'
	WHEN 'CLOSED' THEN 'DELIVERY'
	WHEN 'CANCELLED' THEN 'DISCUSSION'
	ELSE 'DISCUSSION' END;
