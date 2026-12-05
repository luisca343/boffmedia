import { configureNameResolver, type LocalizedNameKind } from "@boffmedia/tools-pokemon"

/**
 * Spanish names for the Pokémon tools' abilities and moves, taken from the
 * SmartRotom pokedex catalog. The package cannot import locale files, so this
 * registers a resolver with it. The ~100 KB of JSON is a separate chunk loaded
 * on first Spanish lookup; until it lands the tools show English and are told to
 * re-render (via `subscribe`) when it does. Items have no Spanish data yet and
 * stay English.
 */
type Table = Map<string, string>
let tables: Record<"ability" | "move", Table> | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function ensureLoaded() {
  if (tables || loading) return
  loading = Promise.all([
    import("../../locales/es/smartrotom/pokedex/abilities.json"),
    import("../../locales/es/smartrotom/pokedex/moves.json"),
  ])
    .then(([a, m]) => {
      const build = (src: Record<string, string>, prefix: string) => {
        const out: Table = new Map()
        for (const [key, value] of Object.entries(src)) {
          if (!key.startsWith(prefix) || key.endsWith("_description")) continue
          out.set(key.slice(prefix.length).replace(/_/g, "").toLowerCase(), value)
        }
        return out
      }
      tables = {
        ability: build((a.default as { pokedex: Record<string, string> }).pokedex, "ability_"),
        move: build((m.default as { pokedex: Record<string, string> }).pokedex, "attack_"),
      }
      listeners.forEach((l) => l())
    })
    .catch(() => {
      loading = null
    })
}

configureNameResolver({
  localizeName(kind: LocalizedNameKind, id: string, locale: string) {
    if (locale !== "es" || kind === "item") return undefined
    ensureLoaded()
    return tables?.[kind].get(id)
  },
  subscribe(cb) {
    listeners.add(cb)
    return () => {
      listeners.delete(cb)
    }
  },
})
