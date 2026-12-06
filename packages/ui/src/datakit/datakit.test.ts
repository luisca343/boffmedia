import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { DK_LIVE_BADGE, DkLive, DkUpdated, type DkLiveStatus } from "./DkLive"
import { DkType } from "./DkType"
import { DkTable } from "./DkTable"
import { DkStepper } from "./DkExtras"
import { DkPin } from "./DkFlag"
import { DkBarList } from "./DkBarList"
import * as barrel from "./index"

const h = React.createElement
const render = (el: React.ReactElement) => renderToStaticMarkup(el)
const statuses = Object.keys(DK_LIVE_BADGE) as DkLiveStatus[]
const noop = () => {}

describe("DkLive", () => {
  const html = (status: DkLiveStatus) => render(h(DkLive, { status }))

  it("live is the solid accent badge with a pulsing dot", () => {
    const m = html("live")
    expect(m).toContain("bg-accent")
    expect(m).toContain("text-accent-ink")
    expect(m).toContain("animate-[bm-pulse")
  })
  it("playing is warn with a static dot", () => {
    const m = html("playing")
    expect(m).toContain("bg-warn-tint")
    expect(m).toContain("text-warn-fg")
    expect(m).toContain("<i ")
    expect(m).not.toContain("animate-[")
  })
  it("pending and soon are info without a dot", () => {
    for (const s of ["pending", "soon"] as const) {
      expect(html(s)).toContain("bg-info-tint")
      expect(html(s)).not.toContain("<i ")
    }
  })
  it("final and done are neutral", () => {
    for (const s of ["final", "done"] as const) expect(html(s)).toContain("bg-neutral-tint")
  })
  it("carries none of the old hand-drawn pill classes", () => {
    for (const s of statuses) {
      const m = html(s)
      expect(m).not.toContain("text-ok")
      expect(m).not.toContain("bg-ok-soft")
      expect(m).not.toContain("--cut-line")
      expect(m).not.toContain("[--cut:3px]")
    }
  })
  it("size sm renders the same as md", () => {
    expect(render(h(DkLive, { status: "playing", size: "sm" }))).toBe(render(h(DkLive, { status: "playing", size: "md" })))
  })
  it("an unknown status renders neutral, never live", () => {
    const m = render(h(DkLive, { status: "nope" }))
    expect(m).toBe(html("final"))
    expect(m).toContain("bg-neutral-tint")
    expect(m).not.toContain("bg-accent")
    expect(m).not.toContain("animate-[bm-pulse")
  })
  it("an omitted status is live", () => {
    expect(render(h(DkLive, {}))).toBe(html("live"))
  })
})

describe("DkUpdated", () => {
  it("keeps the relative time in lower case inside the caption", () => {
    const m = render(h(DkUpdated, { updatedAt: Date.now() }))
    expect(m).toContain("uppercase")
    expect(m).toMatch(/<span[^>]*class="normal-case"/)
  })
})

describe("DkType", () => {
  it("has no text-9 in either size", () => {
    expect(render(h(DkType, { type: "Fire" }))).not.toContain("text-9")
    expect(render(h(DkType, { type: "Fire", small: true }))).not.toContain("text-9")
  })
})

describe("DkTable", () => {
  const table = (sortKey: string | undefined) =>
    render(
      h(
        DkTable,
        { columns: [{ key: "elo", label: "Elo", sortable: true }, { key: "name", label: "Name" }], sortKey, sortDir: "desc", onSort: noop, children: h("tbody") },
      ),
    )

  it("marks the sorted header with aria-sort and renders a real button", () => {
    const m = table("elo")
    expect(m).toContain('aria-sort="descending"')
    const th = m.slice(m.indexOf("<th"), m.indexOf("</th>"))
    expect(th).toContain("<button")
    expect(th).toContain('type="button"')
  })
  it("leaves unsorted and non-sortable headers without aria-sort", () => {
    expect(table(undefined)).not.toContain("aria-sort")
  })
  it("draws the header with the shared table recipe", () => {
    const m = table("elo")
    expect(m).toContain("border-b-2")
    expect(m).toContain("z-local-2")
    expect(m).not.toContain("text-9")
  })
})

