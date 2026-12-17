// Sample-side container for the Gobierno road views. In memory only: each command is a pure reducer from
// gb-reducers.ts and nothing is sent anywhere. NEVER import from production code.
import { useCallback, useState } from "react"
import { GB_DEMO } from "./gb-demo"
import type { Network, Road, Sign, ViariaErrorCode, ViariaResult } from "@/app/smartrotom/gobierno/_types/viaria"
import { gbCommands } from "./gb-reducers"

/** Messages for the sample only. Production words these from its own locale files. */
const REFUSED: Record<ViariaErrorCode, string> = {
  not_found: "No se encuentra el elemento: puede haberse retirado.",
  invalid_transition: "Ese cambio no es válido en el estado actual.",
  blocked_by_work: "Hay una obra vinculada sin terminar.",
  no_cause: "No hay ninguna causa propia que levantar.",
  invalid_input: "Faltan datos o el motivo está vacío.",
  stale_version: "La red cambió desde que se abrió. Revisa antes de confirmar.",
}

/**
 * The in-memory network of one sample. Each action returns null when it was applied, or the message of the
 * refusal. The network starts from the 84 prototype's synthetic sample and is never shared between samples.
 */
export function useGbViaria(seed: Network = GB_DEMO.network) {
  const [net, setNet] = useState<Network>(seed)

  const run = useCallback((r: ViariaResult): string | null => {
    if (r.ok) {
      setNet(r.network)
      return null
    }
    return REFUSED[r.error]
  }, [])

  const apply = useCallback((fn: (n: Network) => ViariaResult): string | null => run(fn(net)), [net, run])

  return {
    net,
    reset: () => setNet(seed),
    /** Every command of the sample, bound to the current network. */
    apply,
    closeSegment: (segmentId: string, direction: "both" | "ab" | "ba", reason: string) => apply((n) => gbCommands.closeSegment(n, segmentId, direction, reason)),
    reopenSegment: (segmentId: string, reason: string) => apply((n) => gbCommands.reopenSegment(n, segmentId, reason)),
    setAdvertised: (nodeId: string, advertised: boolean) => apply((n) => gbCommands.setAdvertised(n, nodeId, advertised)),
    assignRoad: (segmentId: string, roadId: string) => apply((n) => gbCommands.assignRoad(n, segmentId, roadId)),
    saveRoad: (road: Road) => apply((n) => gbCommands.saveRoad(n, road)),
    saveSign: (sign: Sign) => apply((n) => gbCommands.saveSign(n, sign)),
    withdrawSign: (signId: string) => apply((n) => gbCommands.withdrawSign(n, signId)),
    changeAssetState: (assetId: string, state: Parameters<typeof gbCommands.changeAssetState>[2]) => apply((n) => gbCommands.changeAssetState(n, assetId, state)),
    setArmOpen: (roundaboutId: string, armId: string, open: boolean, reason: string) => apply((n) => gbCommands.setArmOpen(n, roundaboutId, armId, open, reason)),
    setArmAnnounce: (roundaboutId: string, armId: string, nodeId: string | null) => apply((n) => gbCommands.setArmAnnounce(n, roundaboutId, armId, nodeId)),
  }
}
