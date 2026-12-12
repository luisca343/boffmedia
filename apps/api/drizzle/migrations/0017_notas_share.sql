-- Notas Rotulador SL3 (share): roles on note holders, public link token, edit turn + revision.
-- APPLY AFTER 0016 (starbank_favorites). Only rotom_documents and rotom_user_documents change.
-- rotom_user_documents.role: owner | editor | viewer, NOT NULL DEFAULT 'editor'.
-- rotom_documents.public_token: unguessable public link, NULL = no link, UNIQUE (rd_public_token_uq).
-- rotom_documents.turn_uuid / turn_expires_at: who may type now and when the turn lapses.
-- rotom_documents.revision: bumped on every title/content save; stale saves answer 409.
-- BACKFILL (D6, owner decision for dev): a note with exactly ONE holder gives that holder 'owner'.
-- A note with SEVERAL holders is NOT touched: every holder keeps the default 'editor' and the note
-- has no owner until one is picked by hand. Dev has 0 such notes; count prod first with
-- .sdd/staging-notas/sql/q2-multi-holder-count.sql before running this there.
-- MySQL DDL is not transactional: statements run in order and a failure part-way leaves the
-- earlier ones applied. To retry after a partial run, undo what landed with
-- drizzle/rollback/0017_notas_share.down.sql (comment out what did not land) and rerun.
-- PRE-CHECK (must return 0 rows; none of the new columns may exist yet):
--   SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE()
--      AND ((TABLE_NAME = 'rotom_user_documents' AND COLUMN_NAME = 'role')
--        OR (TABLE_NAME = 'rotom_documents'
--            AND COLUMN_NAME IN ('public_token', 'turn_uuid', 'turn_expires_at', 'revision')));
ALTER TABLE `rotom_documents` ADD `public_token` varchar(64);--> statement-breakpoint
ALTER TABLE `rotom_documents` ADD `turn_uuid` char(36);--> statement-breakpoint
ALTER TABLE `rotom_documents` ADD `turn_expires_at` timestamp DEFAULT NULL;--> statement-breakpoint
ALTER TABLE `rotom_documents` ADD `revision` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `rotom_user_documents` ADD `role` enum('owner','editor','viewer') DEFAULT 'editor' NOT NULL;--> statement-breakpoint
ALTER TABLE `rotom_documents` ADD CONSTRAINT `rd_public_token_uq` UNIQUE(`public_token`);--> statement-breakpoint
ALTER TABLE `rotom_documents` ADD CONSTRAINT `rd_turn_uuid_fk` FOREIGN KEY (`turn_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE set null ON UPDATE cascade;
--> statement-breakpoint
UPDATE `rotom_user_documents` `ud` INNER JOIN (SELECT `document_id` FROM `rotom_user_documents` GROUP BY `document_id` HAVING COUNT(*) = 1) `single_holder` ON `single_holder`.`document_id` = `ud`.`document_id` SET `ud`.`role` = 'owner';
