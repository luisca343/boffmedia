ALTER TABLE boffmedia_tournaments
 ADD COLUMN IF NOT EXISTS vgc_days int NULL,
 ADD COLUMN IF NOT EXISTS vgc_season int NULL,
 ADD COLUMN IF NOT EXISTS vgc_division varchar(16) NULL,
 ADD COLUMN IF NOT EXISTS vgc_tier varchar(24) NULL,
 ADD INDEX IF NOT EXISTS vgc_season_idx (vgc_season, vgc_circuit, game_id);
--> statement-breakpoint
ALTER TABLE boffmedia_tournament_phases MODIFY COLUMN advance_type enum('all','top_n','record','top_or_record','min_points','asymmetric') NULL;
