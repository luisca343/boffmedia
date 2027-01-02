// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react"
import { EventEmitter } from "node:events"
import type { Socket } from "socket.io-client"
import { afterEach, expect, it, vi } from "vitest"
import { useInbox } from "./useInbox"

const fetchInbox = vi.hoisted(() => vi.fn())
vi.mock("@/services/api/smartrotom/notificationsService", () => ({
  NotificationsService: { getNotifications: fetchInbox },
}))
afterEach(() => {
  cleanup()
  fetchInbox.mockReset()
})

const reward = { id: 8, type: "misiones", userUuid: "player", isRead: 0, title: "PC", body: "PC" }
function setup() {
  const events = new EventEmitter()
  const live = vi.fn()
  const hook = renderHook((uuid: string) => useInbox(uuid, events as unknown as Socket, live), {
    initialProps: "player",
  })
  return { ...hook, events, live }
}

it("recovers offline rewards silently on reconnect and refreshes the dock", async () => {
  fetchInbox
    .mockResolvedValueOnce({ data: { items: [] } })
    .mockResolvedValueOnce({ data: { items: [reward] } })
  const { events, live, result, unmount } = setup()
  await waitFor(() => expect(result.current.isLoading).toBe(false))
  const refresh = vi.fn()
  window.addEventListener("rotom:apps-changed", refresh)
  try {
    act(() => {
      events.emit("connect")
    })
    await waitFor(() => expect(result.current.notifications).toEqual([reward]))
    expect(refresh).toHaveBeenCalledTimes(1)
    act(() => {
      events.emit("notification:new", reward)
    })
    expect(live).not.toHaveBeenCalled()
    unmount()
    expect(events.eventNames()).toEqual([])
  } finally {
    window.removeEventListener("rotom:apps-changed", refresh)
  }
})

it("keeps live events during a slow request, ignores repeats and isolates players", async () => {
  let finish!: (value: unknown) => void
  fetchInbox
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    .mockResolvedValue({ data: { items: [] } })
  const { events, live, result, rerender } = setup()
  act(() => {
    events.emit("notification:new", reward)
    events.emit("notification:new", reward)
    events.emit("notification:new", { ...reward, id: 9, userUuid: "other" })
  })
  await act(async () => finish({ data: { items: [] } }))
  expect(live).toHaveBeenCalledTimes(1)
  expect(result.current.notifications).toEqual([reward])
  await act(async () => rerender("other"))
  expect(result.current.notifications).toEqual([])
  act(() => {
    events.emit("notification:new", reward)
  })
  expect(live).toHaveBeenCalledTimes(1)
})

it("keeps the server read state on reload and refreshes only the current player's apps", async () => {
  fetchInbox
    .mockResolvedValueOnce({ data: { items: [] } })
    .mockResolvedValueOnce({ data: { items: [{ ...reward, isRead: 1 }] } })
  const { events, live, result } = setup()
  await waitFor(() => expect(result.current.isLoading).toBe(false))
  const refresh = vi.fn()
  window.addEventListener("rotom:apps-changed", refresh)
  try {
    act(() => {
      events.emit("apps:unlocked", { jugador: "other" })
      events.emit("apps:unlocked", { jugador: "player" })
      events.emit("notification:new", reward)
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    await act(async () => result.current.loadNotifications())
    expect(result.current.notifications[0].isRead).toBe(1)
    expect(live).toHaveBeenCalledTimes(1)
  } finally {
    window.removeEventListener("rotom:apps-changed", refresh)
  }
})

it("keeps a previously owned app in the bell without showing a new reward", async () => {
  fetchInbox.mockResolvedValue({ data: { items: [] } })
  const { events, live, result } = setup()
  await waitFor(() => expect(result.current.isLoading).toBe(false))
  act(() => {
    events.emit("notification:new", { ...reward, premios: [{ app: "pc", estado: "ya_tenido" }] })
  })
  expect(live).not.toHaveBeenCalled()
  expect(result.current.notifications).toHaveLength(1)
})
