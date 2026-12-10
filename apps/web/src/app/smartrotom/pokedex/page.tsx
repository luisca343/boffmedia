import { Suspense } from "react"
import { InicioScreen } from "./_components/inicio/InicioScreen"

export default function PokedexHub() {
  return (
    <Suspense fallback={null}>
      <InicioScreen />
    </Suspense>
  )
}
