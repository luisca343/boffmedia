import { LibraryView } from "./_components/LibraryView"
import { parseLibraryTab } from "./_components/LibraryTabs"

/** Biblioteca. `?tab=later|liked|following|history`; anything else is the Resumen. */
export default async function MewtubeLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  const { tab } = await searchParams
  return <LibraryView tab={parseLibraryTab(tab)} />
}
