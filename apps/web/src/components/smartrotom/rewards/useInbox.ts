import { allPrevious, type Extra } from "./mixedNotice"
import { useCallback, useEffect, useRef, useState } from "react"
import type { Socket } from "socket.io-client"
import type { NotificationResponseDto as Notice } from "@boffmedia/shared"
import { NotificationsService } from "@/services/api/smartrotom/notificationsService"

function refreshApps() {
  window.dispatchEvent(new Event("rotom:apps-changed"))
}

export function useInbox(
  uuid: string | undefined,
  socket: Socket | null,
  onReward: (notice: Notice) => void,
) {
  const [notifications, setNotifications] = useState<Notice[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const seen = useRef(new Set<number>())
  const request = useRef(0)
  const duringLoad = useRef<Notice[]>([])

  const loadNotifications = useCallback(async () => {
    if (!uuid) return
    const id = ++request.current
    duringLoad.current = []
    setIsLoading(true)
    setLoadError(false)
    try {
      const { data } = await NotificationsService.getNotifications()
      if (id !== request.current) return
      if (!data) {
        setLoadError(true)
        return
      }
      const saved = data.items.filter((item) => item.userUuid === uuid)
      const pending = duringLoad.current
      const ids = new Set(saved.map((item) => item.id))
      const items = [...pending.filter((item) => !ids.has(item.id)), ...saved].slice(0, 20)
      for (const item of items) seen.current.add(item.id)
      setNotifications(items)
      duringLoad.current = []
    } catch {
      if (id === request.current) setLoadError(true)
    } finally {
      if (id === request.current) setIsLoading(false)
    }
  }, [uuid])

  useEffect(() => {
    seen.current.clear()
    duringLoad.current = []
    setNotifications([])
    setLoadError(false)
    setIsLoading(false)
    void loadNotifications()
    return () => {
      request.current++
    }
  }, [loadNotifications])

  useEffect(() => {
    if (!socket || !uuid) return
    const receive = (notice: Notice) => {
      if (notice.userUuid !== uuid || seen.current.has(notice.id)) return
      seen.current.add(notice.id)
      duringLoad.current = [notice, ...duringLoad.current].slice(0, 20)
      setNotifications((prev) => [notice, ...prev].slice(0, 20))
      const { premios, extras } = notice as Notice & { premios?: { name: string; estado: string }[]; extras?: Extra[] }
      if (notice.type === "misiones" && extras?.length) window.dispatchEvent(new Event("rotom:receipts-changed"))
      if (notice.type === "misiones" && !allPrevious(premios ?? [], extras ?? [])) {
        onReward(notice)
      }
    }
    const unlock = (event: { jugador: string }) => {
      if (event?.jugador === uuid) refreshApps()
    }
    const recover = () => {
      refreshApps()
      void loadNotifications()
    }
    socket.on("connect", recover)
    socket.on("apps:unlocked", unlock)
    socket.on("notification:new", receive)
    return () => {
      socket.off("connect", recover)
      socket.off("apps:unlocked", unlock)
      socket.off("notification:new", receive)
    }
  }, [socket, uuid, loadNotifications, onReward])

  return { notifications, setNotifications, isLoading, loadError, loadNotifications }
}
