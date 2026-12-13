import { Suspense } from "react"
import { Skeleton } from "../../../_components/boletin"
import { Publicar } from "../../../_components/despacho/Publicar"

// `?tab=` and `?id=` pick the tab and the open event, and reading the query string needs a Suspense boundary.
export default function PublicarPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Publicar />
    </Suspense>
  )
}
