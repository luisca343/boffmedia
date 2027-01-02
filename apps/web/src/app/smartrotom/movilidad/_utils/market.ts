import { splitBay } from "@/app/smartrotom/garaje/_utils/service"

/** What the city keeps of a sale: one part in twenty, rounded down, as the server works it out. */
export const commission = (price: number): number => Math.floor(price / 20)

/** A price the server takes: whole, above zero and without a sign. Anything else is not a price yet. */
export function readPrice(text: string): number | null {
  const clean = text.trim()
  const price = Number(clean)
  return /^[1-9][0-9]*$/.test(clean) && Number.isSafeInteger(price) ? price : null
}

/** «puerto/a» as the player reads it: «Puerto · A». */
export function bayName(id: string): string {
  const { name, bay } = splitBay(id)
  return bay ? `${name} · ${bay}` : name
}
