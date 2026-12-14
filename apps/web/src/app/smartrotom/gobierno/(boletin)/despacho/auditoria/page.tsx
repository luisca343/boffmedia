import { Suspense } from "react"
import { Auditoria } from "../../../_components/despacho/Auditoria"
import { Skeleton } from "../../../_components/boletin"

// `?tab=` selects Registro or En vivo, and reading the query string needs a Suspense boundary.
export default function AuditoriaPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Auditoria />
    </Suspense>
  )
}
