import { afterEach, describe, expect, it, vi } from "vitest"
import { roadService } from "./mcefApi"

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("SmartRotom service", () => {
  it("supports older servers", async () => {
    vi.stubGlobal("window", {})
    expect(await roadService({action:"read"})).toBe("unsupported")
  })
  it("sends only an opaque reference and a one-use action ticket", async () => {
    const bridge = vi.fn(({onSuccess}) => onSuccess(JSON.stringify({enabled:true,result:"ok"})))
    vi.stubGlobal("window", { mcefQuery:bridge })
    const data = {action:"confirm" as const, ref:"v",ticket:"t",actor:"foreign"}
    expect(await roadService(data)).toMatchObject({result:"ok"})
    expect(JSON.parse(bridge.mock.calls[0][0].request)).toEqual({query:"ROAD_SERVICE",action:"confirm",ref:"v",ticket:"t"})
  })
  it("does not resend a mutation if the reply is lost", async () => {
    vi.useFakeTimers()
    const bridge=vi.fn()
    vi.stubGlobal("window", {mcefQuery:bridge})
    const write=roadService({action:"confirm",ref:"v",ticket:"t"})
    await vi.advanceTimersByTimeAsync(6600)
    expect(await write).toBeNull()
    expect(bridge).toHaveBeenCalledTimes(1)
  })
})
