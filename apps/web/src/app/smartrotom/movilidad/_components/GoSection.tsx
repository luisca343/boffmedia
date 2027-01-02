"use client"

import { GpsView } from "@/app/smartrotom/gps/_components/GpsView"
import { useGps } from "@/app/smartrotom/gps/_hooks/useGps"

/** «Ir a». It mounts with the section, and that is when the GPS picks up a destination handed over by another one. */
export function GoSection({ night, onNightChange, onVehicles }: { night: boolean; onNightChange: (night: boolean) => void; onVehicles: () => void }) {
  const gps = useGps()
  return <GpsView gps={gps} night={night} onNightChange={onNightChange} onGarage={onVehicles} />
}
