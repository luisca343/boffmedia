// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { useTournaments } from "./useTournaments"
import { TournamentsService } from "@/services/api/boffmedia/tournamentsService"

vi.mock("@/services/api/boffmedia/tournamentsService", () => ({
  TournamentsService: { list: vi.fn() },
}))
afterEach(() => { cleanup(); vi.resetAllMocks() })

it("includes old events and deduplicates items straddling a page boundary", async () => {
  const page = Array.from({ length: 100 }, (_, id) => ({ id }))
  const list = vi.mocked(TournamentsService.list)
  list.mockResolvedValueOnce({ success: true, data: page } as any)
      .mockResolvedValueOnce({ success: true, data: [{ id: 99 }, { id: 100, status: "live" }] } as any)
  const hook = renderHook(() => useTournaments({ eventId: 7 }))
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false))
  expect(list).toHaveBeenLastCalledWith({ limit: 100, offset: 100, eventId: 7 })
  expect(hook.result.current.tournaments).toHaveLength(101)
  expect(hook.result.current.tournaments.at(-1)?.status).toBe("live")
})

it("ignores an older response after changing events", async () => {
  let finish!: (result: any) => void
  vi.mocked(TournamentsService.list).mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    .mockResolvedValueOnce({ success: true, data: [{ id: 2 }] } as any)
  const hook = renderHook((eventId: number) => useTournaments({ eventId }), { initialProps: 1 })
  hook.rerender(2)
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false))
  await act(async () => finish({success:true, data:[{ id:1 }]}))
  expect(hook.result.current.tournaments.map(t => t.id)).toEqual([2])
})
