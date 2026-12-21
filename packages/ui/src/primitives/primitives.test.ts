import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { Avatar } from "./avatar"
import { Badge } from "./badge"
import { StatusTag } from "./tag"
import { Button } from "./button"
import { Chip, chipClasses } from "./chip"
import { MODAL_PANEL_END } from "./modal"
import { CodeBlock } from "./code-block"
import { CopyButton, copyFailedToast, copyOrReport, copyToClipboard } from "./copy-button"
import { Empty, ErrorState, LoadingState } from "./empty"
import { Field } from "./field"
import { Input } from "./input"
import { Select } from "./select"
import { DkSelect } from "../datakit/DkSelect"
import { DropZone, filesFromDataTransfer } from "./drop-zone"
import { IconButton } from "./icon-button"
import { SearchInput } from "./search-input"
import { SectionHeader } from "./section-header"
import { Seg } from "./seg"
import { Menu, MenuItemButton } from "./menu"
import { toast } from "./toast"
import { Popover } from "./popover"
import { StatChip } from "./stat-chip"
import { SkeletonStack } from "./skeleton"
import { TABLE_TH, Table, ariaSort, nextSort } from "./table"

vi.mock("./toast", () => ({ toast: vi.fn(), ToastStack: () => null }))

const h = React.createElement
const render = (el: React.ReactElement) => renderToStaticMarkup(el)
const noop = () => {}

describe("SearchInput", () => {
  for (const size of ["sm", "md", "lg"] as const) {
    it(`${size}: input precedes the icon and carries h-control-${size}`, () => {
      const html = render(h(SearchInput, { value: "", onChange: noop, placeholder: "p", size }))
      const input = html.indexOf("<input")
      const icon = html.indexOf("data-search-icon")
      expect(input).toBeGreaterThanOrEqual(0)
      expect(icon).toBeGreaterThan(input)
      expect(html).toContain(`h-control-${size}`)
    })
  }
})

describe("type defaults", () => {
  it("Button defaults to type=button and keeps submit", () => {
    expect(render(h(Button, null, "x"))).toContain('type="button"')
    expect(render(h(Button, { type: "submit" }, "x"))).toContain('type="submit"')
  })
  it("IconButton defaults to type=button", () => {
    expect(render(h(IconButton, { name: "search", "aria-label": "Find" }))).toContain('type="button"')
  })
  it("Seg buttons default to type=button", () => {
    const html = render(h(Seg, { options: [{ value: "a", label: "A" }, { value: "b", label: "B" }], value: "a", onChange: noop }))
    expect(html.match(/<button/g)).toHaveLength(2)
    expect(html.match(/type="button"/g)).toHaveLength(2)
  })
})

describe("Button loading", () => {
  it("is disabled with aria-busy", () => {
    const html = render(h(Button, { loading: true }, "x"))
    expect(html).toContain("disabled")
    expect(html).toContain('aria-busy="true"')
  })
  it("does not fire onClick", () => {
    let calls = 0
    const el = Button({ loading: true, onClick: () => calls++, children: "x" }) as React.ReactElement<{ onClick: (e: unknown) => void }>
    el.props.onClick({})
    expect(calls).toBe(0)
  })
  it("fires onClick when idle", () => {
    let calls = 0
    const el = Button({ onClick: () => calls++, children: "x" }) as React.ReactElement<{ onClick: (e: unknown) => void }>
    el.props.onClick({})
    expect(calls).toBe(1)
  })
})

describe("IconButton", () => {
  it("exposes aria-label and title", () => {
    const html = render(h(IconButton, { name: "search", "aria-label": "Find it" }))
    expect(html).toContain('aria-label="Find it"')
    expect(html).toContain('title="Find it"')
  })
})

