import { Suspense } from "react"
import { InGameOnly } from "@/components/smartrotom/behavior/InGameOnly"
import { GpsOutside } from "@/app/smartrotom/gps/_components/GpsOutside"
import { MobilityScreen } from "./_components/MobilityScreen"

/** Position, vehicles, rentals and roads all come from the game; outside it, the way in. */
export default function MovilidadPage() {
  return (
    <InGameOnly outside={<GpsOutside />}>
      <Suspense>
        <MobilityScreen />
      </Suspense>
    </InGameOnly>
  )
}
