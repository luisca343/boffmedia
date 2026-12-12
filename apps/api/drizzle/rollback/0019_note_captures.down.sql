-- 0019_note_captures: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_note_captures: every player's pending Bandeja captures (text and in-game
-- coordinates not yet turned into notes) are lost. Notes created from a capture are plain
-- notes and are untouched. Data check before running:
--   SELECT COUNT(*) FROM `rotom_note_captures`;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0018 state.

DROP TABLE `rotom_note_captures`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'ffcfe1236a4a8c4219cfa72ca2aaa3a82cb4fabbf7a60615eff446b282ac388c';
