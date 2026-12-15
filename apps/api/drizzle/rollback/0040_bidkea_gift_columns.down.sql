-- 0040_bidkea_gift_columns: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_bidkea_orders.recipient_uuid and .note: every gift order forgets who it was for and
-- its note. The delivery rows are not touched, so a gift still waiting stays in the recipient's
-- Caja (rotom_inventory.uuid); only the «Regalo de» title, the note and the sender's «Regalos que
-- has enviado» list are lost. Data check before running:
--   SELECT COUNT(*) FROM `rotom_bidkea_orders` WHERE `recipient_uuid` IS NOT NULL;
-- Dump those rows first if you want them back.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0039 state.

ALTER TABLE `rotom_bidkea_orders` DROP COLUMN `recipient_uuid`;
ALTER TABLE `rotom_bidkea_orders` DROP COLUMN `note`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '74465c1f9d10e500b16ab8ffa184265d0efb8550d9f289655ac31275f5a52a00';
