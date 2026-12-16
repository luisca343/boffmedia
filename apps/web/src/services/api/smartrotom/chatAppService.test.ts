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

const stubFetch = (res: Response) => {
  const fetch = vi.fn().mockResolvedValue(res)
  vi.stubGlobal("fetch", fetch)
  return fetch
}

it("sends deleteMessage as DELETE with the message in the body", async () => {
  const fetch = stubFetch(Response.json({ success: true, message: "ok" }))
  await ChatAppService.deleteMessage(9, { messageId: 9, uuid: "u" } as never)
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe("http://localhost:34301/smartrotom/chatapp/message/9")
  expect(init.method).toBe("DELETE")
  expect(JSON.parse(init.body)).toMatchObject({ messageId: 9, uuid: "u" })
})

it("sends removeMemberFromGroup as DELETE", async () => {
  const fetch = stubFetch(Response.json({ success: true, message: "ok" }))
  await ChatAppService.removeMemberFromGroup(4, "abc", { groupId: 4, uuid: "abc" } as never)
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe("http://localhost:34301/smartrotom/chatapp/group/4/member/abc")
  expect(init.method).toBe("DELETE")
})

it("pages messages with limit and before", async () => {
  const fetch = stubFetch(Response.json([]))
  await ChatAppService.getMessages(3, { limit: 50, before: 120 })
  expect(fetch.mock.calls[0][0]).toBe("http://localhost:34301/smartrotom/chatapp/messages/3?limit=50&before=120")
})

it("rejects a mutation on an HTTP failure instead of resolving an envelope", async () => {
  stubFetch(Response.json({ message: "no" }, { status: 403 }))
  await expect(ChatAppService.createMessage(3, { message: "hi", uuid: "u", type: "text" } as never)).rejects.toBeTruthy()
})

it("resolves createMessage with the stored row", async () => {
  stubFetch(Response.json({ success: true, data: { id: 7, type: "text", text: "hi", date: "2026-01-01T00:00:00.000Z", uuid: "u" } }))
  await expect(ChatAppService.createMessage(3, { message: "hi", uuid: "u", type: "text" } as never)).resolves.toMatchObject({ id: 7 })
})

it("sends renameGroup as PATCH on the chat", async () => {
  const fetch = stubFetch(Response.json({ success: true, message: "ok" }))
  await ChatAppService.renameGroup(4, { name: "Gremio" })
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe("http://localhost:34301/smartrotom/chatapp/chat/4")
  expect(init.method).toBe("PATCH")
  expect(JSON.parse(init.body)).toMatchObject({ name: "Gremio" })
})

it("sends setMemberRole as PATCH on the member", async () => {
  const fetch = stubFetch(Response.json({ success: true, message: "ok" }))
  await ChatAppService.setMemberRole(4, "abc", { role: "admin" as never })
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe("http://localhost:34301/smartrotom/chatapp/group/4/member/abc")
  expect(init.method).toBe("PATCH")
  expect(JSON.parse(init.body)).toMatchObject({ role: "admin" })
})

it("sends answerMeet as PUT with the answer in the body", async () => {
  const fetch = stubFetch(Response.json({ success: true, messageId: 9, answers: { yes: ["u"], no: [] } }))
  await ChatAppService.answerMeet(9, { answer: "yes" } as never)
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe("http://localhost:34301/smartrotom/chatapp/message/9/answer")
  expect(init.method).toBe("PUT")
  expect(JSON.parse(init.body)).toMatchObject({ answer: "yes" })
})

it("sends sendMoney to the money route with the Idempotency-Key header and the Bearer", async () => {
  const fetch = stubFetch(Response.json({ success: true, data: { id: 5, type: "money", text: "{}", uuid: "u" } }, { status: 201 }))
  const row = await ChatAppService.sendMoney(7, { amount: 250, concept: "Bayas" }, "key-0123456789")
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe("http://localhost:34301/smartrotom/chatapp/messages/7/money")
  expect(init.method).toBe("POST")
  expect(init.headers).toMatchObject({ "Idempotency-Key": "key-0123456789", Authorization: "Bearer test-token" })
  expect(JSON.parse(init.body)).toMatchObject({ amount: 250, concept: "Bayas" })
  expect(row).toMatchObject({ id: 5, type: "money" })
})
