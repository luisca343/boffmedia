"use client"

import { createLocalStore } from "./localStore"

export const LOOKS = ["rotom", "rojo", "grafito"] as const
export type Look = (typeof LOOKS)[number]

/** A stored value back to a look; anything else (wrong type, another case, a retired look) is Rotom orange. */
export function parseLook(raw: unknown): Look {
  return typeof raw === "string" && (LOOKS as readonly string[]).includes(raw) ? (raw as Look) : "rotom"
}

/** The player's Aspecto: Rotom Dex orange by default, Rojo Pokédex and Grafito y menta as options. Per browser. */
export const lookStore = createLocalStore<Look>("pk-dex:look", "rotom", parseLook)

export function useLook(): [Look, (look: Look) => void] {
  return [lookStore.use(), lookStore.set]
}
