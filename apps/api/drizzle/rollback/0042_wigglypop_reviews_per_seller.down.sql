-- 0042_wigglypop_reviews_per_seller: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Narrows the review key back to one review per (order, reviewer). Per-seller reviews of a
-- multi-seller order cannot coexist under the old key.
--
-- PRE-CHECK (must return 0 rows): more than one review by the same reviewer on the same order.
-- Delete the extra per-seller reviews first, or the CREATE below fails.
--   SELECT order_id, reviewer_uuid FROM `rotom_wigglypop_reviews`
--    GROUP BY order_id, reviewer_uuid HAVING COUNT(*) > 1;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0041 state.

CREATE UNIQUE INDEX `wp_reviews_order_reviewer_uq` ON `rotom_wigglypop_reviews` (`order_id`,`reviewer_uuid`);
DROP INDEX `wp_reviews_order_reviewer_seller_uq` ON `rotom_wigglypop_reviews`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '752a986919b8ba555eb8996c7ffb2db7d58d4290db21258a30a187593946e3e4';
