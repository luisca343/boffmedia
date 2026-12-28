-- The roles of the Wingull 2 world take the WINGULL2_ prefix. The row keeps its id, so whoever holds the role goes on
-- holding it. Running it again changes nothing.
UPDATE IGNORE `boffmedia_roles` SET `name` = CASE `name`
	WHEN 'ROTOM_ADMIN' THEN 'WINGULL2_ADMIN'
	WHEN 'ROTOM_FURRET' THEN 'WINGULL2_FURRET'
	WHEN 'GOBIERNO' THEN 'WINGULL2_GOBIERNO'
	WHEN 'GOB_AGENTE' THEN 'WINGULL2_AGENTE'
	WHEN 'GOB_INSPECTOR' THEN 'WINGULL2_INSPECTOR'
	WHEN 'GOB_ALCALDE' THEN 'WINGULL2_ALCALDE'
	ELSE `name` END
WHERE `name` IN ('ROTOM_ADMIN', 'ROTOM_FURRET', 'GOBIERNO', 'GOB_AGENTE', 'GOB_INSPECTOR', 'GOB_ALCALDE');--> statement-breakpoint
-- An old row is only left when the new one was already there (a seed ran first). Its holders move to the new row.
INSERT INTO `boffmedia_user_roles` (`user_id`, `role_id`)
SELECT DISTINCT `held`.`user_id`, `now`.`id`
FROM `boffmedia_user_roles` `held`
INNER JOIN `boffmedia_roles` `old` ON `old`.`id` = `held`.`role_id`
INNER JOIN `boffmedia_roles` `now` ON `now`.`name` = CASE `old`.`name`
	WHEN 'ROTOM_ADMIN' THEN 'WINGULL2_ADMIN'
	WHEN 'ROTOM_FURRET' THEN 'WINGULL2_FURRET'
	WHEN 'GOBIERNO' THEN 'WINGULL2_GOBIERNO'
	WHEN 'GOB_AGENTE' THEN 'WINGULL2_AGENTE'
	WHEN 'GOB_INSPECTOR' THEN 'WINGULL2_INSPECTOR'
	WHEN 'GOB_ALCALDE' THEN 'WINGULL2_ALCALDE' END
LEFT JOIN `boffmedia_user_roles` `already` ON `already`.`user_id` = `held`.`user_id` AND `already`.`role_id` = `now`.`id`
WHERE `already`.`id` IS NULL;--> statement-breakpoint
-- The foreign key takes the old assignments with the row.
DELETE FROM `boffmedia_roles`
WHERE `name` IN ('ROTOM_ADMIN', 'ROTOM_FURRET', 'GOBIERNO', 'GOB_AGENTE', 'GOB_INSPECTOR', 'GOB_ALCALDE');
