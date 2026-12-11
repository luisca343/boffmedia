-- Starbank «Cartera» SL3: archived accounts (S5). One nullable column, nothing else touched.
-- APPLY AFTER 0012 (starbank_payment_requests). No backfill: every existing account stays live (NULL).
-- MySQL DDL is not transactional; this is a single statement, so it either applies or it does not.
-- PRE-CHECK (must return 0 rows; the column must not exist yet):
--   SELECT COLUMN_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rotom_starbank_accounts' AND COLUMN_NAME = 'archived_at';
ALTER TABLE `rotom_starbank_accounts` ADD `archived_at` timestamp DEFAULT NULL;
