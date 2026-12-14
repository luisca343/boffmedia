import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Mapa } from "../../_components/sede/Mapa"

// `?id=` selects a plot (a notice links to it), and reading the query string needs a Suspense boundary.
export default function MapaPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Mapa />
    </Suspense>
  )
}
