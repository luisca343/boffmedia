-- 0051_gobierno_red_viaria_sl4: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops the incidents, the works and the work history. Nothing outside these tables references them
-- (the road network is never touched in SL4), so no other data is lost.
-- DATA LOSS: every incident, work and transition row is deleted.
--
-- PRE-CHECK (informational): SELECT COUNT(*) FROM rotom_gobierno_obras; SELECT COUNT(*) FROM rotom_gobierno_incidencias;
--
-- After this, revert the slice commit so the journal and snapshot go with it.

DROP TABLE `rotom_gobierno_obra_historial`;
DROP TABLE `rotom_gobierno_obras`;
DROP TABLE `rotom_gobierno_incidencias`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'd3766815e5f35aac07a096eb0da0097cbc75f60231d569c964ebdf0329aa7897';
