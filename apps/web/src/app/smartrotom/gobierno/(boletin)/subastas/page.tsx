import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Subastas } from "../../_components/sede/Subastas"

// `?id=` selects an auction (a notice links to it), and reading the query string needs a Suspense boundary.
export default function SubastasPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Subastas />
    </Suspense>
  )
}
