import { useCallback, useEffect, useRef, useState } from "react"
import { usePhoneOpen } from "@/app/smartrotom/garaje/_hooks/usePhoneOpen"
import { usePollWhileVisible } from "@/components/smartrotom/behavior/usePollWhileVisible"
import { probeRoadCapabilities } from "@/services/mcef/mcefApi"
import { mcefQuery, type QueryResult } from "@/services/mcef/mcefHelper"
import type { Frame } from "../_components/model"

const ANSWER_MS = 8000
const POLL_MS = 5000
/** The game answers eight questions a second. The ninth comes back «busy», unread: asking again cannot repeat it. */
const BUSY_MS = 1100

/** `offline`: this game has no such service. `lost`: nothing came back, so nobody knows how it ended. */
export type DispatchStatus = "loading" | "ready" | "offline" | "lost"

export type DispatchOptions = {
  /** The reading that tells how things are now. Changing it reads again. */
  reading: string
  enabled?: boolean
  /** Repeat the reading while this is on screen. */
  follow?: (frame: Frame | null) => boolean
  /** Whether an answer replaces what was on screen. A refusal brings only its reason. */
  whole: (answer: Frame, cmd: string, shown: Frame | null) => boolean
  /** Keep what is on screen when the phone opens again: a draft or a price nobody has accepted yet. */
  hold?: (frame: Frame | null) => boolean
}

/**
 * One conversation with the dispatch of Teras. Only readings repeat. Accepting, loading, delivering or paying is sent
 * once: when its answer is lost, the next reading tells how it ended.
 */
export function useDispatch({ reading, enabled = true, follow, whole, hold }: DispatchOptions) {
  const [frame, setFrame] = useState<Frame | null>(null)
  const [status, setStatus] = useState<DispatchStatus>("loading")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const gate = useRef(0)
  const quiet = useRef(false)
  const locked = useRef(false)
  const shown = useRef<Frame | null>(null)
  const rule = useRef(whole)
  rule.current = whole

  const request = useCallback(async (cmd: string, asked: boolean): Promise<Frame | null> => {
    if (locked.current || (!asked && quiet.current)) return null
    const mine = ++gate.current
    quiet.current = true
    if (asked) {
      locked.current = true
      setBusy(true)
      setMessage("")
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const caps = await probeRoadCapabilities()
      if (mine !== gate.current || caps === "phone_closed") return null
      if (caps === "unsupported" || !caps.dispatch) {
        setStatus("offline")
        return null
      }
      const timeout = new Promise<QueryResult<Frame>>((resolve) => {
        timer = setTimeout(() => resolve({ status: 408 }), ANSWER_MS)
      })
      const ask = () => Promise.race([mcefQuery<Frame>("ROAD_DISPATCH", { action: cmd }), timeout])
      let answer = await ask()
      if (answer.error === "busy" && mine === gate.current) {
        await new Promise((resolve) => setTimeout(resolve, BUSY_MS))
        if (mine !== gate.current) return null
        answer = await ask()
      }
      const { data, error } = answer
      if (mine !== gate.current || (!asked && error === "phone_closed")) return null
      if (!data || typeof data !== "object" || Array.isArray(data) || !Object.keys(data).length) {
        setStatus(error === "unsupported" ? "offline" : "lost")
        return null
      }
      setStatus("ready")
      if (rule.current(data, cmd, shown.current)) {
        shown.current = data
        setFrame(data)
      }
      if (data.message || asked) setMessage(data.message ?? "")
      return data
    } finally {
      clearTimeout(timer)
      if (mine === gate.current) {
        quiet.current = false
        locked.current = false
        setBusy(false)
      }
    }
  }, [])

  const refresh = useCallback(() => void request(reading, false), [request, reading])
  const send = useCallback((cmd: string) => request(cmd, true), [request])

  useEffect(() => {
    if (!enabled) return
    refresh()
    return () => {
      gate.current++
      quiet.current = false
      locked.current = false
      setBusy(false)
    }
  }, [enabled, refresh])
  const alive = enabled && status !== "offline"
  usePhoneOpen(alive && !hold?.(frame), refresh)
  usePollWhileVisible(refresh, POLL_MS, alive && (follow?.(frame) ?? false))

  return { frame, status, busy, message, send, refresh }
}

export type Dispatch = ReturnType<typeof useDispatch>
