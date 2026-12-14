import { Suspense } from "react"
import { Skeleton } from "../../../_components/boletin"
import { Catastro } from "../../../_components/despacho/Catastro"

// `?tab=` picks the tab and `?id=` the open plot, and reading the query string needs a Suspense boundary.
export default function CatastroPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Catastro />
    </Suspense>
  )
}
