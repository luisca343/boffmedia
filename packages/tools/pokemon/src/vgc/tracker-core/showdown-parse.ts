import type { PresetSlot } from './types';
import { toID } from '@boffmedia/pokemon-identity';

function toSpeciesId(name: string): string {
  return toID(name);
}

export function parseShowdownPaste(paste: string): PresetSlot[] {
  const blocks = paste.trim().split(/\n\s*\n/).filter(Boolean);
  const slots: PresetSlot[] = [];

  blocks.slice(0, 6).forEach((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return;

    // First line: "Nickname (Species) @ Item"  or  "Species @ Item"  or  "Species"
    const firstLine = lines[0];
    const atIdx = firstLine.indexOf(' @ ');
    const withItem = atIdx !== -1 ? firstLine.slice(0, atIdx) : firstLine;
    const item = atIdx !== -1 ? firstLine.slice(atIdx + 3).trim() : undefined;

    // Strip trailing gender marker — "(F)" or "(M)" are not species names.
    const withItemNoGender = withItem.replace(/\s*\([FM]\)\s*$/, '').trim();

    let speciesName: string;
    let nickname: string | undefined;
    const nicknameMatch = withItemNoGender.match(/^(.+?)\s*\((.+?)\)$/);
    if (nicknameMatch) {
      nickname = nicknameMatch[1].trim();
      speciesName = nicknameMatch[2].trim();
    } else {
      speciesName = withItemNoGender;
    }

    let ability: string | undefined;
    let nature: string | undefined;
    let teraType: string | undefined;
    const moves: string[] = [];

    for (const line of lines.slice(1)) {
      if (line.startsWith('Ability:')) {
        ability = line.slice(8).trim();
      } else if (line.startsWith('Tera Type:')) {
        teraType = line.slice(10).trim();
      } else if (line.endsWith(' Nature')) {
        nature = line.slice(0, -7).trim();
      } else if (line.startsWith('- ')) {
        moves.push(line.slice(2).trim());
      }
    }

    slots.push({
      slotIndex: idx as PresetSlot['slotIndex'],
      speciesId: toSpeciesId(speciesName),
      speciesName,
      nickname,
      item,
      ability,
      moves,
      nature,
      teraType,
    });
  });

  return slots;
}

export function isValidPaste(paste: string): boolean {
  return parseShowdownPaste(paste).length > 0;
}

/** Preserve original line numbers for corrections. The tracker keeps its six-slot API. */
export function inspectTeamsheet(text: string) {
  const issues: { line: number; reason: 'extraMon' | 'extraMove' | 'unknownLine' }[] = [];
  const starts: number[] = [];
  let header = true, moves = 0;
  let fields = new Set<string>();
  text.split('\n').forEach((raw, index) => {
    const line = raw.trim();
    if (!line) { header = true; return; }
    if (header) {
      header = false;
      starts.push(index + 1);
      fields = new Set();
      moves = 0;
      if (starts.length > 6) issues.push({line:index+1,reason:'extraMon'});
      else if (/^(-|Ability:|Tera Type:|EVs:|IVs:)/.test(line) || / @$/.test(line)) issues.push({line:index+1,reason:'unknownLine'});
      return;
    }
    if (line.startsWith('- ')) {
      if (++moves > 4) issues.push({line:index+1,reason:'extraMove'});
      return;
    }
    if (/^(EVs|IVs|Level|Shiny|Happiness|Gender|Dynamax Level|Gigantamax):\s*\S/.test(line) || /^\w+ Nature$/.test(line)) return;
    const field = line.match(/^(Ability|Tera Type):\s*\S/)?.[1];
    if (!field || fields.has(field)) issues.push({line:index+1,reason:'unknownLine'});
    else fields.add(field);
  });
  return { slots: parseShowdownPaste(text), starts, issues };
}
