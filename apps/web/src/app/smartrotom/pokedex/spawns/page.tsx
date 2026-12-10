import { redirect } from "next/navigation"

/**
 * Nearby spawns moved into Inicio («Cerca de ti»). Old links keep working: `?fav=1` opens it on
 * the Siguiendo filter.
 */
export default async function SpawnsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { fav } = await searchParams
  redirect(`/smartrotom/pokedex${fav === "1" ? "?fav=1" : ""}`)
}