describe("Table sort", () => {
  const columns = [
    { key: "name", label: "Name" },
    { key: "pts", label: "Pts", sortable: true },
  ]
  const rows = [{ name: "a", pts: "1" }]
  it("sorted column: th has aria-sort and holds a button", () => {
    const html = render(h(Table, { columns, rows, sort: { key: "pts", dir: 1 }, onSortChange: noop }))
    const th = html.match(/<th[^>]*aria-sort="ascending"[^>]*>[\s\S]*?<\/th>/)
    expect(th).not.toBeNull()
    expect(th![0]).toContain("<button")
  })
  it("descending maps to aria-sort=descending", () => {
    const html = render(h(Table, { columns, rows, sort: { key: "pts", dir: -1 }, onSortChange: noop }))
    expect(html).toContain('aria-sort="descending"')
  })
  it("unsorted columns carry no aria-sort", () => {
    const html = render(h(Table, { columns, rows, sort: null, onSortChange: noop }))
    expect(html).not.toContain("aria-sort")
    expect(html).toContain("<button")
  })
})

describe("DropZone", () => {
  it("filesFromDataTransfer keeps file order", () => {
    const a = { name: "a" } as File
    const b = { name: "b" } as File
    expect(filesFromDataTransfer({ files: [a, b] as unknown as FileList })).toEqual([a, b])
    expect(filesFromDataTransfer(null)).toEqual([])
  })
  it("renders", () => {
    expect(render(h(DropZone, { label: "l", loadedLabel: "ll", onPick: noop, onDrop: noop }))).toContain("<button")
  })
})

describe("Table sort cycle", () => {
  it("goes ascending, descending, then unsorted; another column restarts at ascending", () => {
    expect(nextSort(null, "a")).toEqual({ key: "a", dir: 1 })
    expect(nextSort({ key: "a", dir: 1 }, "a")).toEqual({ key: "a", dir: -1 })
    expect(nextSort({ key: "a", dir: -1 }, "a")).toBeNull()
    expect(nextSort({ key: "a", dir: -1 }, "b")).toEqual({ key: "b", dir: 1 })
  })
})

describe("Table fold", () => {
  const rows = [{ name: "Ash", pts: "9", note: "hi", act: "x" }]
  it("a table without fold hints renders no folded list", () => {
    const html = render(h(Table, { columns: [{ key: "name", label: "Name" }, { key: "pts", label: "Pts", numeric: true }], rows }))
    expect(html).not.toContain("<ul")
    expect(html).not.toContain("max-sm:hidden")
    expect(html).toContain("overflow-x-auto")
  })
  it("a table with hints folds, keeps column labels and a sort control", () => {
    const columns = [
      { key: "name", label: "Name", fold: "title" as const, sortable: true },
      { key: "pts", label: "Pts", numeric: true, fold: "value" as const },
      { key: "note", label: "Note", fold: "meta" as const },
      { key: "act", label: "Actions", srOnly: true, fold: "meta" as const },
    ]
    const html = render(h(Table, { columns, rows, sort: { key: "name", dir: -1 }, onSortChange: noop }))
    expect(html).toContain("<ul")
    expect(html).toContain("max-sm:hidden")
    expect(html).toContain('aria-pressed="true"')
    const list = html.slice(html.indexOf("<ul"))
    expect(list).toContain("Note")
    expect(list).toContain("hi")
    expect(list).toMatch(/sr-only[^>]*>Actions/)
  })
  it("foldBelow=false never folds", () => {
    const html = render(h(Table, { columns: [{ key: "name", label: "Name", fold: "title" as const }], rows, foldBelow: false }))
    expect(html).not.toContain("<ul")
  })
})

describe("StatChip top rule", () => {
  const widths = { sm: "border-t-2", md: "border-t-[3px]", lg: "border-t-[3px]" } as const
  for (const size of ["sm", "md", "lg"] as const) {
    it(`${size}: keeps ${widths[size]} after cn()`, () => {
      expect(render(h(StatChip, { value: "1", label: "L", size }))).toContain(widths[size])
    })
  }
})

describe("StatChip hint", () => {
  it("renders a muted hint that never takes the tone colour, and delta keeps it", () => {
    const html = render(h(StatChip, { value: "1", label: "L", tone: "ok", hint: "of 5", delta: "+2" }))
    expect(html).toContain('<span class="font-mono text-11 text-txt-muted">of 5</span>')
    expect(html).toContain("+2")
    expect(html.match(/text-ok/g)?.length).toBeGreaterThanOrEqual(2)
  })
  it("renders nothing extra without a hint", () => {
    expect(render(h(StatChip, { value: "1", label: "L" }))).not.toContain("font-mono text-11 text-txt-muted")
  })
})

