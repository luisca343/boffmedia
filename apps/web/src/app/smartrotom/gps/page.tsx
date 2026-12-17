import { InGameOnly } from "@/components/smartrotom/behavior/InGameOnly"
import { GpsScreen } from "./_components/GpsScreen"

/** Navigation needs the game: the position, the network and the trip all come from it. */
export default function GpsPage() {
  return (
    <InGameOnly>
      <GpsScreen />
    </InGameOnly>
  )
}
