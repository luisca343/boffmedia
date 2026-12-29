import type { PlayerChoices, PlayerProfileView } from "../../runtime"
import { portable } from "./profileModel"

/** The four choices a player recognises a profile by, most telling first. */
const headline = ["rendimiento", "video", "ambiente", "sonido", "camara"]

/** Category a choice belongs to: fine controls count as part of their preset. */
export function categoryOf(key: string, view: PlayerProfileView) {
  return view.tuning?.[key]?.group ?? key
}

export function categoriesOf(choices: PlayerChoices, view: PlayerProfileView) {
  return [...new Set(Object.keys(choices).map((key) => categoryOf(key, view)))]
}

/** Up to three values that describe a profile, plus how many categories are left. */
export function summarize(choices: PlayerChoices, view: PlayerProfileView) {
  const all = categoriesOf(choices, view)
  const order = [...headline, ...portable.filter((key) => !headline.includes(key))]
  const shown = order.filter((key) => choices[key] && all.includes(key)).slice(0, 3)
  return { shown, rest: all.length - shown.length }
}

export type ChangeGroup = { key: string; changed: boolean; fine: string[] }

/** Changes as the player set them up: each category followed by its fine controls. */
export function groupChanges(changes: PlayerChoices, view: PlayerProfileView): ChangeGroup[] {
  return categoriesOf(changes, view).map((key) => ({
    key,
    changed: changes[key] !== undefined,
    fine: Object.keys(changes).filter((id) => id !== key && categoryOf(id, view) === key),
  }))
}
