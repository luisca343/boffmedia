CREATE TABLE `rotom_news_issue_votes` (
	`issue` int NOT NULL,
	`user_uuid` char(36) NOT NULL,
	`option` smallint unsigned NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rniv_pk` PRIMARY KEY(`issue`,`user_uuid`)
);
--> statement-breakpoint
CREATE TABLE `rotom_news_issues` (
	`issue` int NOT NULL,
	`poll_question` varchar(160),
	`poll_options` json,
	`poll_closes_at` timestamp DEFAULT NULL,
	`poll_open` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_news_issues_issue` PRIMARY KEY(`issue`)
);
--> statement-breakpoint
ALTER TABLE `rotom_news_issue_votes` ADD CONSTRAINT `rniv_issue_fk` FOREIGN KEY (`issue`) REFERENCES `rotom_news_issues`(`issue`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_news_issue_votes` ADD CONSTRAINT `rniv_user_fk` FOREIGN KEY (`user_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rniv_issue_option_idx` ON `rotom_news_issue_votes` (`issue`,`option`);