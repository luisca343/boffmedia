import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Registro } from "../../_components/sede/Registro"

// `?id=` selects a person (a case, an owner name or a notice links to it), and reading the query string needs a Suspense boundary.
export default function RegistroPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Registro />
    </Suspense>
  )
}