describe("bare custom triggers", () => {
  const items = [{ label: "One" }]
  it("Menu with a span trigger is a focusable role=button", () => {
    const html = render(h(Menu, { items, trigger: h("span", null, "t") }))
    expect(html).toContain('role="button"')
    expect(html).toContain('tabindex="0"')
    expect(html).toContain("focus-ring")
  })
  it("Popover with a span trigger is a focusable role=button", () => {
    const html = render(h(Popover, { trigger: h("span", null, "t"), children: "body" }))
    expect(html).toContain('role="button"')
    expect(html).toContain('tabindex="0"')
    expect(html).toContain("focus-ring")
  })
  it("a native button trigger gets no extra role", () => {
    const html = render(h(Menu, { items, trigger: h("button", { type: "button" }, "t") }))
    expect(html).not.toContain('role="button"')
  })
})

describe("Seg count", () => {
  const html = render(
    h(Seg, {
      options: [
        { value: "all", label: "All", count: 128 },
        { value: "b", label: "B" },
      ],
      value: "all",
      onChange: noop,
    }),
  )
  it("renders the count inside the first button", () => {
    const first = html.match(/<button[\s\S]*?<\/button>/)![0]
    expect(first).toContain("128")
    expect(first).toContain('aria-pressed="true"')
    expect(html.match(/<button[\s\S]*?<\/button>/g)![1]).not.toContain("tabular-nums")
  })
  it("stays a group of pressed buttons, not tabs", () => {
    expect(html).toContain('role="group"')
    expect(html).not.toContain('role="tab"')
  })
})

describe("Badge size", () => {
  it("md is the default", () => {
    const html = render(h(Badge, null, "x"))
    expect(html).toContain("h-[1.375rem]")
    expect(html).toContain("text-10")
  })
  it("lg overrides the caption size and tracking", () => {
    const html = render(h(Badge, { size: "lg", children: "x" }))
    expect(html).toContain("h-7")
    expect(html).toContain("text-11")
    expect(html).not.toContain("text-10")
    expect(html).not.toContain("tracking-caps-wide")
  })
})

describe("CopyButton", () => {
  it("renders a button and a polite status region", () => {
    const sm = render(h(CopyButton, { text: "x" }))
    expect(sm).toContain('type="button"')
    expect(sm).toContain(">copy<")
    expect(sm).toContain('role="status"')
    expect(sm).toContain('aria-live="polite"')
    expect(sm).toContain("h-6")
    expect(sm).toContain("chamfer-8")
    expect(sm).toContain("focus-cut")
    expect(render(h(CopyButton, { text: "x", size: "md" }))).toContain("h-control-sm")
  })
  it("copyToClipboard writes through the given clipboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    await expect(copyToClipboard("x", { writeText })).resolves.toBeUndefined()
    expect(writeText).toHaveBeenCalledWith("x")
  })
  it("rejects when writeText rejects", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"))
    await expect(copyToClipboard("x", { writeText })).rejects.toThrow("denied")
  })
  it("rejects without a clipboard or a document", async () => {
    await expect(copyToClipboard("x", null)).rejects.toThrow("Clipboard unavailable")
  })
})

describe("copy failure path", () => {
  it("a rejected copy calls onError and not the fallback", async () => {
    const onError = vi.fn()
    const fallback = vi.fn()
    const writeText = vi.fn().mockRejectedValue(new Error("denied"))
    await expect(copyOrReport("x", onError, fallback, { writeText })).resolves.toBe(false)
    expect(onError).toHaveBeenCalledTimes(1)
    expect(fallback).not.toHaveBeenCalled()
  })
  it("without onError the fallback runs", async () => {
    const fallback = vi.fn()
    const writeText = vi.fn().mockRejectedValue(new Error("denied"))
    await expect(copyOrReport("x", undefined, fallback, { writeText })).resolves.toBe(false)
    expect(fallback).toHaveBeenCalledTimes(1)
  })
  it("a successful copy reports true and calls neither", async () => {
    const onError = vi.fn()
    const fallback = vi.fn()
    await expect(copyOrReport("x", onError, fallback, { writeText: vi.fn().mockResolvedValue(undefined) })).resolves.toBe(true)
    expect(onError).not.toHaveBeenCalled()
    expect(fallback).not.toHaveBeenCalled()
  })
  it("the default failure feedback toasts the translated copyFailed title", () => {
    copyFailedToast((k) => `T:${k}`)
    expect(toast).toHaveBeenCalledWith({ title: "T:copyFailed", tone: "bad" })
  })
})

