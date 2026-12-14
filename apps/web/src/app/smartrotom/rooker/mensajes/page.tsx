import { redirect } from "next/navigation"

/**
 * Rooker has no inbox of its own: ChatApp is the server's messenger. The old Mensajes
 * column is only the way in now, so a bookmark or a link written before the redesign
 * lands in ChatApp.
 */
export default function MensajesRedirectPage() {
  redirect("/smartrotom/chatapp")
}
