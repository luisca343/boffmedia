-- Starbank «Cartera» SL2: payment requests (Pedir / Dividir). One new table, nothing else touched.
-- MySQL DDL is not transactional: statements run in order and a failure part-way leaves the
-- earlier ones applied (drop the table and rerun if that happens).
--
-- APPLY AFTER 0011 (starbank_account_name_scope).
-- PRE-CHECK (run first; the three FKs need matching types/collations; both must return the same
-- charset/collation as the new columns, i.e. the table default, utf8mb4):
--   SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, COLLATION_NAME FROM information_schema.COLUMNS
--    WHERE TABLE_SCHEMA = DATABASE() AND (
--      (TABLE_NAME = 'rotom_users' AND COLUMN_NAME = 'uuid') OR
--      (TABLE_NAME = 'rotom_starbank_accounts' AND COLUMN_NAME = 'id') OR
--      (TABLE_NAME = 'rotom_starbank_transactions' AND COLUMN_NAME = 'id'));
--   Expect: char(36) with the same collation your other uuid FKs use, int, int.
CREATE TABLE `rotom_starbank_payment_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`group_id` char(36) NOT NULL,
	`requester_account_id` int NOT NULL,
	`payer_uuid` char(36) NOT NULL,
	`amount` bigint NOT NULL,
	`concept` varchar(255) NOT NULL,
	`status` enum('pending','paid','declined','cancelled') NOT NULL DEFAULT 'pending',
	`paid_tx_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`resolved_at` timestamp DEFAULT NULL,
	`last_reminded_at` timestamp DEFAULT NULL,
	CONSTRAINT `rotom_starbank_payment_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `rotom_starbank_payment_requests` ADD CONSTRAINT `sb_req_payer_fk` FOREIGN KEY (`payer_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_starbank_payment_requests` ADD CONSTRAINT `sb_req_requester_fk` FOREIGN KEY (`requester_account_id`) REFERENCES `rotom_starbank_accounts`(`id`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE `rotom_starbank_payment_requests` ADD CONSTRAINT `sb_req_paid_tx_fk` FOREIGN KEY (`paid_tx_id`) REFERENCES `rotom_starbank_transactions`(`id`) ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `sb_req_payer_status_idx` ON `rotom_starbank_payment_requests` (`payer_uuid`,`status`);--> statement-breakpoint
CREATE INDEX `sb_req_requester_status_idx` ON `rotom_starbank_payment_requests` (`requester_account_id`,`status`);--> statement-breakpoint
CREATE INDEX `sb_req_group_idx` ON `rotom_starbank_payment_requests` (`group_id`);