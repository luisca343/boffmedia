import { Suspense } from "react"
import { SearchView, type SearchType } from "./_components/SearchView"

const TYPES: SearchType[] = ["live", "channels", "categories"]

export default async function MewtwitchSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; type?: string | string[] }>
}) {
  const { q, type } = await searchParams
  const raw = Array.isArray(q) ? q[0] : q
  const rawType = Array.isArray(type) ? type[0] : type
  // 1 to 100 characters; anything else is the start state, not an error.
  const query = (raw ?? "").trim().slice(0, 100)
  const kind = TYPES.find((t) => t === rawType) ?? "all"
  return (
    <Suspense fallback={null}>
      <SearchView q={query} type={kind} />
    </Suspense>
  )
}
