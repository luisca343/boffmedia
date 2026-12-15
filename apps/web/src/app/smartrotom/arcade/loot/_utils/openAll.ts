/** Most boxes one press of Abrir todas opens: five stacked reels fit every size; press again for more. */
export const OPEN_ALL_MAX = 5

export interface OpenAllOptions<T> {
  /** Boxes of the picked kind the player owns right now. */
  owned: number
  /** One box open. Called strictly one at a time; `index` counts from 0. */
  openOne: (index: number) => Promise<T>
  /** Fired after each successful open with how many are done and how many are planned. */
  onProgress?: (done: number, total: number) => void
}

export interface OpenAllResult<T> {
  opened: T[]
  /** The first failure of any kind (including a 429); the loop stopped there. */
  error: unknown | null
}

/**
 * Abrir todas: opens `min(owned, OPEN_ALL_MAX)` boxes one after another through the
 * existing single-open request, and stops at the first error. Whatever was
 * opened before the failure is returned, so the summary can still list it.
 */
export async function runOpenAll<T>({ owned, openOne, onProgress }: OpenAllOptions<T>): Promise<OpenAllResult<T>> {
  const total = Math.min(Math.max(0, Math.floor(owned)), OPEN_ALL_MAX)
  const opened: T[] = []
  for (let i = 0; i < total; i++) {
    try {
      opened.push(await openOne(i))
    } catch (error) {
      return { opened, error }
    }
    onProgress?.(opened.length, total)
  }
  return { opened, error: null }
}
