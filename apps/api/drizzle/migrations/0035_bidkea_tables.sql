CREATE TABLE `rotom_bidkea_order_lines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`order_id` int NOT NULL,
	`piece_id` int NOT NULL,
	`qty` int NOT NULL,
	`unit_price` int NOT NULL,
	`inventory_id` int DEFAULT NULL,
	CONSTRAINT `rotom_bidkea_order_lines_id` PRIMARY KEY(`id`),
	CONSTRAINT `bk_lines_order_piece_uq` UNIQUE(`order_id`,`piece_id`)
);
--> statement-breakpoint
CREATE TABLE `rotom_bidkea_orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(16) NOT NULL,
	`buyer_uuid` char(36) NOT NULL,
	`idempotency_key` varchar(64) NOT NULL,
	`status` enum('pending','paid','cancelled') NOT NULL DEFAULT 'pending',
	`total` int NOT NULL,
	`tx_id` int DEFAULT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`paid_at` timestamp DEFAULT NULL,
	CONSTRAINT `rotom_bidkea_orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `bk_orders_code_uq` UNIQUE(`code`),
	CONSTRAINT `bk_orders_buyer_key_uq` UNIQUE(`buyer_uuid`,`idempotency_key`)
);
--> statement-breakpoint
CREATE TABLE `rotom_bidkea_pieces` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(64) NOT NULL,
	`name` varchar(80) NOT NULL,
	`description` varchar(600) NOT NULL,
	`room` enum('salon','dormitorio','comedor','luz','deco','musica','taller','entrada') NOT NULL,
	`price` int NOT NULL,
	`w` int NOT NULL,
	`h` int NOT NULL,
	`d` int NOT NULL,
	`skin_id` varchar(255) NOT NULL,
	`skin_type` enum('block','block_multi') NOT NULL,
	`code` varchar(32) NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rotom_bidkea_pieces_id` PRIMARY KEY(`id`),
	CONSTRAINT `bk_pieces_slug_uq` UNIQUE(`slug`),
	CONSTRAINT `bk_pieces_code_uq` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `rotom_bidkea_order_lines` ADD CONSTRAINT `bk_lines_order_fk` FOREIGN KEY (`order_id`) REFERENCES `rotom_bidkea_orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rotom_bidkea_order_lines` ADD CONSTRAINT `bk_lines_piece_fk` FOREIGN KEY (`piece_id`) REFERENCES `rotom_bidkea_pieces`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rotom_bidkea_order_lines` ADD CONSTRAINT `bk_lines_inventory_fk` FOREIGN KEY (`inventory_id`) REFERENCES `rotom_inventory`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `rotom_bidkea_orders` ADD CONSTRAINT `bk_orders_buyer_fk` FOREIGN KEY (`buyer_uuid`) REFERENCES `rotom_users`(`uuid`) ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX `bk_lines_piece_idx` ON `rotom_bidkea_order_lines` (`piece_id`);--> statement-breakpoint
CREATE INDEX `bk_orders_buyer_created_idx` ON `rotom_bidkea_orders` (`buyer_uuid`,`created_at`);--> statement-breakpoint
CREATE INDEX `bk_pieces_active_sort_idx` ON `rotom_bidkea_pieces` (`active`,`sort_order`);