describe("DkStepper", () => {
  const steps = [
    { value: "a", label: "R1", status: "done" as const },
    { value: "b", label: "R2", status: "live" as const },
    { value: "c", label: "R3", status: "pending" as const },
  ]
  const m = render(h(DkStepper, { steps, value: "b", onChange: noop }))

  it("is a group of three pressed-state buttons, not tabs", () => {
    expect(m).toContain('role="group"')
    expect(m.match(/aria-pressed=/g)).toHaveLength(3)
    expect(m).not.toContain('role="tab"')
  })
  it("marks the live round with the bm-blink dot", () => {
    expect(m).toContain("bm-blink")
    expect(m).not.toContain("dk-pulse")
  })
})

describe("DkPin", () => {
  it("checked sets aria-pressed", () => {
    expect(render(h(DkPin, { checked: true }))).toContain('aria-pressed="true"')
    expect(render(h(DkPin, {}))).toContain('aria-pressed="false"')
  })
  it("has a 32px hit box", () => {
    expect(render(h(DkPin, {}))).toContain("size-control-sm")
  })
})

describe("DkBarList", () => {
  it("renders the leading slot and gives the row button a focus style", () => {
    const m = render(h(DkBarList, { items: [{ name: "Move", pct: 40, leading: h("i", { "data-lead": "x" }), onClick: noop }] }))
    expect(m).toContain("data-lead")
    expect(m).toContain("focus-inset")
  })
})

describe("barrel", () => {
  it("no longer exports the primitives it handed over", () => {
    const gone = ["DkSeg", "DkStat", "DkChip", "DkEmpty", "DkSkel", "DkSkelList", "DkCopy", "useDkToast"]
    for (const name of gone) expect(name in barrel).toBe(false)
    expect("DkSplit" in barrel).toBe(true)
  })
})

describe("DkTable sort default", () => {
  it("sortKey without sortDir reads descending", () => {
    const html = renderToStaticMarkup(
      React.createElement(DkTable, { columns: [{ key: "a", label: "A", sortable: true }], sortKey: "a", onSort: () => {}, children: null }),
    )
    expect(html).toContain('aria-sort="descending"')
  })
  it("sortDir asc reads ascending", () => {
    const html = renderToStaticMarkup(
      React.createElement(DkTable, { columns: [{ key: "a", label: "A", sortable: true }], sortKey: "a", sortDir: "asc", onSort: () => {}, children: null }),
    )
    expect(html).toContain('aria-sort="ascending"')
  })
})

describe("DkTable compact", () => {
  const cols = [{ key: "a", label: "A" }]
  const html = (compact?: boolean) => render(h(DkTable, { columns: cols, compact, children: h("tbody") }))
  it("swaps the td padding and size and styles body row headers", () => {
    const m = html(true)
    expect(m).toContain("[&amp;_td]:px-1.5")
    expect(m).toContain("[&amp;_td]:py-1")
    expect(m).toContain("[&amp;_td]:text-12")
    expect(m).not.toContain("[&amp;_td]:px-3")
    expect(m).not.toContain("[&amp;_td]:py-[0.5625rem]")
    expect(m).not.toContain("[&amp;_td]:text-13")
    expect(m).toContain("[&amp;_tbody_th]:px-2")
    expect(m).toContain("[&amp;_tbody_th]:text-left")
  })
  it("keeps the sticky column header", () => {
    const m = html(true)
    expect(m).toContain('scope="col"')
    expect(m).toContain("sticky top-0")
    expect(m).toContain("z-local-2")
  })
  it("default is unchanged: compact absent or false renders the same markup", () => {
    expect(html(false)).toBe(html())
    expect(html()).toContain("[&amp;_td]:px-3")
    expect(html()).not.toContain("tbody_th")
    expect(html()).not.toContain("px-1.5")
  })
})
