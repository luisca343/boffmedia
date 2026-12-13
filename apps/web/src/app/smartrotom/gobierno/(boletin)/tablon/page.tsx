import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Tablon } from "../../_components/sede/Tablon"

// `?id=` selects a notice, and reading the query string needs a Suspense boundary.
export default function TablonPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Tablon />
    </Suspense>
  )
}
