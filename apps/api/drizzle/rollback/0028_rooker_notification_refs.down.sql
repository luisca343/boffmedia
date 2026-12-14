-- 0028_rooker_notification_refs: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_rooker_notification_refs. LOSSY but gentle: the notifications themselves (rows in
-- rotom_notifications) survive, so the bell keeps showing every Rooker notification. What is lost
-- is the link from each row to its kind, actor and trino: the Rooker inbox goes back to one
-- ungrouped row per event, the Menciones / Respuestas filters have nothing to filter on, and the
-- dedupe is gone, so toggling a reaction off and on notifies again. Data check before running:
--   SELECT kind, COUNT(*) FROM `rotom_rooker_notification_refs` GROUP BY kind;
--
-- Run this only after the API build that reads the table is rolled back, or those reads fail.
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0027 state.

DROP TABLE `rotom_rooker_notification_refs`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '8961de264ff4223bb00cf9d48811aa424757192ca6a1f96f6fb7597ae7fe8a01';
