-- Rooker final pass: an index for «Lo más sonado hoy», which reads rotom_rooker_reactions by created_at (last 24 h) and groups by post_id. No column or row changes.
-- APPLY AFTER 0035 (bidkea_tables). Additive only: one secondary index.
-- PRE-CHECK (must return 0 rows):
--   SELECT INDEX_NAME FROM information_schema.STATISTICS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_rooker_reactions' AND INDEX_NAME = 'rotom_rooker_reactions_created_idx';
-- Undo: drizzle/rollback/0036_rooker_reactions_created_idx.down.sql
CREATE INDEX `rotom_rooker_reactions_created_idx` ON `rotom_rooker_reactions` (`created_at`,`post_id`);