-- Taxi SL6 (group trip): rotom_taxi_trips gains kind 'guest' (a rider taken along, charged 0, never seals a Bonotaxi box) and riders (riders who arrived with the caller).
-- APPLY AFTER 0031 (rooker_quotes_polls). Two ALTERs on the existing table; no new table.
-- PRE-CHECK (must return 0 rows; the riders column must not exist yet):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_taxi_trips' AND COLUMN_NAME = 'riders';
-- Undo: drizzle/rollback/0032_taxi_trips_group.down.sql
ALTER TABLE `rotom_taxi_trips` MODIFY COLUMN `kind` enum('paid','free','legacy','guest') NOT NULL;--> statement-breakpoint
ALTER TABLE `rotom_taxi_trips` ADD `riders` int DEFAULT 0 NOT NULL;