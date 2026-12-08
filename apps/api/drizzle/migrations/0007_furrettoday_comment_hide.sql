ALTER TABLE `rotom_news_comments` ADD `hidden_at` timestamp DEFAULT NULL;--> statement-breakpoint
ALTER TABLE `rotom_news_comments` ADD `hidden_by_user_id` int;--> statement-breakpoint
ALTER TABLE `rotom_news_comments` ADD CONSTRAINT `rnc_hidden_by_fk` FOREIGN KEY (`hidden_by_user_id`) REFERENCES `boffmedia_users`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rnc_news_hidden_idx` ON `rotom_news_comments` (`news_id`,`hidden_at`);