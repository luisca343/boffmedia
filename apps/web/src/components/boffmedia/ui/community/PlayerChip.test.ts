import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { PlayerChip } from "./PlayerChip"

describe("PlayerChip a11y", () => {
  it("hides the avatar from the accessibility tree in the link variant", () => {
    const html = renderToStaticMarkup(createElement(PlayerChip, { name: "Lucia Tera", handle: "lucia" }))
    expect(html).toContain("<a ")
    expect(html).toMatch(/aria-hidden="true"[^>]*>[\s\S]*<\/span><span class="grid/)
  })
  it("hides the avatar in the plain variant and with a badge", () => {
    const plain = renderToStaticMarkup(createElement(PlayerChip, { name: "Lucia Tera" }))
    expect(plain).toContain('aria-hidden="true"')
    const badged = renderToStaticMarkup(createElement(PlayerChip, { name: "Lucia Tera", badge: createElement("i", null, "x") }))
    expect(badged).toContain('aria-hidden="true"')
  })
})
