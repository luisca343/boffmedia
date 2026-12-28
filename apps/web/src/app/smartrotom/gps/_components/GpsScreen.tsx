"use client"

import { useRouter } from "next/navigation"
import { useGps } from "../_hooks/useGps"
import { useNight } from "../_hooks/useNight"
import { GpsView } from "./GpsView"

const GARAGE_PATH = "/smartrotom/garaje"

/** Owns the GPS session and the day or night map, and hands both to the view. */
export function GpsScreen() {
  const router = useRouter()
  const gps = useGps()
  const [night, setNight] = useNight()
  return <GpsView gps={gps} night={night} onNightChange={setNight} onGarage={() => router.push(GARAGE_PATH)} />
}
