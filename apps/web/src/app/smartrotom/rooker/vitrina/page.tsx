import { redirect } from "next/navigation"

/**
 * The collection lives in the Pokédex. The old Vitrina column is only the way in now, so
 * a bookmark or a link written before the redesign lands where the collection is.
 */
export default function VitrinaRedirectPage() {
  redirect("/smartrotom/pokedex/entrada")
}
