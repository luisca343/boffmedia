-- 0018_note_templates: DOWN (recovery tool, run BY HAND, never by drizzle).
--
-- Drops rotom_note_templates: every player's saved own templates are lost. Notes created from a
-- template are plain notes and are untouched. Data check before running:
--   SELECT COUNT(*) FROM `rotom_note_templates`;
--
-- After this, `git revert` the slice (journal + snapshot go with it) and the schema is back
-- to the 0017 state.

DROP TABLE `rotom_note_templates`;
DELETE FROM `__drizzle_migrations` WHERE `hash` = 'b087c02b4b5fa39030cb517f6652dace24dc6cf75207182100f823d9176ef259';
