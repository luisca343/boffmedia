-- 0053_wingull2_role_names: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Gives the roles of the world their old names back. No data is lost: each row keeps its id and its holders.
--
-- Run it BEFORE going back to an API older than the rename: that one does not know the WINGULL2_ names, and every
-- administrator and officer would be left without access.
--
-- PRE-CHECK (informational): SELECT `name` FROM `boffmedia_roles`;
--
-- After this, revert the commit so the journal and snapshot go with it.

UPDATE `boffmedia_roles` SET `name` = 'ROTOM_ADMIN' WHERE `name` = 'WINGULL2_ADMIN';
UPDATE `boffmedia_roles` SET `name` = 'ROTOM_FURRET' WHERE `name` = 'WINGULL2_FURRET';
UPDATE `boffmedia_roles` SET `name` = 'GOBIERNO' WHERE `name` = 'WINGULL2_GOBIERNO';
UPDATE `boffmedia_roles` SET `name` = 'GOB_AGENTE' WHERE `name` = 'WINGULL2_AGENTE';
UPDATE `boffmedia_roles` SET `name` = 'GOB_INSPECTOR' WHERE `name` = 'WINGULL2_INSPECTOR';
UPDATE `boffmedia_roles` SET `name` = 'GOB_ALCALDE' WHERE `name` = 'WINGULL2_ALCALDE';
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'a010fa99a4450e4989d7e4597da562d551da03b0d639e351b723406d373e7768';
