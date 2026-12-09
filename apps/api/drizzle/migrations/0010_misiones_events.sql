CREATE TABLE `rotom_misiones_event_quests` (
	`event_id` int NOT NULL,
	`quest_id` int NOT NULL,
	CONSTRAINT `rmeq_pk` PRIMARY KEY(`event_id`,`quest_id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_misiones_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(80) NOT NULL,
	`description` text NOT NULL,
	`opens_at` timestamp NOT NULL,
	`closes_at` timestamp NOT NULL,
	`closed` boolean NOT NULL DEFAULT false,
	`created_by_uuid` char(36) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_misiones_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_misiones_event_quests` ADD CONSTRAINT `rmeq_event_fk` FOREIGN KEY (`event_id`) REFERENCES `rotom_misiones_events`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rmeq_quest_idx` ON `rotom_misiones_event_quests` (`quest_id`);--> statement-breakpoint
CREATE INDEX `rmev_open_idx` ON `rotom_misiones_events` (`closed`,`opens_at`,`closes_at`);