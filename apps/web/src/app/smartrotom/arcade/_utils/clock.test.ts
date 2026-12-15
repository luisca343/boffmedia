import { describe, expect, it } from "vitest"
import { clockFromLabel } from "./clock"

describe("clockFromLabel", () => {
  it("turns hours and minutes into h:mm", () => {
    expect(clockFromLabel("12h 24m")).toBe("12:24")
    expect(clockFromLabel("3h 5m")).toBe("3:05")
  })
  it("reads minutes alone as 0:mm and folds days into hours", () => {
    expect(clockFromLabel("45m")).toBe("0:45")
    expect(clockFromLabel("2d 3h")).toBe("51:00")
  })
  it("shows dashes when there is no countdown", () => {
    expect(clockFromLabel(null)).toBe("--:--")
  })
})
