-- 0002_furrettoday_sections: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Take a dump of rotom_news first. MySQL DDL is not transactional: if this stops
-- half way, the dump is the way back.
--
-- Null-original limit (OQ-1): rows whose category was NULL before 0002 got
-- category_legacy NULL, exactly like rows created after it. Both come back here
-- as the Spanish label of their slug (usually 'Servidor'), not as NULL.
-- Articles that exist only after 0002 also get the label of their slug.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0001 state.

ALTER TABLE `rotom_news` MODIFY COLUMN `category` varchar(255) NULL;
UPDATE `rotom_news` SET `category` = `category_legacy` WHERE `category_legacy` IS NOT NULL;
UPDATE `rotom_news` SET `category` = CASE `category`
  WHEN 'servidor' THEN 'Servidor'
  WHEN 'torneos' THEN 'Torneos'
  WHEN 'comunidad' THEN 'Comunidad'
  WHEN 'guias' THEN 'Guías'
  WHEN 'opinion' THEN 'Opinión'
  ELSE `category`
END
WHERE `category_legacy` IS NULL;
ALTER TABLE `rotom_news` DROP COLUMN `category_legacy`, DROP COLUMN `cover_figure`, DROP COLUMN `cover_label`, DROP COLUMN `big_words`, DROP COLUMN `exclusive`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '06ec299190afdcad7413c07972de7d358922c147bc5b257dd2b02f1a48de6390';
