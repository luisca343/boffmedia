import { redirect } from "next/navigation"
import { MEWTUBE_BASE } from "../_utils/youtube"

/** The old Historial now lives in the Biblioteca (D-50). */
export default function MewtubeHistoryPage() {
  redirect(`${MEWTUBE_BASE}/library?tab=history`)
}
