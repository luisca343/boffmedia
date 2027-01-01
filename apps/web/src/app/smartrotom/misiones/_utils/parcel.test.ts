import { expect, it } from "vitest"
import { parcelState } from "./parcel"

it("only offers to finish when this page saw a handover and the lock has expired", () => {
  expect(parcelState("pendiente", false, false)).toBe("collect")
  expect(parcelState("pendiente", true, true)).toBe("sending")
  expect(parcelState("entregando", true, true)).toBe("sending")
  expect(parcelState("entregando", true, false)).toBe("delay")
  expect(parcelState("entregando", false, false)).toBe("delivering")
  expect(parcelState("pendiente", true, false)).toBe("finish")
  for (const handed of [true, false])
    for (const waiting of [true, false]) expect(parcelState("recogido", handed, waiting)).toBe("done")
})
