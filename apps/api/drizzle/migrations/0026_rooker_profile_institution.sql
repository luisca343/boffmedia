-- Rooker SL4 (official accounts): rotom_rooker_profiles.institution, the closed set that marks a profile as the house account of an institution ('gobierno' | 'liga'). NULL = an ordinary player.
-- APPLY AFTER 0025 (rooker_post_deleted_at). Additive only: one nullable enum column, no existing row or index changes. The two institution profiles are NOT created here; they come from the seed (seed/rooker.ts, 06-rooker.sql), which the owner runs separately.
-- PRE-CHECK (must return 0 rows; the column must not exist yet):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_rooker_profiles' AND COLUMN_NAME = 'institution';
-- Undo: drizzle/rollback/0026_rooker_profile_institution.down.sql
ALTER TABLE `rotom_rooker_profiles` ADD `institution` enum('gobierno','liga');
