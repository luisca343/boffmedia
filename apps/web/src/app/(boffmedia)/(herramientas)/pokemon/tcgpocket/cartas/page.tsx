import { Suspense } from "react"
import { TcgpApp } from "../_components/TcgpApp"

export default function TcgpCartasPage() {
  return (
    <Suspense>
      <TcgpApp view="cartas" />
    </Suspense>
  )
}
