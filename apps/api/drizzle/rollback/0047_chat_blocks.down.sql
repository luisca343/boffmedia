-- 0047_chat_blocks: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the blocks table. Nothing else references it, so no data outside the table is lost;
-- every stored block is deleted (blocked players can write again).
--
-- PRE-CHECK (informational): SELECT COUNT(*) FROM `rotom_chat_blocks`;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0046 state.

DROP TABLE `rotom_chat_blocks`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'a4dfc04f63a6c56c95b2858b6971d0646b259a16eb48d7ae56e725c40d3aca48';
