-- 0021_gobierno_caso_notas: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_gobierno_caso_notas: every citizen "añadir información" and officer
-- "añadir diligencia" note is lost. Drops rotom_gobierno_multas.expires_at: fine due dates
-- are lost, so fines stop showing "Vencida" (the column is only ever read to derive it).
-- Data check before running:
--   SELECT COUNT(*) FROM `rotom_gobierno_caso_notas`;
--   SELECT COUNT(*) FROM `rotom_gobierno_multas` WHERE `expires_at` IS NOT NULL;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0020 state.

DROP TABLE `rotom_gobierno_caso_notas`;
ALTER TABLE `rotom_gobierno_multas` DROP COLUMN `expires_at`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '9dd9f6102cb43453b256405fbb4c20737ed5db4cb6ecfa5b9aaf651495cf786b';
