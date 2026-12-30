import { InGameOnly } from "@/components/smartrotom/behavior/InGameOnly"
import { GarageOutside } from "./_components/GarageOutside"
import { GarageScreen } from "./_components/GarageScreen"

/** The garage needs the game (its data is private to the session); outside it, the in-game notice. */
export default function GarajePage() {
  return (
    <InGameOnly outside={<GarageOutside />}>
      <GarageScreen />
    </InGameOnly>
  )
}
