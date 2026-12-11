-- 0012_starbank_payment_requests: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the payment requests table: every Pedir / Dividir request, pending or
-- resolved, is lost. Money already moved by paying a request stays where it is
-- (those transfers live in rotom_starbank_transactions, which this does not touch).
-- MySQL DDL is not transactional: take a dump of rotom_starbank_payment_requests first.
--
-- Run this BEFORE 0011's down if you are rolling back both.
-- After this, `git revert` the slice (journal + snapshot go with it) and the
-- schema is back to the 0011 state.

DROP TABLE `rotom_starbank_payment_requests`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '8cfc288e9e15b70e91fc0986c9ab48abbfe1410d843f180537da739b31478166';