describe("MenuItemButton", () => {
  it("checked items are menuitemradio with aria-checked", () => {
    const on = render(h(MenuItemButton, { it: { label: "A", checked: true }, active: true }))
    expect(on).toContain('role="menuitemradio"')
    expect(on).toContain('aria-checked="true"')
    expect(on).toContain('tabindex="0"')
    const off = render(h(MenuItemButton, { it: { label: "B", checked: false }, active: false }))
    expect(off).toContain('role="menuitemradio"')
    expect(off).toContain('aria-checked="false"')
    expect(off).toContain('tabindex="-1"')
  })
  it("plain items stay menuitem without aria-checked", () => {
    const html = render(h(MenuItemButton, { it: { label: "C" }, active: false }))
    expect(html).toContain('role="menuitem"')
    expect(html).not.toContain("aria-checked")
  })
})

describe("Seg strip", () => {
  it("scrolls horizontally and options carry the inset focus recipe", () => {
    const html = render(h(Seg, { options: [{ value: "a", label: "A" }, { value: "b", label: "B" }], value: "a", onChange: noop }))
    expect(html).toContain("overflow-x-auto")
    expect(html.match(/focus-inset/g)).toHaveLength(2)
    expect(html).toContain("flex-none")
  })
})

describe("Table recipe", () => {
  it("TABLE_TH is the th class of a rendered Table", () => {
    const html = render(h(Table, { columns: [{ key: "a", label: "A" }], rows: [{ a: "1" }] }))
    const cls = html.match(/<th[^>]*class="([^"]*)"/)![1]
    expect(cls.split(" ")).toEqual(expect.arrayContaining(TABLE_TH.split(" ")))
  })
  it("ariaSort maps direction", () => {
    expect(ariaSort(true, -1)).toBe("descending")
    expect(ariaSort(true, 1)).toBe("ascending")
    expect(ariaSort(false, 1)).toBeUndefined()
  })
})

describe("SkeletonStack", () => {
  it("is one status region with aria-hidden bars", () => {
    const html = render(h(SkeletonStack, { rows: 3 }))
    expect(html.match(/role="status"/g)).toHaveLength(1)
    expect(html.match(/<span aria-hidden="true"/g)).toHaveLength(3)
  })
})

describe("CodeBlock copy", () => {
  it("renders exactly one CopyButton when copyText is set", () => {
    const html = render(h(CodeBlock, { lines: ["abc"], copyText: "abc" }))
    expect(html.match(/role="status"/g)).toHaveLength(1)
  })
})

describe("Menu items", () => {
  it("MenuItem checked/tone compile and the closed menu renders its trigger only", () => {
    const html = render(
      h(Menu, { items: [{ label: "A", checked: true, tone: "ok" as const }], "aria-label": "m" }),
    )
    expect(html).toContain("aria-haspopup")
  })
})

describe("SectionHeader", () => {
  it("renders an h2 by default, with the thread and no optional parts", () => {
    const html = render(h(SectionHeader, { title: "Torneos" }))
    expect(html).toMatch(/<h2 class="[^"]*font-display[^"]*">Torneos<\/h2>/)
    expect(html).toContain('aria-hidden="true"')
    expect(html).not.toContain("tracking-caps-wide")
  })
  it("as h3, id on the heading, count / description / actions", () => {
    const html = render(
      h(SectionHeader, { title: "T", as: "h3", id: "hd", count: 4, description: "Desc", actions: h("button", { type: "button" }, "Go") }),
    )
    expect(html).toMatch(/<h3 id="hd" class=/)
    expect(html).toContain(">4<")
    expect(html).toContain("Desc")
    expect(html).toContain('<div class="flex flex-none items-center gap-2"><button')
  })
  it("a count of 0 still renders", () => {
    expect(render(h(SectionHeader, { title: "T", count: 0 }))).toContain(">0<")
  })
  it("panel level is the 20px header", () => {
    const html = render(h(SectionHeader, { title: "T", level: "panel" }))
    expect(html).toContain("text-20")
    expect(html).toContain("pl-3")
    expect(html).toContain("gap-x-3")
    expect(html).not.toContain("clamp")
    expect(render(h(SectionHeader, { title: "T" }))).toContain("clamp")
  })
})

