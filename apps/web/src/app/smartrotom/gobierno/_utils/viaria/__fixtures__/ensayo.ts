import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { Network } from "../../../_types/viaria"

/**
 * The test network: the prototype's topology (Tulipán → Villa Oeste, a hidden roundabout, Puerto and
 * Faro) kept in ensayo.json. A fresh copy on every call, because the reducers are pure and tests must
 * never share state. It is not real data and is not the showcase sample.
 */
export function ensayo(): Network {
  return JSON.parse(readFileSync(join(__dirname, "ensayo.json"), "utf8")) as Network
}

/**
 * The fixture carries no inventory: the tests that need items and signs add a small, fixed set, kept in
 * inventario.json so its labels never live in code.
 */
export function inventory(): Network {
  const net = ensayo()
  const extra = JSON.parse(readFileSync(join(__dirname, "inventario.json"), "utf8")) as Pick<Network, "signs" | "assets">
  return { ...net, signs: extra.signs, assets: extra.assets }
}
