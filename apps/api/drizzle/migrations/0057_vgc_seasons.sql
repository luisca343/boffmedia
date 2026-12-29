ALTER TABLE boffmedia_tournaments
 ADD COLUMN vgc_days int NULL,
 ADD COLUMN vgc_season int NULL,
 ADD COLUMN vgc_division varchar(16) NULL,
 ADD COLUMN vgc_tier varchar(24) NULL,
 ADD INDEX vgc_season_idx (vgc_season, vgc_circuit, game_id);
--> statement-breakpoint
ALTER TABLE boffmedia_tournament_phases MODIFY COLUMN advance_type enum('all','top_n','record','top_or_record','min_points','asymmetric') NULL;
