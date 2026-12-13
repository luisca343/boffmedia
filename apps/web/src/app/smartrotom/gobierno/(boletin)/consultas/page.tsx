import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Consultas } from "../../_components/sede/Consultas"

// `?id=` selects a consulta, and reading the query string needs a Suspense boundary.
export default function ConsultasPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Consultas />
    </Suspense>
  )
}
