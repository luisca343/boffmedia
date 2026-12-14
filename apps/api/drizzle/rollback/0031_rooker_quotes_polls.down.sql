-- 0031_rooker_quotes_polls: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- LOSSY: drops every poll and every vote, and forgets which trino each quote pointed at (quoting
-- trinos stay, as plain text). Data check before running:
--   SELECT (SELECT COUNT(*) FROM `rotom_rooker_polls`) AS polls,
--          (SELECT COUNT(*) FROM `rotom_rooker_poll_votes`) AS votes,
--          (SELECT COUNT(*) FROM `rotom_rooker_posts` WHERE quote_id IS NOT NULL) AS quotes;
--
-- Run this only after the API build that reads these tables is rolled back (every trino read
-- selects quote_id and looks up polls), or those reads fail. After this, `git revert` the slice
-- (journal + snapshot go with it) and the schema is back to the 0030 state.

DROP TABLE `rotom_rooker_poll_votes`;
DROP TABLE `rotom_rooker_polls`;
ALTER TABLE `rotom_rooker_posts` DROP FOREIGN KEY `rrp_quote_fk`;
ALTER TABLE `rotom_rooker_posts` DROP COLUMN `quote_id`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '3686ee2e0c84023b3f08b44105a880daa6ea67d5917928700275efe542927606';
