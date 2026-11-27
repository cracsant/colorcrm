ALTER TABLE `projects` ADD `archive_reason` text;
--> statement-breakpoint
UPDATE `projects` SET `archive_reason` = 'COMPLETED' WHERE `archived_at` IS NOT NULL AND `status` = 'DELIVERY';