describe("Avatar hue and ring", () => {
  it("hue sets --avatar-h and the tint classes, not the neutral ones", () => {
    const html = render(h(Avatar, { hue: 210, children: "AB" }))
    expect(html).toContain("--avatar-h:210")
    expect(html).toContain("text-[color-mix(in_srgb,hsl(var(--avatar-h)_70%_52%)_62%,var(--text))]")
    expect(html).toContain("border-[hsl(var(--avatar-h)_45%_45%)]")
    expect(html).not.toContain("bg-panel-2")
    expect(html).not.toContain("border-line-2")
  })
  it("hue 0 is a hue", () => {
    expect(render(h(Avatar, { hue: 0, children: "A" }))).toContain("--avatar-h:0")
  })
  it("ring comes after hue and wins the border", () => {
    const html = render(h(Avatar, { hue: 120, ring: true, children: "A" }))
    expect(html).toContain("border-accent")
    expect(html).not.toContain("border-[hsl(var(--avatar-h)_45%_45%)]")
    expect(html).toContain("[--cut-line:var(--accent)]")
  })
  it("keeps a caller style next to the hue", () => {
    const html = render(h(Avatar, { hue: 10, style: { opacity: 0.5 }, children: "A" }))
    expect(html).toContain("opacity:0.5")
    expect(html).toContain("--avatar-h:10")
  })
  it("renders children when src is null", () => {
    expect(render(h(Avatar, { src: null, children: h("b", null, "child") }))).toContain("<b>child</b>")
    expect(render(h(Avatar, { src: null, children: "AB" }))).not.toContain("<img")
  })
})

describe("Field label association", () => {
  it("uses label htmlFor and no aria-label when the control has an explicit id", () => {
    const html = render(h(Field, { label: "Email", children: h(Input, { id: "email" }) }))
    expect(html).toContain('<label for="email"')
    expect(html).not.toContain("aria-label")
    expect(html).not.toContain("aria-hidden")
  })
  it("keeps aria-label on the control, and a hidden label, when there is no id", () => {
    const html = render(h(Field, { label: "Email", children: h(Input, {}) }))
    expect(html).toContain('aria-label="Email"')
    expect(html).not.toContain("for=")
  })
})

