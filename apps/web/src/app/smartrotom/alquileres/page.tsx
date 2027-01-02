import { redirect } from "next/navigation"

/** Rentals live in Movilidad. The address stays for the tiles and links that still name it. */
export default function AlquileresPage() {
  redirect("/smartrotom/movilidad?seccion=conseguir&ver=alquiler")
}
