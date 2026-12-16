import { CreateMessageDto } from "@boffmedia/shared";
import type { Outgoing } from "./payloads";

/** The stored body of a «ficha» message: a snapshot the server took when it was sent. */
export interface PokeData {
  dex: number;
  species: string;
  form: string;
  palette: string;
  /** The nickname; the game fills in the species name when there is none. */
  name: string;
  level: number;
  nature: string;
  ability: string;
  item: string;
  /** At most four, only the real ones. */
  moves: string[];
  ownerUuid: string;
}

/** What the player picks in the tray, and what the server is asked to read (0-based). */
export type PokePick = { source: "team"; slot: number } | { source: "pc"; slot: number; box: number };

export const TEAM_SIZE = 6;
const MOVES_MAX = 4;
/** Pixelmon sends this for an empty hand. */
const NO_ITEM = ["", "item.minecraft.air", "minecraft:air"];

const str = (v: unknown) => (typeof v === "string" ? v : "");
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** The snapshot of a poke row, or null when it does not parse or is incomplete (never shown raw). */
export function parsePoke(content: string): PokeData | null {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!isNum(r.dex) || !str(r.species).trim() || !isNum(r.level) || !str(r.ownerUuid)) return null;
  const moves = Array.isArray(r.moves) ? r.moves.filter((m): m is string => typeof m === "string" && m.trim() !== "").slice(0, MOVES_MAX) : [];
  return {
    dex: r.dex,
    species: str(r.species),
    form: str(r.form),
    palette: str(r.palette),
    name: str(r.name),
    level: r.level,
    nature: str(r.nature),
    ability: str(r.ability),
    item: str(r.item),
    moves,
    ownerUuid: str(r.ownerUuid),
  };
}

/** The optimistic row of a ficha: it does not pretend to know the snapshot until the server row replaces it. */
export const POKE_PENDING = JSON.stringify({ pending: true });

export function isPokePending(content: string): boolean {
  try {
    const raw = JSON.parse(content) as { pending?: unknown } | null;
    return raw?.pending === true;
  } catch {
    return false;
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The nickname when there is one, the species otherwise. */
export const pokeName = (d: { name?: string; species: string }) => (d.name?.trim() && norm(d.name) !== norm(d.species) ? d.name : d.species);

export const isShinyPalette = (palette: string | undefined) => palette === "shiny";

export const hasHeldItem = (item: string | undefined) => !NO_ITEM.includes(item ?? "");

/** The message to send for a pick. The body is only where to read it: the server takes the snapshot. */
export function buildPoke(pick: PokePick): Outgoing {
  const body = pick.source === "team" ? { source: "team", slot: pick.slot } : { source: "pc", slot: pick.slot, box: pick.box };
  return { type: "poke", apiType: CreateMessageDto.type.POKE, content: POKE_PENDING, message: JSON.stringify(body) };
}

/** What the tray needs of a Pokémon on either list. */
export interface TrayMon {
  dex: number;
  species: string;
  name?: string;
  level: number;
  form?: string;
  palette?: string;
}

const isMon = (m: unknown): m is TrayMon => !!m && typeof m === "object" && isNum((m as TrayMon).dex) && typeof (m as TrayMon).species === "string";

/** The six party slots: a slot with no Pokémon is null (and not pickable). */
export function teamSlots<T>(team: readonly (T | null | undefined)[] | null | undefined): (T | null)[] {
  return Array.from({ length: TEAM_SIZE }, (_, i) => (isMon(team?.[i]) ? (team![i] as T) : null));
}

export interface PcEntry<T = TrayMon> {
  pokemon: T | null;
  box: number;
  index: number;
}

/** Box numbers (0-based) that hold at least one Pokémon, ascending. */
export function filledBoxes(entries: readonly PcEntry[] | null | undefined): number[] {
  const set = new Set<number>();
  for (const e of entries ?? []) if (isMon(e?.pokemon) && isNum(e.box)) set.add(e.box);
  return [...set].sort((a, b) => a - b);
}

/** The pickable entries of one box, by slot. */
export function boxEntries<T extends PcEntry>(entries: readonly T[] | null | undefined, box: number): T[] {
  return (entries ?? []).filter((e) => e.box === box && isMon(e.pokemon) && isNum(e.index)).sort((a, b) => a.index - b.index);
}

/** The box to show: the current one when it still has Pokémon, otherwise the first that does. */
export const activeBox = (boxes: readonly number[], current: number | null): number | null =>
  current != null && boxes.includes(current) ? current : (boxes[0] ?? null);

/** The neighbour box in the list (wraps), or the same one when it is the only one. */
export function stepBox(boxes: readonly number[], current: number, dir: 1 | -1): number {
  const i = boxes.indexOf(current);
  if (i < 0 || boxes.length === 0) return boxes[0] ?? current;
  return boxes[(i + dir + boxes.length) % boxes.length];
}

interface SpeciesForms {
  forms?: { name?: string; types?: string[] }[];
}

/** Types from the species table: the form named like the Pokémon's, the first one otherwise. */
export function typesFor(d: { dex: number; form?: string }, speciesByDex: Record<number, SpeciesForms> | undefined): string[] {
  const forms = speciesByDex?.[d.dex]?.forms;
  if (!forms?.length) return [];
  const form = forms.find((f) => f.name?.toLowerCase() === (d.form ?? "").toLowerCase()) ?? forms[0];
  return (form?.types ?? []).filter(Boolean).map((t) => t.toLowerCase());
}
