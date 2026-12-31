// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react"
import { createElement, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { afterEach, expect, it, vi } from "vitest"
import { useOwnedApps } from "./useOwnedApps"

const api = vi.hoisted(() => ({ rotomAuthedGETOrThrow: vi.fn(), rotomAuthedPOSTOrThrow: vi.fn() }))
vi.mock("@/services/boffAPI", () => api)
const notes = { id: 20, name: "Notas", url: "notas", clave: "notas", essential: false, slot: 2, installed: 1 }
const missions = { ...notes, id: 50, essential: true, name: "Misiones", url: "misiones", clave: "misiones" }
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

async function open() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 }, mutations: { gcTime: 0 } } })
  api.rotomAuthedGETOrThrow.mockResolvedValue([notes, missions])
  const { result } = renderHook(() => useOwnedApps("player"), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children),
  })
  await waitFor(() => expect(result.current.apps.isSuccess).toBe(true))
  return result
}

it("protects essential icons, removes once on double click and reinstalls the same right", async () => {
  const result = await open()
  api.rotomAuthedGETOrThrow.mockResolvedValue([{ ...notes, installed: 0 }, missions])
  api.rotomAuthedPOSTOrThrow.mockResolvedValue({ success: true })
  act(() => {
    result.current.toggle(missions)
    result.current.toggle(notes)
    result.current.toggle(notes)
  })
  await waitFor(() => expect(result.current.apps.data?.[0].installed).toBe(0))
  expect(api.rotomAuthedPOSTOrThrow).toHaveBeenCalledTimes(1)
  expect(api.rotomAuthedPOSTOrThrow).toHaveBeenCalledWith("/apps/player/remove", { id: 20 })
  api.rotomAuthedGETOrThrow.mockResolvedValue([notes, missions])
  act(() => result.current.toggle(result.current.apps.data![0]))
  await waitFor(() => expect(result.current.apps.data?.[0].installed).toBe(1))
  expect(api.rotomAuthedPOSTOrThrow).toHaveBeenLastCalledWith("/apps/player/add", { id: 20 })
})

it("keeps the original state after a failed change and permits retry", async () => {
  const result = await open()
  api.rotomAuthedPOSTOrThrow.mockRejectedValueOnce(Error("offline")).mockResolvedValueOnce({ success: true })
  act(() => result.current.toggle(notes))
  await waitFor(() => expect(result.current.change.isError).toBe(true))
  expect(result.current.apps.data?.[0].installed).toBe(1)
  api.rotomAuthedGETOrThrow.mockResolvedValue([{ ...notes, installed: 0 }, missions])
  act(() => result.current.toggle(notes))
  await waitFor(() => expect(result.current.change.isSuccess).toBe(true))
  expect(result.current.apps.data?.[0].installed).toBe(0)
})
