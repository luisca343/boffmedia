-- 0026_rooker_profile_institution: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_rooker_profiles.institution. LOSSY in one way: the Gobierno and Liga Boff house
-- profiles (seed/rooker.ts, 06-rooker.sql) stay behind as PLAIN player-looking profiles (no
-- verified seal, no institution avatar), and their trinos stay authored by those uuids. Staff
-- can no longer publish "as" an institution. Data check before running:
--   SELECT uuid, handle FROM `rotom_rooker_profiles` WHERE `institution` IS NOT NULL;
-- To remove the house accounts entirely, delete those rotom_users rows BEFORE running this file
-- (profiles and their trinos cascade).
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0025 state.

ALTER TABLE `rotom_rooker_profiles` DROP COLUMN `institution`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'e719d40a11b0823747e35cdf8cf3f42209b116156f65a039d83625081a9b4778';
