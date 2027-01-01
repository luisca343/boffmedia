import type { OwnedApp } from "./useOwnedApps"

export type Card = Pick<OwnedApp, "id" | "name" | "url" | "clave"> & { es: string; en: string }

export function occupied(rows: OwnedApp[]) {
  const slots = new Set<number>()
  for (const app of rows) {
    for (const slot of app.occupiedSlots ?? []) if (Number.isInteger(slot) && slot >= 0 && slot < 48) slots.add(slot)
    if (app.installed && app.slot != null && Number.isInteger(app.slot) && app.slot >= 0 && app.slot < 48)
      slots.add(app.slot)
  }
  return slots
}

export function storeInstalled(rows: OwnedApp[]) {
  return rows.some((app) => app.clave === "rotomstore" && app.url === "rotomstore" && !!app.installed)
}

// Keep newly installed apps in their original section for this visit only.
export function splitStore(rows: OwnedApp[], cards: Card[], started: Set<number>) {
  const apps = new Map(rows.map((a) => [a.id, a]))
  const downloads = cards.flatMap((card) => {
    const current = apps.get(card.id)
    if (current && !started.has(card.id)) return []
    if (current && (current.url !== card.url || current.clave !== card.clave)) return []
    return [{ card, app: current ?? { ...card, essential: false, installed: 0, slot: null } }]
  })
  const ids = new Set(downloads.map((d) => d.card.id))
  return { downloads, owned: rows.filter((a) => !ids.has(a.id)) }
}
