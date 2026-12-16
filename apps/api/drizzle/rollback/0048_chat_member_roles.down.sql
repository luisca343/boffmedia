-- 0048_chat_member_roles: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the role column. Every admin is lost (all members become equal); chats, members and messages
-- are untouched. Run this only after the SL4 API is reverted, or role reads will fail.
--
-- PRE-CHECK (informational): SELECT COUNT(*) FROM `rotom_chat_members` WHERE `role` = 'admin';
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0047 state.

ALTER TABLE `rotom_chat_members` DROP COLUMN `role`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '85e977606bac3a574e867e7f9bc57c447b8382ace18fe2bef9e8f633fb2889d0';
