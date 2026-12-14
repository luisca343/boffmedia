-- 0035_bidkea_tables: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_bidkea_order_lines, rotom_bidkea_orders and rotom_bidkea_pieces: every Bidkea order
-- record and the catalogue rows are lost. The StarBank ledger rows and the rotom_inventory
-- delivery rows stay (money is not refunded and delivered skins stay in the inventory).
-- Data check before running:
--   SELECT COUNT(*) FROM `rotom_bidkea_orders`;
-- MySQL DDL is not transactional: dump the three tables first if you want the rows back.
-- The DROPs are guarded and ordered child first, so the file can be rerun after a partial failure.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0034 state.

DROP TABLE IF EXISTS `rotom_bidkea_order_lines`;
DROP TABLE IF EXISTS `rotom_bidkea_orders`;
DROP TABLE IF EXISTS `rotom_bidkea_pieces`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'd0cfd9a9a306cf04baa100a0f78f51c3008211a023f499c9efee2a5e8cd8caa6';
