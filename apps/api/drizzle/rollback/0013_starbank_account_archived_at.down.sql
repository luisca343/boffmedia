-- 0013_starbank_account_archived_at: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Dropping archived_at loses only the "this account is archived" mark. Archived accounts
-- have a zero balance (the sweep to MAIN was ledgered when they were archived), so no money
-- is affected, but they would REAPPEAR in their owner's account list as empty accounts.
-- To keep them hidden, note them first:
--   SELECT id, name, name_scope FROM `rotom_starbank_accounts` WHERE `archived_at` IS NOT NULL;
-- MySQL DDL is not transactional: take a dump of rotom_starbank_accounts first.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0012 state.

ALTER TABLE `rotom_starbank_accounts` DROP COLUMN `archived_at`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '260d4c86454c3b20efc2c50f8ecbd9bd868cfa1a75ff7ba5ee1440ab3a425bcf';
