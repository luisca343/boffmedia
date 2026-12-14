import { Suspense } from "react"
import { Skeleton } from "../../../_components/boletin"
import { Skins } from "../../../_components/administracion/Skins"

// `?skin=` picks the open skin, and reading the query string needs a Suspense boundary.
export default function SkinsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Skins />
    </Suspense>
  )
}
