import { Suspense } from "react"
import { Skeleton } from "../../_components/boletin"
import { Normativa } from "../../_components/sede/Normativa"

// `?t=` / `?a=` select a title or an article, and reading the query string needs a Suspense boundary.
export default function NormativaPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Normativa />
    </Suspense>
  )
}
