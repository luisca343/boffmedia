import { redirect } from "next/navigation"

/** Work is taken in Gobierno and followed in Movilidad. The address stays for the tiles and links that still name it. */
export default function TrabajosPage() {
  redirect("/smartrotom/gobierno/empleo")
}
