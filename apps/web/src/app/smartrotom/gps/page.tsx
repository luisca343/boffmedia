import { InGameOnly } from "@/components/smartrotom/behavior/InGameOnly"
import { GpsOutside } from "./_components/GpsOutside"
import { GpsScreen } from "./_components/GpsScreen"

/** Navigation needs the game: the position, the network and the trip all come from it. */
export default function GpsPage() {
  return (
    <InGameOnly outside={<GpsOutside />}>
      <GpsScreen />
    </InGameOnly>
  )
}
