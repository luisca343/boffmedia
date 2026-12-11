-- 0014_starbank_shared_accounts: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- WHAT THIS LOSES: every invitation (rotom_starbank_account_invites), every Miembro link
-- (members lose the account), each Miembro's daily limit, and the "who pressed the button"
-- mark (actor_uuid) on every ledger row. Money already moved stays where it is: the ledger
-- rows themselves are kept, only their actor column goes.
-- The Miembro links are deleted FIRST on purpose: without the role column a leftover link
-- would read as a full owner of someone else's account. Dump what you may need first:
--   SELECT * FROM `rotom_starbank_user_accounts` WHERE `role` = 'MIEMBRO';
--   SELECT * FROM `rotom_starbank_account_invites`;
-- MySQL DDL is not transactional: take a dump of rotom_starbank_user_accounts,
-- rotom_starbank_account_invites and rotom_starbank_transactions first. Every DROP is guarded,
-- so the file can be rerun after a partial failure.
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0013 state.

DELETE FROM `rotom_starbank_user_accounts` WHERE `role` = 'MIEMBRO';
DROP TABLE IF EXISTS `rotom_starbank_account_invites`;
ALTER TABLE `rotom_starbank_user_accounts` DROP COLUMN IF EXISTS `daily_limit`;
ALTER TABLE `rotom_starbank_user_accounts` DROP COLUMN IF EXISTS `role`;
ALTER TABLE `rotom_starbank_transactions` DROP COLUMN IF EXISTS `actor_uuid`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'fde439a2e411ab0f08adb79b163c7655db850aa3cee4adfd0bf2feff7885a963';
