/** One window of the vitrina: collected, today's, or still to come. */
export type WindowState = "ok" | "hoy" | "pend"

export interface WeekWindow {
  day: number
  state: WindowState
  /**
   * Marks tomorrow's window once today's prize is collected ("Mañana"). It never marks the
   * wrap-around: after day 7 the cycle restarts and the vitrina says so on its own.
   */
  next: boolean
}

/**
 * State of one window given the streak's current day. Signed out, nothing is collected
 * and nothing is today's: all seven are pending.
 */
export function windowState(
  day: number,
  currentDay: number,
  claimedToday: boolean,
  signedIn: boolean,
): WindowState {
  if (!signedIn) return "pend"
  if (day < currentDay) return "ok"
  if (day === currentDay) return claimedToday ? "ok" : "hoy"
  return "pend"
}

/** The seven windows, in order, with the next-day marker for the collected state. */
export function weekWindows(
  totalDays: number,
  currentDay: number,
  claimedToday: boolean,
  signedIn: boolean,
): WeekWindow[] {
  const nextDay = (currentDay % totalDays) + 1
  return Array.from({ length: totalDays }, (_, i) => {
    const day = i + 1
    return {
      day,
      state: windowState(day, currentDay, claimedToday, signedIn),
      next: signedIn && claimedToday && day === nextDay && day > currentDay,
    }
  })
}
