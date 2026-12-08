export type DayState = "claimed" | "today" | "locked"
export type WeekTileState = "claimed" | "today" | "pending"

/** State of one day of the banner given the streak's current day. */
export const dayState = (day: number, currentDay: number, claimedToday: boolean): DayState => {
  if (day < currentDay) return "claimed"
  if (day === currentDay) return claimedToday ? "claimed" : "today"
  return "locked"
}

/** Same thing in the words the tile shows: a locked day reads as pending. */
export const weekTileState = (
  day: number,
  currentDay: number,
  claimedToday: boolean,
): WeekTileState => {
  const state = dayState(day, currentDay, claimedToday)
  return state === "locked" ? "pending" : state
}

/** i18n key (under `arcade`) of the visually hidden state text for a tile. */
export const srKey = (state: WeekTileState): `week.${WeekTileState}` => `week.${state}`
