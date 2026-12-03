import { describe, expect, it } from "vitest"
import { isConventionalQueryKey } from "./keys"
import { TOOL_ACCESS_STALE_MS, shouldRefreshOnNavigation, toolAccessQueryKey } from "./toolAccess"

describe("tool access query policy", () => {
  it("uses a conventional key", () => {
    expect(isConventionalQueryKey(toolAccessQueryKey)).toBe(true)
  })
  it("does not refetch on navigation inside the stale window", () => {
    expect(shouldRefreshOnNavigation(1_000, 1_000 + TOOL_ACCESS_STALE_MS - 1)).toBe(false)
  })
  it("refetches on navigation once the window has elapsed", () => {
    expect(shouldRefreshOnNavigation(1_000, 1_000 + TOOL_ACCESS_STALE_MS)).toBe(true)
  })
})
