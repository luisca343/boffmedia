// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/config/env.public", () => ({
  env: { NEXT_PUBLIC_SOCKET_URL: "http://localhost:3000" },
}))

vi.mock("@/services/mcef/mcefHelper", () => ({
  isMinecraft: () => false,
}))

let token = "token-a"
vi.mock("@/services/http/core", () => ({
  sessionToken: async () => token,
}))

type Handler = (...args: unknown[]) => void
interface FakeSocket {
  handlers: Map<string, Handler>
  authToken: string | null
  on: (event: string, fn: Handler) => void
  emit: () => void
  connect: () => void
  disconnect: () => void
  fire: (event: string, ...args: unknown[]) => void
}

const sockets: FakeSocket[] = []
vi.mock("socket.io-client", () => ({
  default: (_url: string, opts: { auth: (cb: (a: { token: string }) => void) => void }) => {
    const s: FakeSocket = {
      handlers: new Map(),
      authToken: null,
      on: (event, fn) => void s.handlers.set(event, fn),
      emit: () => {},
      connect: () => opts.auth((a) => (s.authToken = a.token)),
      disconnect: () => {},
      fire: (event, ...args) => s.handlers.get(event)?.(...args),
    }
    sockets.push(s)
    return s
  },
}))

const user = { uuid: "u-1", username: "Ficus" } as never
const flush = () => new Promise((r) => setTimeout(r, 0))

async function freshStore() {
  vi.resetModules()
  return (await import("../useSocketStore")).default
}

describe("useSocketStore connect after a refused handshake", () => {
  beforeEach(() => {
    sockets.length = 0
    token = "token-a"
  })

  it("does not dial again with the token the gateway refused", async () => {
    const store = await freshStore()
    store.getState().connect(user)
    await flush()
    await flush()
    expect(sockets).toHaveLength(1)
    expect(sockets[0].authToken).toBe("token-a")

    sockets[0].fire("auth:error")
    expect(store.getState().socket).toBeNull()
    expect(store.getState().connectionState).toBe("failed")

    // RotomNav calls connect() again as soon as the socket is gone.
    store.getState().connect(user)
    await flush()
    expect(sockets).toHaveLength(1)
    expect(store.getState().isConnecting).toBe(false)
    expect(store.getState().connectionState).toBe("failed")
  })

  it("dials again once the session carries a different token", async () => {
    const store = await freshStore()
    store.getState().connect(user)
    await flush()
    await flush()
    sockets[0].fire("auth:error")

    token = "token-b"
    store.getState().connect(user)
    await flush()
    await flush()
    expect(sockets).toHaveLength(2)
    expect(sockets[1].authToken).toBe("token-b")
  })

  it("never opens a socket without a token", async () => {
    token = ""
    const store = await freshStore()
    store.getState().connect(user)
    await flush()
    expect(sockets).toHaveLength(0)
    expect(store.getState().connectionState).toBe("failed")
    expect(store.getState().isConnecting).toBe(false)
  })
})
