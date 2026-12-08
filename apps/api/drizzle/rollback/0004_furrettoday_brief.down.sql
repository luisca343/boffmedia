-- 0004_furrettoday_brief: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Take a dump of rotom_news_issues first. Dropping the two columns deletes
-- every saved Furret Today breve (brief_title, brief_when) for good; the poll
-- columns and the issue rows are untouched.
-- MySQL DDL is not transactional: if this stops half way, the dump is the way back.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0003 state.

ALTER TABLE `rotom_news_issues` DROP COLUMN `brief_when`;
ALTER TABLE `rotom_news_issues` DROP COLUMN `brief_title`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '9921e88f48f5329f15386261e7b5b7ec626d5b5de8d9a9152a442ac2dbb893b4';
