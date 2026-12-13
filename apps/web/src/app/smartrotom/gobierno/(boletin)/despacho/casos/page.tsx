import { Suspense } from "react"
import { Casos } from "../../../_components/despacho/Casos"
import { Skeleton } from "../../../_components/boletin"

// `?id=` selects a case, and reading the query string needs a Suspense boundary.
export default function CasosPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Casos />
    </Suspense>
  )
}
