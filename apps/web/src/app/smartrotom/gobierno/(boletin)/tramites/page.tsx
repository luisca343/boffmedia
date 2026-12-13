import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Tramites } from "../../_components/sede/Tramites"

// `?id=` selects a record, and reading the query string needs a Suspense boundary.
export default function TramitesPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Tramites />
    </Suspense>
  )
}
