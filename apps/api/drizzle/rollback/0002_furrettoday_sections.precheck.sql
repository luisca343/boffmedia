-- 0002_furrettoday_sections: PRECHECK (read-only, SELECT statements only).
--
-- Run it against EACH target database BEFORE applying migration 0002, and take a
-- dump of rotom_news + rotom_news_comments first:
--   mysqldump <db> rotom_news rotom_news_comments > rotom_news.before-0002.sql
-- The drizzle CLI reads DATABASE_URL, the running API reads DB_*: make sure you
-- point this at the same database the migration will hit.
--
-- Outputs: (1) today's category values and how many rows each has, (2) the slug
-- each value will get (the CASE below is the migration's CASE verbatim, same
-- literals, same order, with the 'servidor' fallback of statement 4), (3) how
-- many rows have a NULL category (they cannot be restored as NULL by the down
-- script, see its header).

-- 1. Current values.
SELECT category, COUNT(*) AS articles
FROM rotom_news
GROUP BY category
ORDER BY 2 DESC;

-- 2. Predicted slug per current value.
SELECT category,
  COALESCE(
    CASE LOWER(TRIM(category))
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
    END,
    'servidor'
  ) AS slug,
  COUNT(*) AS articles
FROM rotom_news
GROUP BY 1, 2
ORDER BY 3 DESC;

-- 3. Rows with a NULL category (size of the null-original limit, OQ-1).
SELECT COUNT(*) AS null_category_rows
FROM rotom_news
WHERE category IS NULL;
