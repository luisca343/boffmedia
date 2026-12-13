import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { SeBusca } from "../../_components/sede/SeBusca"

// `?id=` selects an order (a notice links to it), and reading the query string needs a Suspense boundary.
export default function SeBuscaPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <SeBusca />
    </Suspense>
  )
}
