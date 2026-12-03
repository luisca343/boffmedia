-- Crea el borrador del anuncio de Boffmedia App 0.10.0 tras inicializar la base
-- e importar las entradas que se quieran conservar. Ejecutar con utf8mb4.
-- Revisar y publicar desde Administración → Novedades cuando /app ofrezca el instalador.

SET @es_title = 'Primera versión oficial de Boffmedia App';
SET @en_title = 'The first official release of Boffmedia App';
SET @release_lock = CONCAT('boffmedia:app-0.10.0:', MD5(DATABASE()));
SET @release_locked = GET_LOCK(@release_lock, 10);

START TRANSACTION;

SET @existing_entry_id = (
  SELECT c.id
  FROM boffmedia_changelogs AS c
  JOIN boffmedia_changelog_translations AS t ON t.changelog_id = c.id
  WHERE c.product = 'boffmedia' AND c.version = '0.10.0'
    AND CONVERT(t.title USING utf8mb4) COLLATE utf8mb4_bin =
      CASE t.locale WHEN 'es' THEN @es_title WHEN 'en' THEN @en_title END
  ORDER BY c.id
  LIMIT 1
);

INSERT INTO boffmedia_changelogs (product, platform, version, status, published_at)
SELECT 'boffmedia', 'all', '0.10.0', 'draft', NULL
WHERE @release_locked = 1 AND @existing_entry_id IS NULL;

SET @new_entry_id = IF(ROW_COUNT() = 1, LAST_INSERT_ID(), NULL);

INSERT INTO boffmedia_changelog_translations
  (changelog_id, locale, title, summary, body, cta_label, status)
SELECT @new_entry_id, 'es', @es_title,
  'El launcher de Boffmedia ya está disponible para Windows de 64 bits.',
  '- Instala, actualiza y arranca tus packs desde la biblioteca. Cada instancia guarda sus mundos y sus ajustes de juego.
- Entra con tu cuenta de Boffmedia para acceder a tus packs y vincula Minecraft cuando lo necesites para jugar.
- Consulta el progreso de las descargas, los avisos de actualización de la App y los registros de juego desde el launcher.',
  'Descargar para Windows', 'reviewed'
WHERE @new_entry_id IS NOT NULL
UNION ALL
SELECT @new_entry_id, 'en', @en_title,
  'The Boffmedia launcher is now available for 64-bit Windows.',
  '- Install, update and launch your packs from the library. Each instance keeps its own worlds and game settings.
- Sign in with your Boffmedia account to access your packs and link Minecraft when you need it to play.
- Check download progress, app update alerts and game logs in the launcher.',
  'Download for Windows', 'reviewed'
WHERE @new_entry_id IS NOT NULL;

INSERT INTO boffmedia_changelog_ctas (changelog_id, product, platform, url)
SELECT @new_entry_id, 'boffmedia', 'web', '/app'
WHERE @new_entry_id IS NOT NULL;

COMMIT;
DO RELEASE_LOCK(@release_lock);

SELECT COALESCE(@new_entry_id, @existing_entry_id) AS changelog_id,
  CASE
    WHEN @new_entry_id IS NOT NULL THEN 'draft_created'
    WHEN @release_locked = 1 THEN 'entry_already_exists'
    ELSE 'lock_unavailable'
  END AS result;
