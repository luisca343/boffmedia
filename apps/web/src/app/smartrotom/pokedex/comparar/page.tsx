import { Suspense } from "react"
import { CompareView } from "./_components/CompareView"

export default function CompararPage() {
  return (
    <Suspense fallback={null}>
      <CompareView />
    </Suspense>
  )
}
