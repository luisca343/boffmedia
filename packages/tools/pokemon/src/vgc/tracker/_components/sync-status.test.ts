import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { SyncStatusView, syncBadge } from "./SyncStatusBadge"

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${Object.values(values).join(",")}` : key

const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(SyncStatusView, { status: "synced", pendingCount: 0, onRefresh: () => {}, t, ...props } as never),
  )

describe("syncBadge", () => {
  it("synced is ok", () => {
    expect(syncBadge("synced")).toMatchObject({ tone: "ok", icon: "check" })
  })

  it("syncing is warn and spins", () => {
    expect(syncBadge("syncing")).toMatchObject({ tone: "warn", spin: true })
  })

  it("retrying is warn and spins: a retry in progress is not a failure", () => {
    expect(syncBadge("retrying")).toMatchObject({ tone: "warn", spin: true })
  })

  it("retrying has its own label key, not the error one", () => {
    expect(syncBadge("retrying")?.label).toBe("retrying")
  })

  it("stuck and rejected are bad", () => {
    for (const s of ["stuck", "rejected"] as const) {
      expect(syncBadge(s)?.tone).toBe("bad")
    }
  })

  it("conflict is a bad banner", () => {
    expect(syncBadge("conflict")).toMatchObject({ tone: "bad", banner: true })
  })

  it("the resting states draw nothing", () => {
    expect(syncBadge("local-only")).toBeNull()
    expect(syncBadge("queued")).toBeNull()
  })
})

describe("SyncStatusView", () => {
  it("synced draws an ok badge without a pulse", () => {
    const html = render({ status: "synced" })
    expect(html).toContain("text-ok-fg")
    expect(html).not.toContain("animate-spin")
  })

  it("syncing draws a warn badge with a spinning glyph", () => {
    const html = render({ status: "syncing" })
    expect(html).toContain("text-warn-fg")
    expect(html).toContain("animate-spin")
  })

  it("stuck offers the retry button, a retrying state does not", () => {
    expect(render({ status: "stuck" })).toContain("<button")
    expect(render({ status: "retrying" })).not.toContain("<button")
  })

  it("the pending count rides inside the badge", () => {
    expect(render({ status: "syncing", pendingCount: 3 })).toContain("pending:3")
  })

  it("conflict renders an alert banner with the refresh action", () => {
    const html = render({ status: "conflict", conflictMessage: "Changed elsewhere" })
    expect(html).toContain('role="alert"')
    expect(html).toContain("Changed elsewhere")
    expect(html).toContain("refreshFromCloud")
  })

  it("no text-9 nor a cut size literal in the markup", () => {
    const html = render({ status: "syncing" }) + render({ status: "conflict" })
    expect(html).not.toContain("text-9")
    expect(html).not.toContain("[--cut:")
  })

  it("local-only renders nothing", () => {
    expect(render({ status: "local-only" })).toBe("")
  })
})
