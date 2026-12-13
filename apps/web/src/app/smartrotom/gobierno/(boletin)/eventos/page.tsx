import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Eventos } from "../../_components/sede/Eventos"

// `?id=` selects an event (a notice links to it), and reading the query string needs a Suspense boundary.
export default function EventosPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Eventos />
    </Suspense>
  )
}
