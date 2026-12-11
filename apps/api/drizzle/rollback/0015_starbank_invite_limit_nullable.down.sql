-- 0015_starbank_invite_limit_nullable: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- WHAT THIS CHANGES: invitations that were sent with "Sin límite" (daily_limit NULL) cannot stay
-- NULL once the column is NOT NULL again, so they are first rewritten to 1000000000000 (the API's
-- MAX_DAILY_LIMIT, the largest value it accepts). That is an effectively unlimited number, so an
-- invitation still pending keeps its meaning. This runs BEFORE the MODIFY on purpose: the MODIFY
-- would fail on NULL rows.
-- IT DOES NOT TOUCH rotom_starbank_user_accounts: a MIEMBRO link with daily_limit NULL ("Sin límite")
-- is valid in 0014 too, but the 0014-era code reads NULL as 0 (cannot pay). Those members would be
-- locked out of paying until the Titular sets a number. To list them first:
--   SELECT * FROM `rotom_starbank_user_accounts` WHERE `role` = 'MIEMBRO' AND `daily_limit` IS NULL;
-- MySQL DDL is not transactional: take a dump of rotom_starbank_account_invites first.
--
-- After this, `git revert` the slice change (journal + snapshot go with it) and the schema is back
-- to the 0014 state.

UPDATE `rotom_starbank_account_invites` SET `daily_limit` = 1000000000000 WHERE `daily_limit` IS NULL;
ALTER TABLE `rotom_starbank_account_invites` MODIFY COLUMN `daily_limit` bigint NOT NULL;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '0f6bd7555db27fc6c0337c83647f82a5603d7c9835f25502fd899eb9269c5da2';
