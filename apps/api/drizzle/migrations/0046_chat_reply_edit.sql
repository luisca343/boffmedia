-- ChatApp SL2: reply with quote and edit marker. Two nullable columns on rotom_chat_messages and one index.
-- reply_to_id has NO foreign key on purpose (plan C2): a deleted original must read «Mensaje eliminado», which a SET NULL FK would erase.
-- APPLY AFTER 0045 (wigglypop_saved_searches). Additive, both columns NULL; existing rows are untouched (never replied, never edited).
-- Non-transactional: MySQL DDL commits implicitly; the three statements are independent, so a partial run is finished by re-running only the missing ones.
-- PRE-CHECK (must return 0 rows):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_chat_messages' AND COLUMN_NAME IN ('reply_to_id','edited_at');
-- Undo: drizzle/rollback/0046_chat_reply_edit.down.sql
ALTER TABLE `rotom_chat_messages` ADD `reply_to_id` int;--> statement-breakpoint
ALTER TABLE `rotom_chat_messages` ADD `edited_at` timestamp;--> statement-breakpoint
CREATE INDEX `rcm_reply_to_idx` ON `rotom_chat_messages` (`reply_to_id`);