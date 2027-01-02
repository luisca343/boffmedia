import { redirect } from "next/navigation"

/** The garage lives in Movilidad. The address stays for the tiles and links that still name it. */
export default function GarajePage() {
  redirect("/smartrotom/movilidad?seccion=vehiculos")
}
