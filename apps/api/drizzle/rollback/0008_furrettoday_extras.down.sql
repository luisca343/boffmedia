-- 0008_furrettoday_extras: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Take a dump of rotom_news first. Dropping aside, event_at and event_facts
-- deletes every «Furret apunta» aside and every event day, hour and fact line
-- staff typed: articles go back to body, deck and cover only. No article row is
-- deleted. category_legacy is untouched (its drop is a separate, later decision).
-- MySQL DDL is not transactional: if this stops half way, the dump is the way back.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0007 state.

ALTER TABLE `rotom_news` DROP COLUMN `event_facts`;
ALTER TABLE `rotom_news` DROP COLUMN `event_at`;
ALTER TABLE `rotom_news` DROP COLUMN `aside`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'e7695111f1f153871ca461838c3be49eb625d75453cf709ca8abdeb3b479a67d';
