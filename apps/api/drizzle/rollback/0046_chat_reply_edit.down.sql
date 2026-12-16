-- 0046_chat_reply_edit: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the reply pointer, the edit timestamp and the index. Replies lose their quote and edited
-- messages lose the «editado» marker; the message texts themselves stay as they are (an edited
-- message keeps its edited text).
--
-- PRE-CHECK (informational): SELECT COUNT(*) FROM `rotom_chat_messages` WHERE reply_to_id IS NOT NULL OR edited_at IS NOT NULL;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0045 state.

DROP INDEX `rcm_reply_to_idx` ON `rotom_chat_messages`;
ALTER TABLE `rotom_chat_messages` DROP COLUMN `edited_at`;
ALTER TABLE `rotom_chat_messages` DROP COLUMN `reply_to_id`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '6fcb88fc7dbafa9100c543f6a3ed413a54bdb5fa34f8c94bd6dfb199c88ec227';
