import { CreateMessageDto } from "@boffmedia/shared";
import type { MeetAnswers } from "@boffmedia/shared";
import type { Outgoing } from "./payloads";

export type { MeetAnswers };
export type MeetAnswer = "yes" | "no";

export interface MeetPlace {
  name: string;
  x: number;
  y: number;
  z: number;
  dimension: string;
}

/** The stored body of a «Quedada» message. */
export interface MeetData {
  title: string;
  /** ISO instant. */
  startsAt: string;
  place: MeetPlace;
}

export const MEET_TEXT_MAX = 80;
const OVERWORLD = "minecraft:overworld";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** The body of a meet row, or null when it does not parse or is incomplete (never shown raw). */
export function parseMeet(content: string): MeetData | null {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<MeetData> & { place?: Partial<MeetPlace> };
  const p = r.place;
  if (typeof r.title !== "string" || !r.title.trim() || typeof r.startsAt !== "string" || Number.isNaN(Date.parse(r.startsAt))) return null;
  if (!p || typeof p.name !== "string" || !p.name.trim() || !isNum(p.x) || !isNum(p.y) || !isNum(p.z)) return null;
  return { title: r.title, startsAt: r.startsAt, place: { name: p.name, x: p.x, y: p.y, z: p.z, dimension: p.dimension || OVERWORLD } };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** «YYYY-MM-DD» in the local calendar (what `<input type="date">` holds). */
export const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Today and the next days, as local dates: the day pills and their date inputs agree on this format. */
export function dayOptions(now: Date, count: number): string[] {
  return Array.from({ length: count }, (_, i) => localDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)));
}

/** Local date + time inputs to an ISO instant, or null when either is missing or invalid. */
export function startsAtIso(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Whole calendar days from `now` to `at` (0 today, 1 tomorrow, negative in the past). */
export function dayOffset(at: Date, now: Date): number {
  const a = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86_400_000);
}

export interface MeetDraft {
  title: string;
  date: string;
  time: string;
  place: MeetPlace | null;
}

/** The message to send, or null while the plan, the moment or the place is missing. */
export function buildMeet(d: MeetDraft): Outgoing | null {
  const title = d.title.trim();
  const startsAt = startsAtIso(d.date, d.time);
  if (!title || title.length > MEET_TEXT_MAX || !startsAt || !d.place) return null;
  const name = d.place.name.trim().slice(0, MEET_TEXT_MAX);
  if (!name) return null;
  const body = JSON.stringify({ title, startsAt, place: { name, x: d.place.x, y: d.place.y, z: d.place.z, dimension: d.place.dimension || OVERWORLD } });
  return { type: "meet", apiType: CreateMessageDto.type.MEET, content: body, message: body };
}

/** The viewer's answer in a meet, or null. */
export function myAnswer(a: MeetAnswers | undefined, uuid: string): MeetAnswer | null {
  if (a?.yes.includes(uuid)) return "yes";
  if (a?.no.includes(uuid)) return "no";
  return null;
}

/** What a press sends: the same answer again clears it, the other one switches. */
export const nextAnswer = (current: MeetAnswer | null, pressed: MeetAnswer): MeetAnswer | null => (current === pressed ? null : pressed);

/** Answers after `uuid` answers (null clears). Pure, order of the others kept. */
export function withAnswer(a: MeetAnswers | undefined, uuid: string, answer: MeetAnswer | null): MeetAnswers {
  const yes = (a?.yes ?? []).filter((u) => u !== uuid);
  const no = (a?.no ?? []).filter((u) => u !== uuid);
  if (answer === "yes") yes.push(uuid);
  if (answer === "no") no.push(uuid);
  return { yes, no };
}

/** Counts for «2 van · 1 no puede»: a zero part is left out. */
export function countParts(a: MeetAnswers | undefined): { yes: number; no: number } {
  return { yes: a?.yes.length ?? 0, no: a?.no.length ?? 0 };
}
