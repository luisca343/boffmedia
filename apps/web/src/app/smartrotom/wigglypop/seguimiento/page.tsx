import { redirect } from "next/navigation"

/** Old watchlist page: it is now Guardados. */
export default function WatchlistRedirect() {
  redirect("/smartrotom/wigglypop/guardados")
}
