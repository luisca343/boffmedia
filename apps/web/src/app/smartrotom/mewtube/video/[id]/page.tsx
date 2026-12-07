import { Suspense } from "react"
import { Watch } from "../_components/Watch"

export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense fallback={null}>
      <Watch id={id} />
    </Suspense>
  )
}
