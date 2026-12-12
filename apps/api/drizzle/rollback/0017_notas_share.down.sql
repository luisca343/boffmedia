-- 0017_notas_share: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the role column (every sharee's role is lost; holders stay holders), the public link token
-- (every public link dies), the edit turn and the revision counter. Notes, holders and content are
-- untouched. MySQL DDL is not transactional: after a partial run, comment out the statements that already applied.
-- Data check before running: the owner-vs-editor split is not recoverable once dropped.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0016 state.

ALTER TABLE `rotom_documents` DROP FOREIGN KEY `rd_turn_uuid_fk`;
ALTER TABLE `rotom_documents` DROP INDEX `rd_public_token_uq`;
ALTER TABLE `rotom_documents` DROP COLUMN `public_token`;
ALTER TABLE `rotom_documents` DROP COLUMN `turn_uuid`;
ALTER TABLE `rotom_documents` DROP COLUMN `turn_expires_at`;
ALTER TABLE `rotom_documents` DROP COLUMN `revision`;
ALTER TABLE `rotom_user_documents` DROP COLUMN `role`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '5c549775e9fd25b658ccb5364e2718e02d5f30b02dc06c6bd99ce3f4d8396c10';
