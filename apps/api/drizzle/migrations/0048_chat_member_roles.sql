-- ChatApp SL4: group admins. One column, rotom_chat_members.role enum('member','admin') NOT NULL DEFAULT 'member', plus a data backfill for existing groups.
-- Used by: rename group, add / remove member and Hacer admin in the context panel (SL4). Existing groups have no recorded creator, so the backfill (owner decision O6 / D-S4) is:
--   1) in type-3 chats, the member who sent the chat's EARLIEST message and is still a member becomes admin;
--   2) any type-3 chat still without an admin: EVERY member becomes admin (no group is left without an admin).
-- Chats of type 0, 1 and 2 (public, saved messages, DMs) keep role 'member' (the role only matters in groups).
-- APPLY AFTER 0047 (chat_blocks).
-- Non-transactional: MySQL DDL commits implicitly. A partial run is finished by running only the missing statements:
-- if the column exists skip the ALTER; both UPDATEs are idempotent (re-running them changes nothing once applied).
-- The second UPDATE reads rotom_chat_members while updating it; the derived table is wrapped in one more SELECT so MySQL 8 materialises it
-- instead of merging it into the UPDATE (a merged derived table fails with error 1093 "can't specify target table for update in FROM clause").
-- PRE-CHECK 1 (must return 0 rows):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_chat_members' AND COLUMN_NAME = 'role';
-- PRE-CHECK 2 (read-only counts to read BEFORE running; the owner decides the backfill from these):
--   -- type-3 chats in total
--   SELECT COUNT(*) AS group_chats FROM `rotom_chats` WHERE `type` = 3;
--   -- type-3 chats whose first sender is no longer a member (these fall to rule 2, everyone becomes admin; includes groups with no messages)
--   SELECT COUNT(*) AS groups_first_sender_gone FROM `rotom_chats` `c`
--    WHERE `c`.`type` = 3 AND NOT EXISTS (
--      SELECT 1 FROM `rotom_chat_messages` `fm`
--       INNER JOIN `rotom_chat_members` `m` ON `m`.`chat_id` = `fm`.`chat_id` AND `m`.`uuid` = `fm`.`sender_uuid`
--       WHERE `fm`.`id` = (SELECT MIN(`x`.`id`) FROM `rotom_chat_messages` `x` WHERE `x`.`chat_id` = `c`.`id`));
-- Undo: drizzle/rollback/0048_chat_member_roles.down.sql
ALTER TABLE `rotom_chat_members` ADD `role` enum('member','admin') DEFAULT 'member' NOT NULL;--> statement-breakpoint
UPDATE `rotom_chat_members` `m`
	INNER JOIN `rotom_chats` `c` ON `c`.`id` = `m`.`chat_id` AND `c`.`type` = 3
	INNER JOIN (SELECT `chat_id`, MIN(`id`) AS `first_id` FROM `rotom_chat_messages` GROUP BY `chat_id`) `f` ON `f`.`chat_id` = `m`.`chat_id`
	INNER JOIN `rotom_chat_messages` `fm` ON `fm`.`id` = `f`.`first_id` AND `fm`.`sender_uuid` = `m`.`uuid`
	SET `m`.`role` = 'admin';--> statement-breakpoint
UPDATE `rotom_chat_members` `m`
	INNER JOIN `rotom_chats` `c` ON `c`.`id` = `m`.`chat_id` AND `c`.`type` = 3
	LEFT JOIN (SELECT `chat_id` FROM (SELECT DISTINCT `chat_id` FROM `rotom_chat_members` WHERE `role` = 'admin') AS `x`) `a` ON `a`.`chat_id` = `m`.`chat_id`
	SET `m`.`role` = 'admin' WHERE `a`.`chat_id` IS NULL;
