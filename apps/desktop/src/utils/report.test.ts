import { expect, it, vi } from "vitest"
import { MOCK_SETTINGS } from "../services/mock"
import { buildSupportReport } from "./report"

vi.mock("../i18n", () => ({ translate: (_ns: string, key: string) => key }))

it("uses the effective run and excludes secrets and unrelated output", () => {
  const report = buildSupportReport({
    runtime: null,
    game: {
      kind: "idle",
      runId: "current",
      details: {
        version: "v1",
        minecraft: "1.21",
        loader: "fabric",
        heap: 4377,
        java: "C:\\Users\\Private\\bin\\java.exe",
        broken: [],
      },
    },
    pack: null,
    settings: MOCK_SETTINGS,
    logs: [
      { runId: "old", source: "game", level: "info", ts: 1, text: "unrelated" },
      { runId: "current", source: "game", level: "info", ts: 2, text: "ready --accessToken secret" },
    ],
  })
  expect(report).toContain("4377 MiB")
  expect(report).toContain("ready")
  expect(report).not.toMatch(/unrelated|secret|Private/)
})
