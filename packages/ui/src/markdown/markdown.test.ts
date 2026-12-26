import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { Markdown, type MarkdownProps } from "./Markdown"

const render = (children: string, props: Omit<MarkdownProps, "children"> = {}) =>
  renderToStaticMarkup(React.createElement(Markdown, { ...props, children }))

describe("Markdown", () => {
  it("renders headings, bold text and lists instead of their marks", () => {
    const html = render("### Novedades\n\n- **Teras** 0.3.0\n- Mapa nuevo", { breaks: true })
    expect(html).toContain("<h3>Novedades</h3>")
    expect(html).toContain("<strong>Teras</strong>")
    expect(html.match(/<li>/g)).toHaveLength(2)
    expect(html).not.toContain("###")
    expect(html).not.toContain("**")
  })

  it("keeps the lines and paragraphs of a text without Markdown", () => {
    const html = render("Primera línea\nSegunda línea\n\nOtro párrafo", { breaks: true })
    expect(html).toContain("whitespace-pre-line")
    expect(html).toContain("<p>Primera línea\nSegunda línea</p>")
    expect(html).toContain("<p>Otro párrafo</p>")
  })

  it("folds single line breaks unless asked to keep them", () => {
    expect(render("a\nb")).not.toContain("whitespace-pre-line")
  })

  it("never lets raw HTML or an unsafe link through", () => {
    const html = render("<img src=x onerror=alert(1)> [malo](javascript:alert(1))", { breaks: true })
    expect(html).not.toContain("<img")
    expect(html).not.toContain("javascript:")
  })
})
