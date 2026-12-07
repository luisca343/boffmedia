import { redirect } from "next/navigation"
import { Home } from "./_components/Home"
import { MEWTUBE_BASE } from "./_utils/youtube"

/**
 * Home. The old `?q=` search parameter keeps working: it redirects to the
 * search screen with the same parameter.
 */
export default async function MewtubePage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams
  const query = (Array.isArray(q) ? q[0] : q)?.trim()
  if (query) redirect(`${MEWTUBE_BASE}/search?q=${encodeURIComponent(query.slice(0, 100))}`)
  return <Home />
}
