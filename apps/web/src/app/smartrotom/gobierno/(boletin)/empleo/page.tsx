import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Empleo } from "../../_components/empleo/Empleo"

// `?ver=` picks the tab and `?id=` a record, and reading the query string needs a Suspense boundary.
export default function EmpleoPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Empleo />
    </Suspense>
  )
}
