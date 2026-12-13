import { Suspense } from "react"
import { Bandeja } from "../../../_components/despacho/Bandeja"
import { Skeleton } from "../../../_components/boletin"

// `?id=` selects a case, and reading the query string needs a Suspense boundary.
export default function BandejaPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Bandeja />
    </Suspense>
  )
}
