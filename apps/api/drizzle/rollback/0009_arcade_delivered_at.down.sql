-- 0009_arcade_delivered_at: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Dropping delivered_at loses only the delivery timestamps the Arcade's Entregas
-- screen lists; no inventory row is deleted and `used` (the spend gate) is
-- untouched, so nothing can be claimed twice after this.
-- MySQL DDL is not transactional: take a dump of rotom_inventory first.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0008 state.

ALTER TABLE `rotom_inventory` DROP COLUMN `delivered_at`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '92c81205611905d02feaf220c9604de25e1362256fc6adea4eb17cf680dc975d';
