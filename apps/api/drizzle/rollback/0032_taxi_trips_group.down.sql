-- 0032_taxi_trips_group: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Deletes every `guest` row of rotom_taxi_trips (a rider's record of a trip somebody else paid for;
-- they hold no ledger transfer and never sealed a Bonotaxi box, so no money or card progress is
-- lost, only the "Invitado" lines of Mis viajes) and drops the `riders` column (the caller's own
-- group-trip count; their fare stays in `charged`). Data check before running:
--   SELECT kind, COUNT(*), SUM(riders) FROM `rotom_taxi_trips` GROUP BY kind;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0031 state.

DELETE FROM `rotom_taxi_trips` WHERE `kind` = 'guest';
ALTER TABLE `rotom_taxi_trips` MODIFY COLUMN `kind` enum('paid','free','legacy') NOT NULL;
ALTER TABLE `rotom_taxi_trips` DROP COLUMN `riders`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'bf96e83f67a5dea201ade34c02d07946de88c7a9b70886938f6f6051c33b7c1a';
