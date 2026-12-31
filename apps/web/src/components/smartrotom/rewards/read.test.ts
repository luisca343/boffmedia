import { expect, it, vi } from "vitest"
import { NotificationsService } from "@/services/api/smartrotom/notificationsService"
const patch = vi.hoisted(() => vi.fn())
vi.mock("@/services/boffAPI", () => ({ rotomAuthedPATCH: patch }))
it("carries the session for both read actions", async () => {
  await NotificationsService.markNotificationRead(17, "player")
  await NotificationsService.markAllNotificationsRead("player")
  expect(patch.mock.calls).toEqual([
    ["/notifications/17/read", { uuid: "player" }],
    ["/notifications/read-all", { uuid: "player" }],
  ])
})
