-- 0011_starbank_account_name_scope: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Restores the global (type, name) unique on accounts and drops name_scope and
-- rotom_users.last_seen_at. No balance or transaction is touched.
--
-- PRE-CHECK: once names are per owner, two players may both have an account
-- called e.g. «Ahorros». The old unique would then fail. This must return 0 rows,
-- or rename the duplicates first:
--   SELECT `type`, `name`, COUNT(*) n FROM `rotom_starbank_accounts`
--    GROUP BY `type`, `name` HAVING COUNT(*) > 1;
--
-- Run 0012's down first if it was applied. MySQL DDL is not transactional:
-- take a dump of rotom_starbank_accounts first.
-- After this, `git revert` the slice and the schema is back to the 0010 state.

ALTER TABLE `rotom_starbank_accounts` ADD CONSTRAINT `starbank_accounts_type_name_uq` UNIQUE(`type`,`name`);
ALTER TABLE `rotom_starbank_accounts` DROP INDEX `starbank_accounts_scope_type_name_uq`;
ALTER TABLE `rotom_starbank_accounts` DROP COLUMN `name_scope`;
ALTER TABLE `rotom_users` DROP COLUMN `last_seen_at`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'e1dc90eecde645ce84673b7bd7033759fc76fc36be9c2b2e7e99f0b132c85f3d';
