import { redirect } from "next/navigation"

/** /despacho has no page of its own: the Bandeja is the way in. */
export default function DespachoIndex() {
  redirect("/smartrotom/gobierno/despacho/bandeja")
}
