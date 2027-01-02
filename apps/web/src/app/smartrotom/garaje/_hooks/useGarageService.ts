import { useCallback, useEffect, useRef, useState } from "react"
import { usePhoneOpen } from "./usePhoneOpen"
import { usePollWhileVisible } from "@/components/smartrotom/behavior/usePollWhileVisible"
import { roadService, type ServiceAction, type ServiceFrame, type ServiceRequest } from "@/services/mcef/mcefApi"
import { serviceRefOf } from "../_utils/fleet"

export type ServiceNotice = { kind: "lost" | "recovered" | "denied" | "towDenied" | "stale" | "ok"; text?: string }

/** Their answer is the tow itself, on screen at once: «Hecho» on top of it would only confuse. */
const SPEAKS_FOR_ITSELF: readonly ServiceAction[] = ["tow", "unstick", "confirm", "accept", "cancel", "board", "stay", "retry"]

const IDLE_MS = 5000
const JOB_MS = 2000

/**
 * The service desk of the garage: loans, car parks and the tow truck, for the vehicle with this chassis code.
 *
 * Every write carries the ticket of the last reading and is sent once. When its answer is lost the desk only reads
 * again, and stays closed (`blocked`) until it knows what happened: repeating a write could call a second truck.
 */
export function useGarageService(enabled: boolean, code: string | undefined) {
  const [frame, setFrame] = useState<ServiceFrame | null>(null)
  const [notice, setNotice] = useState<ServiceNotice | null>(null)
  const [off, setOff] = useState(false)
  const [writing, setWriting] = useState(false)
  const sequence = useRef(0)
  const reading = useRef(false)
  const locked = useRef(false)

  const request = useCallback(async (q: ServiceRequest, poll = false) => {
    if (locked.current || (poll && reading.current)) return
    const serial = ++sequence.current
    const write = q.action !== "read"
    if (write) {
      locked.current = true
      setWriting(true)
    }
    reading.current = true
    let recovered = false
    let response = await roadService(q)
    if (serial !== sequence.current) return
    if (!response && write) {
      setNotice({ kind: "lost" })
      response = await roadService({ action: "read", ref: q.ref })
      recovered = response !== null
      if (serial !== sequence.current) return
    }
    locked.current = reading.current = false
    setWriting(false)
    if (poll && response === "phone_closed") return
    if (!response || response === "phone_closed") {
      setNotice({ kind: "lost" })
      return
    }
    if (response === "unsupported") {
      setOff(true)
      setFrame(null)
      return
    }
    const { result, message } = response
    setFrame(response)
    // A quiet poll keeps what the last action answered; a reading that recovers a lost answer clears the warning.
    setNotice((old) => {
      // The lost write may have happened or not: the player looks before pressing again.
      if (recovered) return { kind: "recovered" }
      if (result === "read") return old?.kind === "lost" || !poll ? null : old
      if (result === "denied" && q.action === "tow" && !message?.trim()) return { kind: "towDenied" }
      return result === "ok" && SPEAKS_FOR_ITSELF.includes(q.action) ? null : { kind: result, text: message }
    })
  }, [])

  const wanted = serviceRefOf(frame?.vehicles ?? [], code)

  useEffect(() => {
    if (!enabled) return
    void request({ action: "read" })
    return () => {
      sequence.current++
      locked.current = reading.current = false
    }
  }, [enabled, request])

  // The desk speaks about one vehicle at a time: choosing another asks for it once.
  useEffect(() => {
    if (!wanted) return
    setNotice(null)
    void request({ action: "read", ref: wanted })
  }, [wanted, request])

  usePhoneOpen(enabled && !off, () => {
    void request({ action: "read", ref: wanted ?? frame?.ref })
  })

  usePollWhileVisible(() => void request({ action: "read", ref: wanted ?? frame?.ref }, true), frame?.job ? JOB_MS : IDLE_MS, enabled && !off)

  const current = frame && wanted && frame.ref === wanted ? frame : null
  const send = (action: ServiceAction, value?: string, name?: string) => {
    if (current) void request({ action, value, name, ref: current.ref, ticket: current.ticket })
  }

  return {
    /** False when the server has no vehicle service: the garage then only shows and locates. */
    available: enabled && !off,
    vehicles: frame?.vehicles ?? [],
    /** The desk's answer for the chosen vehicle, or null while it has not spoken about it. */
    current,
    /** The tow under way, whichever vehicle is chosen, and the vehicle it is for. */
    job: frame?.job ?? null,
    notice,
    blocked: writing || notice?.kind === "lost",
    send,
    refresh: () => void request({ action: "read", ref: wanted }),
  }
}

export type GarageDesk = ReturnType<typeof useGarageService>
