import { redirect } from "next/navigation"

/** Old listing page: the listing now opens in the market's side panel. */
export default async function ListingRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const n = Number(id)
  redirect(Number.isInteger(n) && n > 0 ? `/smartrotom/wigglypop?anuncio=${n}` : "/smartrotom/wigglypop")
}
