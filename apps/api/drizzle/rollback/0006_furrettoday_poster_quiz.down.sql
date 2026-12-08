-- 0006_furrettoday_poster_quiz: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Take a dump of rotom_news_issues first. Dropping the four columns deletes
-- every saved Furret Today poster (image, caption) and quiz (title, questions,
-- results) for good; the poll, breve columns and the issue rows are untouched.
-- The uploaded image files stay on disk; the owner keeps or deletes them.
-- MySQL DDL is not transactional: if this stops half way, the dump is the way back.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0005 state.

ALTER TABLE `rotom_news_issues` DROP COLUMN `quiz`;
ALTER TABLE `rotom_news_issues` DROP COLUMN `quiz_title`;
ALTER TABLE `rotom_news_issues` DROP COLUMN `poster_caption`;
ALTER TABLE `rotom_news_issues` DROP COLUMN `poster_image_url`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'f694b23a486da21ec9827ba73dc9f1d88e11d7b22de012a5d8da01bd40f593ce';
