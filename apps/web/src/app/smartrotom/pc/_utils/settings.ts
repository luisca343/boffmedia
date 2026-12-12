/**
 * Per-device PC settings, kept in localStorage like the box meta. Account sync
 * replaces the source of truth later; this stays as the offline cache.
 */
const KEY = "smartrotom-pc-settings-v1"

export interface PcSettings {
  /** Show gender and held-item marks on the tiles. */
  tileMarks: boolean
}

export const DEFAULT_SETTINGS: PcSettings = { tileMarks: true }

export function loadSettings(): PcSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return DEFAULT_SETTINGS
    const { tileMarks } = parsed as Partial<PcSettings>
    return { tileMarks: typeof tileMarks === "boolean" ? tileMarks : DEFAULT_SETTINGS.tileMarks }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: PcSettings): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // A full or blocked localStorage costs a preference, not the app.
  }
}
