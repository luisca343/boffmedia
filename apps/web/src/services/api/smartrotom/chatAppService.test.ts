import { afterEach, expect, it, vi } from "vitest"
import { ChatAppService } from "./chatAppService"

vi.mock("next-auth/react", () => ({
  getSession: async () => ({ user: { accessToken: "test-token" } }),
}))

afterEach(() => vi.unstubAllGlobals())

it("loads the chat list from the player route with session authentication", async () => {
  const uuid = "67d9b543-5ac9-41e1-a8a5-20d7689e24a4"
  const fetch = vi.fn().mockResolvedValue(Response.json({ success: true, data: [] }))
  vi.stubGlobal("fetch", fetch)

  await expect(ChatAppService.getChats(uuid)).resolves.toEqual({ success: true, data: [] })

  expect(fetch).toHaveBeenCalledWith(
    `http://localhost:34301/smartrotom/chatapp/chats/${uuid}`,
    expect.objectContaining({
      method: "GET",
      headers: expect.objectContaining({ Authorization: "Bearer test-token" }),
    }),
  )
})
