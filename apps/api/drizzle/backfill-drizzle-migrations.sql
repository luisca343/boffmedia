-- GENERATED FILE -- DO NOT EDIT.
-- Source:     apps/api/drizzle/migrations (read through drizzle-orm's own readMigrationFiles)
-- Regenerate: node scripts/generate-migration-backfill.mjs
--
-- Marks the 8 migrations in the journal as ALREADY APPLIED, so that
-- `drizzle-kit migrate` becomes usable instead of trying to replay all of them
-- against a schema that already has them.
--
-- RUN THIS ONLY ON A DATABASE WHERE EVERY MIGRATION IN THE JOURNAL IS ALREADY
-- APPLIED. On a fresh database, run the migrations instead -- backfilling there
-- would skip them forever and leave you with an empty schema the tooling
-- believes is current.
--
-- Safe to run twice: the insert is guarded on the ledger being empty, so a
-- non-empty ledger is left exactly as it was rather than being appended to.
--
--   mysql -u <user> -p <database> < apps/api/drizzle/backfill-drizzle-migrations.sql

CREATE TABLE IF NOT EXISTS `__drizzle_migrations` (
  id serial primary key,
  hash text not null,
  created_at bigint
);

-- Read the count BEFORE inserting anything: once the first row lands the table
-- is no longer empty, so a per-row `WHERE NOT EXISTS` would insert exactly one
-- migration and skip the other 7.
SET @ledger_rows := (SELECT COUNT(*) FROM `__drizzle_migrations`);

INSERT INTO `__drizzle_migrations` (`hash`, `created_at`)
SELECT * FROM (
  SELECT 'c5b5d99028745aed6d2535a54b2821d6e49cd6ac26e1f25372bf6e4440333bb0', 1788901013401  -- 0000_free_falcon
  UNION ALL SELECT '1b7d6283e9ab1fc987c9e34d412cc531834e84b3406d70d1d7de4170ca8785d8', 1789025637456  -- 0001_naive_raza
  UNION ALL SELECT '11f108c1900c31a662c6247a9796369523c36b06ebf2968761fe9e1c012a1ef8', 1789118632964  -- 0002_repair_wigglypop_sessions
  UNION ALL SELECT 'ccb30594828a0c7d998897322e7e888553a6374e53b3b68a21970e03504b7fef', 1789570730139  -- 0003_talented_rocket_racer
  UNION ALL SELECT '642a9fc6c9ad57e8ee37150e3c324fcb1e81656b866ae75f14650f14fa2ebab2', 1789573048256  -- 0004_watery_the_renegades
  UNION ALL SELECT '488bfb500546b97941b8e932c55760eea59b7a1dc94864e8a9eae023b183479f', 1795804352486  -- 0005_desktop_artifact_storage_id
  UNION ALL SELECT '784e96213635d5b608aafe264c102e90e28a428657311f3e2c5fc23a52d46d07', 1795804685730  -- 0006_pack_blob_upload_usage
  UNION ALL SELECT 'ddbbc36e4ab3f7439bd50f15b41f4ba7d6aa97222f6f211fd4490a451659f4a3', 1796316268859  -- 0007_tool_access
) AS applied
WHERE @ledger_rows = 0;

-- What you should see: 8 rows, and a newest `created_at` of
-- 1796316268859 (0007_tool_access).
-- If `ledger_rows_before` is not 0, nothing was written and the ledger already
-- had content -- work out why before forcing anything.
SELECT
  @ledger_rows                                   AS ledger_rows_before,
  COUNT(*)                                       AS ledger_rows_now,
  MAX(created_at)                                AS newest_created_at
FROM `__drizzle_migrations`;
