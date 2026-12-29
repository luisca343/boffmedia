"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  readPlayerPosition,
  probeRoadCapabilities,
  roadErrorCode,
  roadGarageGet,
  roadNetwork,
  roadRoutePreview,
  roadRouteStart,
  roadRouteState,
  roadRouteStop,
  type PlayerPosition,
  type RoadFailureCode,
  type RoadPreview,
  type RoadRouteState,
  type RoadVehicle,
  type RoadView,
} from "@/services/mcef/mcefApi"
import { usePollWhileVisible } from "@/components/smartrotom/behavior/usePollWhileVisible"
import {
  clearPendingRoadDestination,
  peekPendingRoadDestination,
  type PendingRoadDestination,
} from "@/services/mcef/roads/pendingDestination"
import type { PlanPoint } from "@/components/smartrotom/vial"
import { buildDestinations, type Destination } from "../_utils/destinations"
import { previewIsStale } from "../_utils/errors"
import { createRequestGate } from "../_utils/requestGate"

export type GpsCapability = "checking" | "unsupported" | "ready"

const ROUTE_POLL_MS = 3000
const OVERWORLD = "minecraft:overworld"

/**
 * GPS's session. Reads the network, the real player position (never the placeholder) and the
 * holder's marked vehicles; starts, previews and stops routes through Teras. Each preview answer is
 * gated by a request token, so a replaced selection never paints over the new one.
 */
