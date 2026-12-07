CREATE TABLE `boffmedia_user_twitch_links` (
	`user_id` int NOT NULL,
	`login` varchar(25) NOT NULL,
	`wall_consent` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `butl_pk` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_media_follows` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` char(36) NOT NULL,
	`provider` enum('youtube','twitch') NOT NULL,
	`channel_id` varchar(32) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_media_follows_id` PRIMARY KEY(`id`),
	CONSTRAINT `rmf_owner_channel_uq` UNIQUE(`uuid`,`provider`,`channel_id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_media_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` char(36) NOT NULL,
	`provider` enum('youtube','twitch') NOT NULL,
	`item_kind` enum('video','stream','clip') NOT NULL,
	`item_id` varchar(128) NOT NULL,
	`position_sec` int,
	`duration_sec` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_media_history_id` PRIMARY KEY(`id`),
	CONSTRAINT `rmh_owner_item_uq` UNIQUE(`uuid`,`provider`,`item_kind`,`item_id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_media_saved_videos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` char(36) NOT NULL,
	`kind` enum('later','liked') NOT NULL,
	`video_id` char(11) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_media_saved_videos_id` PRIMARY KEY(`id`),
	CONSTRAINT `rmsv_owner_kind_video_uq` UNIQUE(`uuid`,`kind`,`video_id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_media_settings` (
	`uuid` char(36) NOT NULL,
	`history_paused` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_media_settings_uuid` PRIMARY KEY(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `rotom_media_sources` (
	`id` int AUTO_INCREMENT NOT NULL,
	`provider` enum('youtube','twitch') NOT NULL,
	`source_type` enum('channel','playlist') NOT NULL,
	`external_id` varchar(64) NOT NULL,
	`kind` enum('replays','guides','creator') NOT NULL,
	`feed_playlist_id` varchar(64),
	`created_by` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_media_sources_id` PRIMARY KEY(`id`),
	CONSTRAINT `rotom_media_sources_external_uq` UNIQUE(`provider`,`source_type`,`external_id`)
);
--> statement-breakpoint
ALTER TABLE `boffmedia_user_twitch_links` ADD CONSTRAINT `butl_user_fk` FOREIGN KEY (`user_id`) REFERENCES `boffmedia_users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rotom_media_follows` ADD CONSTRAINT `rmf_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_media_history` ADD CONSTRAINT `rmh_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_media_saved_videos` ADD CONSTRAINT `rmsv_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_media_settings` ADD CONSTRAINT `rmset_uuid_fk` FOREIGN KEY (`uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_media_sources` ADD CONSTRAINT `rmsrc_created_by_fk` FOREIGN KEY (`created_by`) REFERENCES `boffmedia_users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `butl_wall_consent_idx` ON `boffmedia_user_twitch_links` (`wall_consent`);--> statement-breakpoint
CREATE INDEX `rmh_owner_updated_idx` ON `rotom_media_history` (`uuid`,`updated_at`);--> statement-breakpoint
CREATE INDEX `rmh_item_updated_idx` ON `rotom_media_history` (`provider`,`item_kind`,`updated_at`);--> statement-breakpoint
CREATE INDEX `rmsv_owner_kind_created_idx` ON `rotom_media_saved_videos` (`uuid`,`kind`,`created_at`);