ALTER TABLE `rotom_news` ADD `category_legacy` varchar(255), ADD `cover_figure` varchar(8), ADD `cover_label` varchar(40), ADD `big_words` smallint unsigned, ADD `exclusive` boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE `rotom_news` SET `category_legacy` = `category`;--> statement-breakpoint
UPDATE `rotom_news` SET `category` = CASE LOWER(TRIM(`category`))
  WHEN 'eventos' THEN 'servidor'
  WHEN 'events' THEN 'servidor'
  WHEN 'noticias' THEN 'servidor'
  WHEN 'servidor' THEN 'servidor'
  WHEN 'server' THEN 'servidor'
  WHEN 'actualizaciones' THEN 'servidor'
  WHEN 'updates' THEN 'servidor'
  WHEN 'competitivo' THEN 'torneos'
  WHEN 'torneos' THEN 'torneos'
  WHEN 'tournaments' THEN 'torneos'
  WHEN 'liga' THEN 'torneos'
  WHEN 'combates' THEN 'torneos'
  WHEN 'comunidad' THEN 'comunidad'
  WHEN 'community' THEN 'comunidad'
  WHEN 'cultura' THEN 'comunidad'
  WHEN 'gente' THEN 'comunidad'
  WHEN 'guías' THEN 'guias'
  WHEN 'guias' THEN 'guias'
  WHEN 'guides' THEN 'guias'
  WHEN 'tutoriales' THEN 'guias'
  WHEN 'opinión' THEN 'opinion'
  WHEN 'opinion' THEN 'opinion'
  WHEN 'editorial' THEN 'opinion'
  WHEN 'columna' THEN 'opinion'
END
WHERE LOWER(TRIM(`category`)) IN ('eventos', 'events', 'noticias', 'servidor', 'server', 'actualizaciones', 'updates', 'competitivo', 'torneos', 'tournaments', 'liga', 'combates', 'comunidad', 'community', 'cultura', 'gente', 'guías', 'guias', 'guides', 'tutoriales', 'opinión', 'opinion', 'editorial', 'columna');--> statement-breakpoint
UPDATE `rotom_news` SET `category` = 'servidor' WHERE `category` IS NULL OR `category` NOT IN ('servidor', 'torneos', 'comunidad', 'guias', 'opinion');--> statement-breakpoint
ALTER TABLE `rotom_news` MODIFY COLUMN `category` enum('servidor','torneos','comunidad','guias','opinion') NOT NULL DEFAULT 'servidor';