export function useGps() {
  const mounted = useRef(true)
  const [capability, setCapability] = useState<GpsCapability>("checking")
  const [network, setNetwork] = useState<RoadView | null>(null)
  const [networkError, setNetworkError] = useState<RoadFailureCode | null>(null)
  const [here, setHere] = useState<PlanPoint | null>(null)
  const [positionFailed, setPositionFailed] = useState(false)
  const [vehicles, setVehicles] = useState<RoadVehicle[]>([])
  const [pending, setPending] = useState<PendingRoadDestination | null>(() => peekPendingRoadDestination())
  const [active, setActive] = useState<RoadRouteState | null>(null)
  const [routeError, setRouteError] = useState<RoadFailureCode | null>(null)
  const [stopping, setStopping] = useState(false)
  const stopRef = useRef(false)
  // Polling pauses once the game has the phone (after a start, or when the poll finds it closed)
  // and resumes when the page is shown again.
  const [suspended, setSuspended] = useState(false)

  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ key: string; data: RoadPreview } | null>(null)
  const [previewError, setPreviewError] = useState<RoadFailureCode | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<RoadFailureCode | null>(null)
  const startRef = useRef(false)
  const gate = useRef(createRequestGate())

  const loadNetwork = useCallback(async () => {
    const res = await roadNetwork()
    if (!mounted.current) return
    if (res.error || !res.data) {
      setNetworkError(roadErrorCode(res))
      return
    }
    setNetworkError(null)
    setNetwork(res.data)
  }, [])

  const loadPosition = useCallback(async () => {
    const res = await readPlayerPosition()
    if (!mounted.current) return
    // Real position only. A failed read leaves the origin unknown rather than inventing one.
    const found: PlayerPosition | null = res.error || !res.data ? null : res.data
    setPositionFailed(found === null)
    const next = found && (!found.dimension || found.dimension === OVERWORLD) ? { x: Math.round(found.x), z: Math.round(found.z) } : null
    setHere((old) => (old && next && old.x === next.x && old.z === next.z ? old : next))
  }, [])

  const loadVehicles = useCallback(async () => {
    const res = await roadGarageGet()
    if (!mounted.current || res.error || !res.data) return
    setVehicles(res.data.vehicles)
  }, [])

  const refreshRoute = useCallback(async () => {
    const res = await roadRouteState()
    if (!mounted.current) return
    if (res.error || !res.data) {
      // The game has the phone, so the page is not on screen: no error, and no more polls until it is shown.
      if (roadErrorCode(res) === "phone_closed") {
        setSuspended(true)
        return
      }
      setRouteError(roadErrorCode(res))
      return
    }
    setRouteError(null)
    setActive(res.data)
  }, [])

  useEffect(() => {
    mounted.current = true
    let alive = true
    // MCEF can preload this document in the hand renderer before the screen is open.
    let timer: ReturnType<typeof setTimeout> | undefined
    const detach = () => {
      clearTimeout(timer)
      window.removeEventListener("teras:phone-open", check)
    }
    async function check() {
      detach()
      const c = await probeRoadCapabilities()
      if (!alive || !mounted.current) return
      if (c === "phone_closed") {
        window.addEventListener("teras:phone-open", check)
        timer = setTimeout(check, ROUTE_POLL_MS)
        return
      }
      setCapability(c === "unsupported" || !c.navigation ? "unsupported" : "ready")
    }
    void check()
    return () => {
      detach()
      alive = false
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (capability !== "ready") return
    void loadNetwork()
    void loadPosition()
    void loadVehicles()
    void refreshRoute()
  }, [capability, loadNetwork, loadPosition, loadVehicles, refreshRoute])

  usePollWhileVisible(
    () => {
      void refreshRoute()
      void loadPosition()
    },
    ROUTE_POLL_MS,
    capability === "ready" && active?.active === true && !suspended,
  )

  // The same CEF page stays visible in the player's hand. Opening the phone
  // need not fire focus or visibilitychange. Read the current trip, never start it again.
  useEffect(() => {
    if (capability !== "ready") return
    const resume = () => {
      if (document.visibilityState !== "visible") return
      setSuspended(false)
      void refreshRoute()
      void loadPosition()
      void loadVehicles()
    }
    const pause = () => setSuspended(true)
    window.addEventListener("teras:phone-open", resume)
    window.addEventListener("teras:phone-close", pause)
    if (suspended) {
      document.addEventListener("visibilitychange", resume)
      window.addEventListener("focus", resume)
      window.addEventListener("pageshow", resume)
    }
    return () => {
      window.removeEventListener("teras:phone-open", resume)
      window.removeEventListener("teras:phone-close", pause)
      document.removeEventListener("visibilitychange", resume)
      window.removeEventListener("focus", resume)
      window.removeEventListener("pageshow", resume)
    }
  }, [capability, suspended, refreshRoute, loadPosition, loadVehicles])

  // The vehicle handed over by Garaje stays listed while it is the one chosen, marked or not.
  const handed = pending?.kind === "vehicle" ? pending.ref : (selectedKey?.startsWith("vehicle:") ? selectedKey.slice(8) : null)
  const destinations = useMemo((): Destination[] => {
    const rows = vehicles.filter((v) => v.marked || v.ref === handed).map((v) => ({ ref: v.ref, model: v.model, at: { x: v.x, z: v.z } }))
    return buildDestinations({ network, vehicles: rows, pending: pending?.kind === "vehicle" ? { ref: pending.ref, model: pending.label } : null, here })
  }, [network, vehicles, pending, handed, here])

  const choose = useCallback(
    async (entry: Destination) => {
      const token = gate.current.next()
      setSelectedKey(entry.key)
      setPreview(null)
      setPreviewError(null)
      setStartError(null)
      setPreviewing(true)
      void loadPosition()
      const res = await roadRoutePreview(entry.request)
      if (!mounted.current || !gate.current.isCurrent(token)) return
      setPreviewing(false)
      if (res.error || !res.data) {
        const code = roadErrorCode(res)
        setPreviewError(code)
        if (code === "stale_network") void loadNetwork()
        return
      }
      setPreview({ key: entry.key, data: res.data })
    },
    [loadPosition, loadNetwork],
  )

  // The Garaje hand-off selects its vehicle once, then the pending value is spent.
  useEffect(() => {
    if (!pending || capability !== "ready") return
    const entry = pending.kind === "vehicle"
      ? destinations.find((e) => e.key === `vehicle:${pending.ref}`)
      : destinations.find((e) => e.group !== "vehicle" && e.name === pending.label && e.at?.x === pending.x && e.at?.z === pending.z)
    if (!entry) return
    clearPendingRoadDestination()
    setPending(null)
    void choose(entry)
  }, [pending, destinations, capability, choose])

  const clearSelection = useCallback(() => {
    gate.current.cancel()
    setSelectedKey(null)
    setPreview(null)
    setPreviewError(null)
    setPreviewing(false)
    setStartError(null)
  }, [])

  const start = useCallback(async () => {
    if (startRef.current || !preview) return
    startRef.current = true
    setStarting(true)
    setStartError(null)
    const res = await roadRouteStart(preview.data.id)
    startRef.current = false
    if (!mounted.current) return
    setStarting(false)
    if (res.error || !res.data) {
      const code = roadErrorCode(res)
      setStartError(code)
      if (code === "stale_network") void loadNetwork()
      if (previewIsStale(code)) setPreview(null)
      return
    }
    // Accepted: the game closes the phone itself. Nothing is polled until the page is shown again,
    // and the selection is cleared so the same route cannot be started twice.
    clearSelection()
    setSuspended(true)
  }, [preview, loadNetwork, clearSelection])

  const stop = useCallback(async () => {
    if (stopRef.current || active?.active !== true) return
    stopRef.current = true
    setStopping(true)
    const res = await roadRouteStop(active.trip)
    stopRef.current = false
    if (!mounted.current) return
    setStopping(false)
    if (res.error && roadErrorCode(res) !== "phone_closed") setRouteError(roadErrorCode(res))
    await refreshRoute()
  }, [active, refreshRoute])

  return {
    capability,
    network,
    networkError,
    reloadNetwork: loadNetwork,
    here,
    positionFailed,
    destinations,
    selectedKey,
    preview,
    previewError,
    previewing,
    choose,
    clearSelection,
    starting,
    startError,
    start,
    active: active?.active === true ? active : null,
    routeError,
    stopping,
    stop,
  }
}

export type GpsState = ReturnType<typeof useGps>
