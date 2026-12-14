-- 0029_taxi_trips: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_taxi_trips: every player's Taxi trip history kept in this table is lost, and so is
-- the Bonotaxi card (it is derived from these rows). Ledger transfers into the Taxi account are
-- untouched, so the paid trips can be rebuilt with the backfill script after a re-apply (free
-- trips cannot: they have no ledger row). Data check before running:
--   SELECT kind, COUNT(*) FROM `rotom_taxi_trips` GROUP BY kind;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0028 state.

DROP TABLE `rotom_taxi_trips`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '28ab73d6fd902ccacd2f2653f8fedad3a0a979909e85104f2415aabe7a26a2c2';
