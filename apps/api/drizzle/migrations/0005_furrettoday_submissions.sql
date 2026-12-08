CREATE TABLE `rotom_news_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`issue` int NOT NULL,
	`kind` enum('foto','carta') NOT NULL,
	`user_uuid` char(36) NOT NULL,
	`image_url` varchar(255),
	`text` varchar(300),
	`reply` varchar(160),
	`status` enum('pending','finalist','winner','published','dropped') NOT NULL DEFAULT 'pending',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_news_submissions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_news_submissions` ADD CONSTRAINT `rns_user_fk` FOREIGN KEY (`user_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rns_issue_kind_status_idx` ON `rotom_news_submissions` (`issue`,`kind`,`status`);--> statement-breakpoint
CREATE INDEX `rns_user_issue_kind_idx` ON `rotom_news_submissions` (`user_uuid`,`issue`,`kind`);