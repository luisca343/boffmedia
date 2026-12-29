import { BadRequestException } from '@nestjs/common';
import { BSIM_FORMATS, validateTeam } from '@boffmedia/battle-core';
import { Dex, type PokemonSet } from '@pkmn/sim';
import type { TeamsheetMonDto } from './dto/teamsheet.dto';

const key = (value?: string) =>
  value
    ?.normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '') ?? '';
export const regulations = BSIM_FORMATS.filter(
  (f) => f.kind === 'team' && f.id.includes('vgc'),
).map(({ id, label }) => ({ id, label }));

// Fields available on an open team sheet. Do not invent private spreads.
export function sheetProblems(
  mons: TeamsheetMonDto[],
  vgc: boolean,
  advisory = false,
) {
  const problems: string[] = [];
  if (mons.length > 6 || (vgc && mons.length < 4))
    problems.push('VGC requires four to six Pokémon');
  const slots = new Set<number>(),
    species = new Set<string>(),
    items = new Set<string>();
  for (const [i, m] of mons.entries()) {
    const slot = m?.slot ?? i + 1;
    if (!Number.isInteger(slot) || slot < 1 || slot > 6 || slots.has(slot))
      problems.push('Invalid or duplicate slot ' + slot);
    slots.add(slot);
    if (!m || typeof m.name !== 'string' || !key(m.name)) {
      problems.push('Missing species in slot ' + slot);
      continue;
    }
    const moves = Array.isArray(m.moves)
      ? m.moves.map((x) => (typeof x === 'string' ? key(x) : ''))
      : [];
    if (
      !moves.length ||
      moves.length > 4 ||
      moves.includes('') ||
      (!advisory && new Set(moves).size !== moves.length)
    )
      problems.push('Invalid or duplicate moves in slot ' + slot);
    if (!vgc) continue;
    if (advisory && !m.ability?.trim())
      problems.push('Missing ability in slot ' + slot);
    const mon = Dex.species.get(m.name.trim());
    if (!mon.exists || mon.num <= 0 || (m.dex != null && mon.num !== m.dex))
      problems.push('Unknown or mismatched species in slot ' + slot);
    const id = String(mon.num);
    if (!advisory && species.has(id))
      problems.push('Duplicate species in slot ' + slot);
    species.add(id);
    const item = typeof m.item === 'string' ? key(m.item) : '';
    if (!advisory && item && items.has(item))
      problems.push('Duplicate item in slot ' + slot);
    if (item) items.add(item);
  }
  return problems;
}

export function previewVgc(format: string, mons: TeamsheetMonDto[]) {
  if (!regulations.some((f) => f.id === format))
    throw new BadRequestException('Unsupported VGC regulation');
  const problems = sheetProblems(mons, true);
  if (problems.length) return { ok: false, problems };
  const team = mons.map(
    (m) =>
      ({
        name: m.name.trim(),
        species: m.name.trim(),
        item: m.item?.trim() || '',
        ability: m.ability?.trim() || '',
        moves: m.moves.map((move) => move.trim()),
        teraType: m.tera?.trim() || undefined,
        level: 50,
        // The simulator warns on a completely empty EV spread. Its single
        // EV sentinel is only for the preview and is never persisted.
        evs: { hp: 1, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      }) as PokemonSet,
  );
  return validateTeam(format, team);
}
