/** "Nuevo": captured after the player's last visit. Pure, so the rules are testable. */

/** The feature exists only when the mod sends a capture time for at least one Pokémon. */
export const hasCaptureTimes = (mons: ReadonlyArray<{ pokemon: { capturedAt?: number } }>): boolean =>
  mons.some((m) => typeof m.pokemon.capturedAt === "number")

/** Strictly after the last visit. No last visit or no capture time means not new. */
export const isNuevo = (capturedAt: number | undefined, lastVisit: number | null): boolean =>
  typeof capturedAt === "number" && lastVisit !== null && capturedAt > lastVisit
