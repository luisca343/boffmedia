import { useCallback, useEffect, useState } from "react"
import { useGarageService } from "@/app/smartrotom/garaje/_hooks/useGarageService"
import { usePhoneOpen } from "@/app/smartrotom/garaje/_hooks/usePhoneOpen"
import type { ServiceJob } from "@/app/smartrotom/garaje/_utils/service"
import { probeRoadCapabilities, type ServiceVehicle } from "@/services/mcef/mcefApi"

/** The tow under way and, when the game says it, the vehicle it is for. */
export type Tow = { job: ServiceJob; vehicle: ServiceVehicle | null }

export function towOf(job: ServiceJob | null, vehicles: readonly ServiceVehicle[]): Tow | null {
  return job ? { job, vehicle: vehicles.find((v) => v.active) ?? null } : null
}

/**
 * The tow, for the section that does not open the garage. Where the garage is open its own desk already follows it, so
 * there this one is off and asks the game for nothing.
 */
export function useTow(enabled: boolean): Tow | null {
  const [served, setServed] = useState(false)
  const probe = useCallback(() => {
    void probeRoadCapabilities().then((caps) => setServed(typeof caps === "object" && Boolean(caps.garage && caps.service)))
  }, [])
  useEffect(() => {
    if (enabled) probe()
  }, [enabled, probe])
  usePhoneOpen(enabled && !served, probe)
  const { job, vehicles } = useGarageService(enabled && served, undefined)
  return enabled ? towOf(job, vehicles) : null
}
