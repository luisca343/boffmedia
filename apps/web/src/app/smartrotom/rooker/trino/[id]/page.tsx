import { redirect } from "next/navigation"

/**
 * A trino's share link. The thread lives in the reading pane now (`?p=t:<id>` over the
 * nido), so the old page is only the way in: notification rows, shared links and
 * bookmarks written before the redesign all land on the pane. An id that is not a
 * plain positive number goes to the nido.
 */
export default async function TrinoRedirectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(/^[1-9][0-9]{0,9}$/.test(id) ? `/smartrotom/rooker?p=t:${id}` : "/smartrotom/rooker")
}
