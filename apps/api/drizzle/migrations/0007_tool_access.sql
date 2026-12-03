CREATE TABLE `boffmedia_tool_access` (
	`tool_id` varchar(64) NOT NULL,
	`state` enum('enabled','staff','disabled') NOT NULL,
	`updated_by_user_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bta_pk` PRIMARY KEY(`tool_id`)
);
--> statement-breakpoint
ALTER TABLE `boffmedia_audit` MODIFY COLUMN `subject_type` enum('event','tournament','participant','match','report','content','user','tool') NOT NULL;--> statement-breakpoint
ALTER TABLE `boffmedia_tool_access` ADD CONSTRAINT `bta_updated_by_fk` FOREIGN KEY (`updated_by_user_id`) REFERENCES `boffmedia_users`(`id`) ON DELETE set null ON UPDATE cascade;