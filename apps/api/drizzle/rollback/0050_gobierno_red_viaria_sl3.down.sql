-- 0050_gobierno_red_viaria_sl3: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the road catalogue, the asset inventory and the metadata column of the audit ledger.
-- DATA LOSS: every road and asset row is deleted, and the before/after stored in the ledger
-- (rotom_gobierno_auditoria.metadata) is lost. Take a backup first.
--
-- PRE-CHECK (informational): SELECT COUNT(*) FROM rotom_gobierno_vias; SELECT COUNT(*) FROM rotom_gobierno_activos;
--
-- Drop the 0051 tables first if 0051 was applied (rotom_gobierno_obra_historial, rotom_gobierno_obras,
-- rotom_gobierno_incidencias): incidents reference the assets.
--
-- After this, revert the slice commit so the journal and snapshot go with it.

DROP TABLE `rotom_gobierno_activos`;
DROP TABLE `rotom_gobierno_vias`;
ALTER TABLE `rotom_gobierno_auditoria` DROP COLUMN `metadata`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '014b668d3647aeb5c671aff2935042d19d9f8b0589ab5514da0f6d8c92a25a4c';
