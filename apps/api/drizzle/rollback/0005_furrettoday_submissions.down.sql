-- 0005_furrettoday_submissions: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- WARNING: this DELETES every reader submission (photos and letters, with their
-- status, reply and the player who sent them). Take a dump of
-- rotom_news_submissions first. The uploaded image files under uploads/furret
-- are NOT removed: they stay on disk and the owner keeps or deletes them.
-- MySQL DDL is not transactional: if this stops half way, the dump is the way back.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0004 state.

DROP TABLE `rotom_news_submissions`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '71681fa95b0eeec84a20d8a21c45bc46a7dd59e148d87414a603022025038e20';
