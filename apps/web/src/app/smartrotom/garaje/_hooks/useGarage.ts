"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  probeRoadCapabilities,
  roadErrorCode,
  roadGarageGet,
  roadMarkSet,
  type RoadFailureCode,
  type RoadGarage,
} from "@/services/mcef/mcefApi"
import { usePhoneOpen } from "./usePhoneOpen"
import { usePollWhileVisible } from "@/components/smartrotom/behavior/usePollWhileVisible"
import { needsRefetch } from "../_utils/errors"
import { applyGarageRead, applyMarkResult } from "../_utils/snapshot"

export type GarageCapability = "checking" | "unsupported" | "ready"
export type BusyMark = { ref: string; marking: boolean }

/** Five seconds: the in-game garage moves slowly and the request is cheap, but never while hidden. */
const POLL_MS = 5000

/**
 * The garage's server state. Reads are de-duplicated (one in flight), the poll runs only while the
 * page is visible, and a mark is never sent twice: `busy` locks the marks until the answer comes.
 * A failed read keeps the last good snapshot on screen; it never turns into an empty garage.
 */
export function useGarage() {
  const mounted = useRef(true)
  const [capability, setCapability] = useState<GarageCapability>("checking")
  const [serviceAvailable, setServiceAvailable] = useState(false)
  const [markerAvailable, setMarkerAvailable] = useState(false)
  const [garage, setGarage] = useState<RoadGarage | null>(null)
  const garageRef = useRef<RoadGarage | null>(null)
  const [loadError, setLoadError] = useState<RoadFailureCode | null>(null)
  const [actionError, setActionError] = useState<RoadFailureCode | null>(null)
  const [busy, setBusy] = useState<BusyMark | null>(null)
  const busyRef = useRef(false)
  const readInFlight = useRef(false)

  const commit = useCallback((next: RoadGarage) => {
    const merged = applyGarageRead(garageRef.current, next)
    garageRef.current = merged
    setGarage(merged)
  }, [])

  const read = useCallback(async (): Promise<void> => {
    if (readInFlight.current) return
    readInFlight.current = true
    const res = await roadGarageGet()
    readInFlight.current = false
    if (!mounted.current) return
    if (res.error || !res.data) {
      // The in-hand browser keeps polling a closed screen. Keep the last good view.
      if (res.error === "phone_closed" && garageRef.current) return
      setLoadError(roadErrorCode(res))
      return
    }
    setLoadError(null)
    commit(res.data)
  }, [commit])

  useEffect(() => {
    mounted.current = true
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const detach = () => {
      clearTimeout(timer)
      window.removeEventListener("teras:phone-open", wake)
      window.removeEventListener("pointermove", wake)
      window.removeEventListener("pointerdown", wake)
      window.removeEventListener("keydown", wake)
    }
    function wake() {
      detach()
      void check()
    }
    async function check() {
      const c = await probeRoadCapabilities()
      if (!alive || !mounted.current) return
      if (c === "phone_closed") {
        // The hand renderer keeps the same document visible. Opening it does
        // not necessarily resize or reload it. Retry only the read-only probe.
        window.addEventListener("teras:phone-open", wake)
        window.addEventListener("pointermove", wake)
        window.addEventListener("pointerdown", wake)
        window.addEventListener("keydown", wake)
        timer = setTimeout(wake, POLL_MS)
        return
      }
      if (c === "unsupported" || !c.garage) {
        setCapability("unsupported")
        return
      }
      setMarkerAvailable(c.marker)
      setServiceAvailable(c.service === true)
      setCapability("ready")
    }
    void check()
    return () => {
      detach()
      alive = false
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (capability === "ready") void read()
  }, [capability, read])

  usePhoneOpen(capability === "ready", () => {
    if (!busyRef.current) void read()
  })

  usePollWhileVisible(
    () => {
      if (!busyRef.current) void read()
    },
    POLL_MS,
    capability === "ready",
  )

  const setMark = useCallback(
    async (ref: string, marked: boolean) => {
      if (busyRef.current || !garageRef.current) return
      busyRef.current = true
      setBusy({ ref, marking: marked })
      setActionError(null)
      try {
        let res = await roadMarkSet({ ref, marked, revision: garageRef.current.revision })
        let code: RoadFailureCode | null = res.error ? roadErrorCode(res) : null
        // The one retry the contract allows: refetch the revision, send the mark again.
        if (code === "stale_revision") {
          await read()
          if (!garageRef.current) return
          res = await roadMarkSet({ ref, marked, revision: garageRef.current.revision })
          code = res.error ? roadErrorCode(res) : null
        }
        if (!mounted.current) return
        if (code || !res.data) {
          const failure: RoadFailureCode = code ?? "unknown"
          setActionError(failure)
          if (needsRefetch(failure)) await read()
          return
        }
        if (garageRef.current) commit(applyMarkResult(garageRef.current, res.data))
      } finally {
        busyRef.current = false
        if (mounted.current) setBusy(null)
      }
    },
    [commit, read],
  )

  return { capability, serviceAvailable, markerAvailable, garage, loadError, actionError, busy, setMark, retry: read }
}
