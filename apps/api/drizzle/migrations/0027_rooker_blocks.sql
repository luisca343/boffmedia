-- Rooker SL6 (safety): rotom_rooker_blocks, one row per player who mutes or blocks another (kind 'block' | 'mute'; a block replaces a mute because the primary key is the pair). Read by every Rooker read to hide the pair's trinos, and by follow/react/reply to refuse a blocked actor.
-- APPLY AFTER 0026 (rooker_profile_institution). Additive only: one new table, two FKs to rotom_users.uuid (cascade/cascade), one index. No existing table, column or index changes.
-- PRE-CHECK (must return 0 rows; the table must not exist yet):
--   SELECT TABLE_NAME FROM information_schema.TABLES
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_rooker_blocks';
-- Undo: drizzle/rollback/0027_rooker_blocks.down.sql
CREATE TABLE `rotom_rooker_blocks` (
	`blocker_uuid` char(36) NOT NULL,
	`target_uuid` char(36) NOT NULL,
	`kind` enum('block','mute') NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_rooker_blocks_blocker_uuid_target_uuid_pk` PRIMARY KEY(`blocker_uuid`,`target_uuid`)
);
--> statement-breakpoint
ALTER TABLE `rotom_rooker_blocks` ADD CONSTRAINT `rrb_blocker_fk` FOREIGN KEY (`blocker_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_rooker_blocks` ADD CONSTRAINT `rrb_target_fk` FOREIGN KEY (`target_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `rrb_target_idx` ON `rotom_rooker_blocks` (`target_uuid`);