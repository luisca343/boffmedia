-- 0054_gobierno_oficios: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops who holds each trade. The LuckPerms groups of the game server are not touched: whoever is a mechanic there
-- stays one, and is taken in again the first time a newer API compares the lists.
-- DATA LOSS: who gave each trade and when. The audit ledger keeps its own rows.
--
-- PRE-CHECK (informational): SELECT COUNT(*) FROM rotom_gobierno_oficios WHERE active = 1;
--
-- After this, revert the commit so the journal and snapshot go with it.

DROP TABLE `rotom_gobierno_oficios`;
DROP TABLE `rotom_gobierno_oficios_servidor`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = '00d50ed6b8fd4ec989a88bf80f3f2d079e2886449df4ecfed51a8b08770a2b94';
