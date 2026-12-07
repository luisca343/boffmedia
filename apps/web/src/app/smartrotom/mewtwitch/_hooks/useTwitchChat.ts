"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { ChatState } from "@/components/smartrotom/behavior/media/regionState"
import { connectTwitchChat, type ChatConnection, type ChatMsg } from "../_services/twitchChat"

/**
 * Live message buffer for a channel's Twitch chat (anonymous read). The
 * connection reconnects by itself; the buffer survives every reconnect and only
 * resets when the channel changes. `enabled: false` closes the connection and
 * keeps what was read (the stream ended).
 */
export function useTwitchChat(channel: string, enabled = true, max = 200) {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [state, setState] = useState<ChatState>({ kind: "connecting" })
  const connection = useRef<ChatConnection | null>(null)

  useEffect(() => {
    setMessages([])
  }, [channel])

  useEffect(() => {
    if (!channel || !enabled) return
    const conn = connectTwitchChat(
      channel,
      (m) => setMessages((prev) => [...prev.slice(-(max - 1)), m]),
      setState,
    )
    connection.current = conn
    return () => {
      conn.close()
      connection.current = null
    }
  }, [channel, enabled, max])

  const reconnect = useCallback(() => connection.current?.reconnect(), [])

  return { messages, state: enabled ? state : ({ kind: "closed" } as ChatState), reconnect }
}