describe("Field label inside", () => {
  const frame = (size?: "sm" | "md" | "lg") =>
    render(h(Field, { label: "Desde", labelPosition: "inside", size, children: h(Input, { type: "date" }) }))
  it("frame height and chamfer follow size", () => {
    expect(frame()).toContain("h-control-md chamfer-8")
    expect(frame("sm")).toContain("h-control-sm chamfer-8")
    expect(frame("sm")).toContain("px-2.5")
    expect(frame("lg")).toContain("h-control-lg chamfer-12")
    expect(frame("lg")).toContain("px-4")
  })
  it("label is a <label for> matching the control id, never wraps or shrinks", () => {
    const html = frame("sm")
    const id = /<input[^>]* id="([^"]+)"/.exec(html)?.[1]
    expect(id).toBeTruthy()
    expect(html).toContain(`<label for="${id}"`)
    expect(html).toContain("shrink-0 whitespace-nowrap")
    expect(html).not.toContain("aria-label")
  })
  it("control is stripped of its own frame and height", () => {
    const html = frame("sm")
    expect(html).toContain("h-full")
    expect(html).not.toMatch(/<input[^>]*h-control/)
  })
  it("hint and error wire aria-describedby and aria-invalid", () => {
    const html = render(h(Field, { label: "Desde", labelPosition: "inside", error: "Mal", children: h(Input, {}) }))
    expect(html).toContain("aria-describedby")
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain("border-bad")
  })
  it("dims the label cell when the control is disabled", () => {
    // Child selector first: the reverse order compiles to `> label:has(:disabled)` and never matches.
    expect(frame()).toContain("[&amp;&gt;label]:has-[:disabled]:opacity-disabled")
    expect(frame()).not.toContain("has-[:disabled]:[&amp;&gt;label]")
  })
  it("Select inside: label for the select, no duplicate aria-label, explicit one wins", () => {
    const html = render(h(Select, { label: "Formato", labelPosition: "inside", size: "sm", options: ["a"] }))
    const id = /<select[^>]* id="([^"]+)"/.exec(html)?.[1]
    expect(html).toContain(`<label for="${id}"`)
    expect(html).not.toContain("aria-label")
    expect(html).toContain("h-control-sm chamfer-8")
    expect(html).toContain("pr-8")
    const named = render(h(Select, { label: "Formato", labelPosition: "inside", "aria-label": "Otro", options: ["a"] }))
    expect(named).toContain('aria-label="Otro"')
  })
  it("Select inside: className sizes the wrapper, not the native select", () => {
    const html = render(h(Select, { label: "F", labelPosition: "inside", className: "w-full sm:min-w-[14rem]", options: ["a"] }))
    expect(html).toMatch(/^<div class="group grid[^"]*w-full sm:min-w-\[14rem\]"/)
    expect(html).not.toMatch(/<select[^>]*sm:min-w-/)
  })
  it("Select on top or without label keeps className on the native select", () => {
    expect(render(h(Select, { label: "F", className: "max-w-xs", options: ["a"] }))).toMatch(/<select[^>]*max-w-xs/)
    expect(render(h(Select, { className: "max-w-xs", options: ["a"] }))).toMatch(/^<select[^>]*max-w-xs/)
  })
  it("Select on top keeps its derived aria-label", () => {
    expect(render(h(Select, { label: "Formato", options: ["a"] }))).toContain('aria-label="Formato"')
  })
  it("DkSelect: label gives an inside 32px frame with the width limit on the wrapper", () => {
    const html = render(h(DkSelect, { label: "Formato", value: "a", options: ["a"], onChange: noop, minWidth: "8rem" }))
    expect(html).toContain("<label for=")
    expect(html).toContain("h-control-sm chamfer-8")
    expect(html).toMatch(/^<div style="min-width:8rem" class="max-w-full sm:max-w-\[25rem\]"/)
    expect(html).not.toMatch(/<select[^>]*max-w-/)
  })
  it("DkSelect without label keeps the bare select", () => {
    const html = render(h(DkSelect, { value: "a", options: ["a"], onChange: noop, "aria-label": "Fmt" }))
    expect(html).not.toContain("<label")
    expect(html).toContain('aria-label="Fmt"')
    expect(html).toMatch(/<select[^>]*max-w-\[17\.5rem\]/)
  })
})

describe("state titleAs", () => {
  it("defaults to h2 and can be h1, h3 or p on all three states", () => {
    expect(render(h(Empty, { title: "A" }))).toContain("<h2")
    expect(render(h(Empty, { title: "A", titleAs: "h1" }))).toContain("<h1")
    expect(render(h(Empty, { title: "A", titleAs: "h1" }))).not.toContain("<h2")
    expect(render(h(ErrorState, { title: "A", titleAs: "h3" }))).toContain("<h3")
    const p = render(h(LoadingState, { title: "A", titleAs: "p" }))
    expect(p).not.toContain("<h2")
    expect(p).toContain("<p")
  })
})

describe("Badge pulse", () => {
  it("draws a pulsing dot on any tone without the live fill", () => {
    const html = render(h(Badge, { tone: "neutral", pulse: true, children: "x" }))
    expect(html).toContain("<i ")
    expect(html).toContain("animate-[bm-pulse")
    expect(html).toContain("motion-reduce:animate-none")
    expect(html).toContain("bg-neutral-tint")
    expect(html).not.toContain("bg-accent")
  })
  it("absent: no dot, no animation, and dot alone stays still", () => {
    expect(render(h(Badge, { children: "x" }))).not.toContain("<i ")
    expect(render(h(Badge, { dot: true, children: "x" }))).not.toContain("animate-")
    expect(render(h(Badge, { pulse: false, children: "x" }))).toBe(render(h(Badge, { children: "x" })))
  })
  it("live keeps its solid fill and the same pulse", () => {
    const html = render(h(Badge, { live: true, children: "x" }))
    expect(html).toContain("bg-accent")
    expect(html).toContain("animate-[bm-pulse_2s")
  })
})

