-- 0049_chat_meet_answers: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the Quedada answers table. Nothing else references it, so no data outside the table is lost;
-- every stored Voy / No puedo answer is deleted (Quedada cards stay, with no answers).
--
-- PRE-CHECK (informational): SELECT COUNT(*) FROM `rotom_chat_meet_answers`;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0048 state.

DROP TABLE `rotom_chat_meet_answers`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'f3abebead4156cf83ec3db7316c50cdeb3021415dd4f2e73d2ce52807b6a549b';
