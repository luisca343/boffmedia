import { expect, test } from "vitest"
import { PackRuntime } from "./boffmedia"

test("pack device guidance is optional and bounded", () => {
  expect(PackRuntime.parse({ memoryMib: 8192 })).toEqual({ memoryMib: 8192 })
  const requirements = {
    minRamMib: 8192,
    recommendedRamMib: 16384,
    minThreads: 4,
    minVramMib: 2048,
    freeDiskMib: 5120,
    preset: "balanced",
  }
  expect(PackRuntime.parse({ requirements })).toEqual({ requirements })
  for (const bad of [
    { preset: "bad" },
    { minThreads: 0 },
    { minVramMib: -1 },
    { minRamMib: 1 },
    { recommendedRamMib: 1 },
    { freeDiskMib: 0 },
  ]) {
    expect(PackRuntime.safeParse({ requirements: bad }).success).toBe(false)
  }
})
