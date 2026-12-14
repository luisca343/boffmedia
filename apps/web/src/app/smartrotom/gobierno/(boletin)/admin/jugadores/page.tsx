import { Suspense } from "react"
import { Skeleton } from "../../../_components/boletin"
import { Jugadores } from "../../../_components/administracion/Jugadores"

// `?id=` picks the player and `?tab=` the tab, and reading the query string needs a Suspense boundary.
export default function JugadoresPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Jugadores />
    </Suspense>
  )
}
