import VoltorbFlipGame from "./_components/VoltorbFlipGame"

/**
 * The cabinet. `arcade/layout.tsx` owns the `.ar-app` scope root, the nav and
 * the HUD; `VoltorbFlipGame` draws the machine inside `CabinetFrame`.
 */
export default function VoltorbFlipPage() {
  return <VoltorbFlipGame />
}
