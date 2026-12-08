-- 0003_furrettoday_poll: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Take a dump of rotom_news_issues and rotom_news_issue_votes first. Dropping
-- them deletes every poll and every vote for good; nothing else references them.
-- MySQL DDL is not transactional: if this stops half way, the dump is the way back.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0002 state.

DROP TABLE `rotom_news_issue_votes`;
DROP TABLE `rotom_news_issues`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '2a72f179d397d17babcc0da9418d7b6c0e376f959bfde617a4951708795e1f92';
