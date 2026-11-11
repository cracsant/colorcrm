ALTER TABLE `projects` ADD `client_name` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `entity_type` text DEFAULT 'LEGAL' NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `deadline_mode` text DEFAULT 'UNKNOWN' NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `payment_mode` text DEFAULT 'UNKNOWN' NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `units_label` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `units_total` integer;--> statement-breakpoint
ALTER TABLE `projects` ADD `units_done` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE `projects` SET `client_name` = (SELECT `clients`.`name` FROM `clients` WHERE `clients`.`id` = `projects`.`client_id`) WHERE `client_name` IS NULL;--> statement-breakpoint
UPDATE `projects` SET `deadline_mode` = 'DATE' WHERE `deadline` IS NOT NULL;--> statement-breakpoint
UPDATE `projects` SET `payment_mode` = 'DATE' WHERE `payment_due_date` IS NOT NULL;
