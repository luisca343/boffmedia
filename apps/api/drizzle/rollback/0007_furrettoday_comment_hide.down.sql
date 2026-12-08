-- 0007_furrettoday_comment_hide: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Take a dump of rotom_news_comments first. Dropping hidden_at and
-- hidden_by_user_id forgets which comments staff hid and who hid them: every
-- hidden comment becomes visible to readers again. No comment row is deleted.
-- MySQL DDL is not transactional: if this stops half way, the dump is the way back.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0006 state.

ALTER TABLE `rotom_news_comments` DROP FOREIGN KEY `rnc_hidden_by_fk`;
DROP INDEX `rnc_news_hidden_idx` ON `rotom_news_comments`;
ALTER TABLE `rotom_news_comments` DROP COLUMN `hidden_by_user_id`;
ALTER TABLE `rotom_news_comments` DROP COLUMN `hidden_at`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '08f18a528a7ffc57ed2820a434c343e2a4ea2847d5e3a2a713c02515adfd0a29';
