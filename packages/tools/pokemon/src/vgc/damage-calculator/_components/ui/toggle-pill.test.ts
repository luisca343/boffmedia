import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { TogglePill } from "./TogglePill"

const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(TogglePill, { label: "Rain", onClick: () => {}, ...props }))

describe("TogglePill", () => {
  it("selected draws the Chip chassis at the 32px rung, pressed", () => {
    const html = render({ selected: true })
    expect(html).toContain("h-control-sm")
    expect(html).toContain('aria-pressed="true"')
  })

  it("unselected is not pressed", () => {
    expect(render({ selected: false })).toContain('aria-pressed="false"')
  })

  it("a tone re-points the accent on a wrapper instead of a new variant", () => {
    const html = render({ selected: true, tone: "var(--info)" })
    expect(html).toContain("--accent:var(--info)")
  })
})
