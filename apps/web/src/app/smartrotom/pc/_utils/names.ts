/**
 * Spanish names for what the game server sends in English ("Fake Out",
 * "Lightning Rod", "MrMime"). The catalog is ~430 KB, so it is a lazy chunk fetched
 * only when the locale is es; in en nothing is requested. Keys are normalised to
 * lowercase alphanumerics on both sides: the payload says "Lightning Rod", the
 * catalog says ability_LightningRod.
 */
type Table = Map<string, string>
interface Tables {
  species: Table
  ability: Table
  move: Table
}

let tables: Tables | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

export const normaliseName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "")

type Catalog = { default: { pokedex: Record<string, string> } }

function build(src: Record<string, string>, prefix: string): Table {
  const out: Table = new Map()
  for (const [key, value] of Object.entries(src)) {
    if (!key.startsWith(prefix) || key.endsWith("_description")) continue
    out.set(normaliseName(key.slice(prefix.length)), value)
  }
  return out
}

/** Fetches the es tables once; safe to call on every render. */
export function loadEsNames(): Promise<void> {
  if (tables) return Promise.resolve()
  loading ??= Promise.all([
    import("../../../../../locales/es/smartrotom/pokedex/forms.json") as Promise<Catalog>,
    import("../../../../../locales/es/smartrotom/pokedex/abilities.json") as Promise<Catalog>,
    import("../../../../../locales/es/smartrotom/pokedex/moves.json") as Promise<Catalog>,
  ])
    .then(([f, a, m]) => {
      tables = {
        species: build(f.default.pokedex, "pixelmon_"),
        ability: build(a.default.pokedex, "ability_"),
        move: build(m.default.pokedex, "attack_"),
      }
      listeners.forEach((l) => l())
    })
    .catch(() => {
      loading = null // allow a retry on the next call; names stay English meanwhile
    })
  return loading
}

export const subscribeNames = (cb: () => void) => {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}
export const namesLoaded = () => tables !== null

const lookup = (kind: keyof Tables, name: string | undefined | null) =>
  name ? tables?.[kind].get(normaliseName(name)) : undefined

export const esSpecies = (name: string | undefined | null) => lookup("species", name)
export const esAbility = (name: string | undefined | null) => lookup("ability", name)
export const esMove = (name: string | undefined | null) => lookup("move", name)
