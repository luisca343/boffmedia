import { SearchView } from "./_components/SearchView"

export default async function MewtubeSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>
}) {
  const { q } = await searchParams
  const raw = Array.isArray(q) ? q[0] : q
  // 1 to 100 characters; anything else is the start state, not an error.
  const query = (raw ?? "").trim().slice(0, 100)
  return <SearchView q={query} />
}
