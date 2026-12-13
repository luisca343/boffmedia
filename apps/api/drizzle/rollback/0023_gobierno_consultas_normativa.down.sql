-- 0023_gobierno_consultas_normativa: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_gobierno_consulta_votos, rotom_gobierno_consultas and rotom_gobierno_normativa, and
-- the column rotom_gobierno_multas.article. LOSSY: every consulta, every citizen vote, every
-- Normativa article (including edits made after the seed) and the article cited on each fine
-- are lost. The Normativa seed (seed/gobierno.ts) can restore the original 13 articles only.
-- Data check before running:
--   SELECT COUNT(*) FROM `rotom_gobierno_consultas`;
--   SELECT COUNT(*) FROM `rotom_gobierno_consulta_votos`;
--   SELECT COUNT(*) FROM `rotom_gobierno_normativa`;
--   SELECT COUNT(*) FROM `rotom_gobierno_multas` WHERE `article` IS NOT NULL;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0022 state.

DROP TABLE `rotom_gobierno_consulta_votos`;
DROP TABLE `rotom_gobierno_consultas`;
DROP TABLE `rotom_gobierno_normativa`;
ALTER TABLE `rotom_gobierno_multas` DROP COLUMN `article`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'c80564814fbce91b1c66e3bcccedf8c5857ab4f60a2f543328519cc2b043a169';
