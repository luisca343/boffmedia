import { redirect } from "next/navigation"

/** The GPS is the front page of Movilidad. The address stays for the tiles and links that still name it. */
export default function GpsPage() {
  redirect("/smartrotom/movilidad")
}
