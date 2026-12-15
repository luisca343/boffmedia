-- 0045_wigglypop_saved_searches: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the saved-searches table. Nothing else references it, so no data outside the table
-- is lost; the saved searches themselves are deleted.
--
-- PRE-CHECK (informational): SELECT COUNT(*) FROM `rotom_wigglypop_saved_searches`;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0044 state.

DROP TABLE `rotom_wigglypop_saved_searches`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'eb31f6f0f4384f6329b0d6e359faa0f8a91f4946e737ed3ec98ed311145a06fd';
