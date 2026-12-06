import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { TxSection } from "./TxSection"

const h = React.createElement

// The markup TxSection rendered before it was rebuilt on SectionHeader (phase 3, dd12),
// with the same props. Class order may differ; the class SETS must not.
const BEFORE =
  '<section class="mt-11 first:mt-0"><div class="mb-[1.125rem] flex flex-wrap items-center gap-x-4 gap-y-2">' +
  "<h2 class=\"relative flex-none pl-[0.9375rem] font-display text-[clamp(1.5rem,4vw,1.875rem)] font-extrabold italic uppercase leading-[0.92] before:absolute before:left-0 before:top-[0.14em] before:bottom-[0.06em] before:w-1 before:bg-gradient-to-b before:from-accent before:to-[color-mix(in_srgb,var(--accent)_30%,transparent)] before:content-[&#x27;&#x27;]\">Title</h2>" +
  '<span aria-hidden="true" class="min-w-0 flex-1 border-t border-dashed border-line"></span>' +
  '<span class="font-mono text-11 font-semibold uppercase leading-none tracking-caps inline-flex flex-none items-center gap-[0.4375rem] text-txt-dim [&amp;_svg]:text-info">Desc</span>' +
  '<span class="font-mono text-11 font-semibold uppercase leading-none flex-none tracking-caps-wide text-txt-muted">3</span>' +
  "</div>body</section>"

const classSets = (html: string) =>
  [...html.matchAll(/<(\w+)([^>]*?)class="([^"]*)"/g)].map((m) => `${m[1]}:${m[3].split(/\s+/).filter(Boolean).sort().join(" ")}`)

describe("TxSection", () => {
  it("renders the same element tree and class sets as before SectionHeader", () => {
    const html = renderToStaticMarkup(h(TxSection, { title: "Title", description: "Desc", count: 3, children: "body" }))
    expect(classSets(html)).toEqual(classSets(BEFORE))
    expect(html.replace(/class="[^"]*"/g, "")).toBe(BEFORE.replace(/class="[^"]*"/g, ""))
  })
})
