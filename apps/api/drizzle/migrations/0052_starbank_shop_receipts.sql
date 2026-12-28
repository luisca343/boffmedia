CREATE TABLE `rotom_starbank_shop_receipts` (
	`operation_id` char(36) NOT NULL,
	`fingerprint` char(64) NOT NULL,
	`decision` enum('accepted','rejected'),
	`transaction_id` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rotom_starbank_shop_receipts_operation_id` PRIMARY KEY(`operation_id`)
);
