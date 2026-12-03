import { redirect } from "next/navigation"

/**
 * Colección merged into the Pokémon index (the living dex is that screen now). Old links keep
 * working: the region or type they pointed at carries over.
 */
export default async function CollectionPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const next = new URLSearchParams()
  for (const key of ["gen", "type"]) {
    const value = params[key]
    if (typeof value === "string" && value) next.set(key, value)
  }
  const qs = next.toString()
  redirect(`/smartrotom/pokedex/entrada${qs ? `?${qs}` : ""}`)
}
