import { expect, it, vi } from "vitest"

vi.mock("@/services/boffAPI", () => ({
  rotomAuthedGETOrThrow: vi.fn(),
  rotomGETOrThrow: vi.fn(),
}))

import { rotomAuthedGETOrThrow, rotomGETOrThrow } from "@/services/boffAPI"
import { PasaporteService } from "./pasaporteService"

it("sends authentication for the profile read that issues a first passport", async () => {
  await PasaporteService.getProfile("trainer")

  expect(rotomAuthedGETOrThrow).toHaveBeenCalledWith("/pasaporte/profile/trainer")
  expect(rotomGETOrThrow).not.toHaveBeenCalled()
})
