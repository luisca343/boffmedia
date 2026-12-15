import { redirect } from "next/navigation"

/** Old cart page: the Cesta is now a slide-over on the market, opened by `?cesta=1`. */
export default function CartRedirect() {
  redirect("/smartrotom/wigglypop?cesta=1")
}
