ALTER TABLE `rotom_news` ADD `aside` varchar(280);--> statement-breakpoint
ALTER TABLE `rotom_news` ADD `event_at` timestamp DEFAULT NULL;--> statement-breakpoint
ALTER TABLE `rotom_news` ADD `event_facts` varchar(120);