import { Suspense } from "react"
import { Skeleton } from "../../../_components/boletin"
import { Poblacion } from "../../../_components/despacho/Poblacion"

// `?tab=` picks Registro or Oficiales and `?id=` the open person, and reading the query string needs a Suspense boundary.
export default function PoblacionPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Poblacion />
    </Suspense>
  )
}
