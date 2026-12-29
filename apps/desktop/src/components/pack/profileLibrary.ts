import type { PlayerChoices, PlayerProfileView } from "../../runtime"
import { groups, parseProfile, portable } from "./profileModel"

export const icons = ["◆", "✦", "☀", "☾", "♫", "♥", "⚡", "★"]
export const colors = ["#54C8A8", "#90ACFF", "#EFB55E", "#EE87AD", "#B396FF", "#76C9F0"]
export const libraryKey = "boffmedia.dev.profiles.v1"
export type Entry = {
  id: string
  name: string
  note: string
  icon: string
  color: string
  scope: string
  favorite: boolean
  primary: boolean
  trash: boolean
  choices: PlayerChoices
}
export type Library = {
  version: 1
  items: Entry[]
  locks: Record<string, string[]>
  history: Record<string, { time: number; choices: PlayerChoices }[]>
}
export function emptyLibrary(): Library {
  return { version: 1, items: [], locks: {}, history: {} }
}
const record = (o: unknown) => o && typeof o === "object" && !Array.isArray(o)
function validChoices(v: PlayerChoices) {
  return (
    record(v) &&
    Object.entries(v).every(
      ([k, s]) =>
        (portable.some((p) => p === k) || /^t-[a-z]{1,20}$/.test(k)) &&
        typeof s === "string" &&
        /^[a-z0-9-]{1,48}$/.test(s),
    )
  )
}
export function readLibrary(raw: string | null): Library {
  if (raw == null) return emptyLibrary()
  const b: Library = JSON.parse(raw)
  if (
    b?.version !== 1 ||
    !Array.isArray(b.items) ||
    !record(b.locks) ||
    !record(b.history) ||
    b.items.some(
      (p) =>
        !p ||
        ![p.name, p.id, p.note, p.scope].every((s) => typeof s === "string") ||
        !colors.includes(p.color) ||
        !icons.includes(p.icon) ||
        !validChoices(p.choices) ||
        ![p.favorite, p.primary, p.trash].every((x) => typeof x === "boolean"),
    ) ||
    Object.values(b.locks).some(
      (row) =>
        !Array.isArray(row) ||
        row.some(
          (k) =>
            !Object.values(groups)
              .flat()
              .some((id) => id === k),
        ),
    ) ||
    Object.values(b.history).some(
      (row) => !Array.isArray(row) || row.some((x) => !Number.isFinite(x.time) || !validChoices(x.choices)),
    )
  )
    throw Error("invalid")
  return b
}
export function saveEntry(book: Library, p: Entry): Library {
  const items = book.items
    .filter((x) => x.id !== p.id)
    .map((x) => (p.primary && x.scope === p.scope ? { ...x, primary: false } : x))
  return { ...book, items: [{ ...p, primary: p.primary && !p.trash }, ...items] }
}
export function available(book: Library, slug: string, trash = false) {
  return book.items
    .filter((x) => (x.scope === slug || x.scope === "*") && x.trash === trash)
    .sort(
      (a, b) =>
        Number(b.primary) - Number(a.primary) ||
        Number(b.scope === slug) - Number(a.scope === slug) ||
        Number(b.favorite) - Number(a.favorite),
    )
}
export function adapt(choices: PlayerChoices, view: PlayerProfileView) {
  const version = Object.keys(choices).some((k) => k.startsWith("t-")) ? 2 : 1
  try {
    return parseProfile(JSON.stringify({ version, choices }), view)
  } catch {
    return { choices: {}, skipped: Object.keys(choices).length }
  }
}
