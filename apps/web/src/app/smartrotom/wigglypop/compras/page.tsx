import { redirect } from "next/navigation"

/** Old «Mis compras»: purchases are now deals. */
export default function PurchasesRedirect() {
  redirect("/smartrotom/wigglypop/tratos")
}