describe("Chip tone", () => {
  it("selected ok: leading bar, label and frame take the tone", () => {
    const html = render(h(Chip, { selected: true, tone: "ok", onClick: noop, children: "Win" }))
    expect(html).toContain("bg-ok")
    expect(html).toContain("text-ok")
    expect(html).not.toContain("text-txt ")
    expect(html).toContain("border-[color-mix(in_srgb,var(--ok)_50%,transparent)]")
    expect(html).toContain("[--cut-line:color-mix(in_srgb,var(--ok)_50%,transparent)]")
    expect(html).toContain('aria-pressed="true"')
  })
  it("every status tone has its own line", () => {
    for (const tone of ["warn", "bad", "info"] as const) {
      expect(render(h(Chip, { selected: true, tone, children: "x" }))).toContain(`var(--${tone})_50%`)
    }
  })
  it("default is unchanged: tone absent equals accent, with no tone line", () => {
    const base = render(h(Chip, { selected: true, onClick: noop, children: "x" }))
    expect(render(h(Chip, { selected: true, tone: "accent", onClick: noop, children: "x" }))).toBe(base)
    expect(base).toContain("bg-accent")
    expect(base).toContain("text-txt")
    expect(base).not.toContain("color-mix")
  })
  it("an unselected chip ignores the tone", () => {
    expect(render(h(Chip, { tone: "bad", children: "x" }))).toBe(render(h(Chip, { children: "x" })))
  })
  it("chipClasses is untouched by tone (ChipGroup keeps its chassis)", () => {
    expect(chipClasses(true)).not.toContain("color-mix")
    expect(chipClasses(true)).toContain("text-txt")
  })
})

describe("Seg disabled and title", () => {
  const opts = [
    { value: "a", label: "A" },
    { value: "b", label: "B", disabled: true, title: "Not here" },
  ]
  const html = render(h(Seg, { options: opts, value: "a", onChange: noop }))
  const buttons = html.match(/<button[\s\S]*?<\/button>/g)!
  it("a disabled option is a disabled, dimmed button with a tooltip", () => {
    expect(buttons[1]).toContain("disabled")
    expect(buttons[1]).toContain("opacity-disabled")
    expect(buttons[1]).toContain('title="Not here"')
    expect(buttons[1]).toContain('aria-pressed="false"')
  })
  it("a disabled option never calls onChange", () => {
    let calls = 0
    const el = Seg({ options: opts, value: "a", onChange: () => calls++ }) as React.ReactElement<{ children: React.ReactElement[] }>
    const [a, b] = el.props.children as unknown as React.ReactElement<{ onClick?: () => void }>[]
    expect(b.props.onClick).toBeUndefined()
    a.props.onClick!()
    expect(calls).toBe(1)
  })
  it("default is unchanged: the first button carries no disabled, title or dimming", () => {
    expect(buttons[0]).not.toContain("disabled")
    expect(buttons[0]).not.toContain("title=")
    expect(buttons[0]).not.toContain("opacity-disabled")
  })
})

describe("Modal end placement", () => {
  it("the drawer panel is full height, square and ruled on its left edge", () => {
    expect(MODAL_PANEL_END).toContain("h-dvh")
    expect(MODAL_PANEL_END).toContain("border-l")
    expect(MODAL_PANEL_END).not.toContain("cut-corner")
    expect(MODAL_PANEL_END).not.toContain("corner-16")
  })
})

describe("StatusTag", () => {
  it("is a sentence-case 13px label with no box and no mono", () => {
    const html = render(h(StatusTag, { tone: "warn", children: "x" }))
    expect(html).toContain("text-13")
    expect(html).toContain("text-warn-fg")
    expect(html).not.toContain("uppercase")
    expect(html).not.toContain("font-mono")
    expect(html).not.toContain("bg-warn-tint")
  })
  it("draws a dot or an icon, and merges className last", () => {
    expect(render(h(StatusTag, { dot: true, children: "x" }))).toContain("<i ")
    expect(render(h(StatusTag, { icon: "check", children: "x" }))).toContain("<svg")
    expect(render(h(StatusTag, { className: "text-txt", children: "x" }))).toContain("text-txt")
  })
})
