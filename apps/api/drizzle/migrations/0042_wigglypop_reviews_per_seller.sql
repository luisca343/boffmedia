-- Wigglypop SL2: one review per (order, reviewer, seller), so a multi-seller order can review each seller.
-- APPLY AFTER 0041 (wigglypop_types_incidents). Widens a unique key; existing rows cannot violate it.
-- PRE-CHECK: none needed.
-- ORDER MATTERS: the order_id FK needs an index whose first column is order_id. The wider index is
-- created BEFORE the old one is dropped (the reverse order fails with MySQL errno 1553).
-- Undo: drizzle/rollback/0042_wigglypop_reviews_per_seller.down.sql
CREATE UNIQUE INDEX `wp_reviews_order_reviewer_seller_uq` ON `rotom_wigglypop_reviews` (`order_id`,`reviewer_uuid`,`seller_uuid`);--> statement-breakpoint
DROP INDEX `wp_reviews_order_reviewer_uq` ON `rotom_wigglypop_reviews`;
