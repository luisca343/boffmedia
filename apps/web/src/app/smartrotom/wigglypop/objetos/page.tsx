import { redirect } from "next/navigation"

/** Old items page: the market's «Objetos» tab. */
export default function ItemsRedirect() {
  redirect("/smartrotom/wigglypop?tipo=objeto")
}
