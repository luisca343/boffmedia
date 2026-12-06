import plugin from "tailwindcss/plugin"

// The Boffmedia v3 design-system layer, shared by apps/web and any other host
// that renders @boffmedia/ui. Everything here is token→var() mapping only; the
// values live in `base.css`, which the host must also load.
//
// SCOPE RULE: only tokens the v3 primitives actually reference belong here.
// The 14 app namespaces (sb, ca, nt, sr, pk, mw, ar, pc, ms, ft, gt, wp, rk,
// ps) stay in apps/web — @boffmedia/ui references none of them.

export const fontFamily = {
  display: ["Saira Condensed", "Arial Narrow", "sans-serif"],
  body: ["Saira", "ui-sans-serif", "system-ui", "sans-serif"],
  mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
}

/**
 * A design token, with working `/opacity` modifiers.
 *
 * Every token here is a `var(--x)` holding a hex or rgba. Tailwind cannot apply
 * an opacity modifier to that: `parseColor("var(--bad)")` returns null and the
 * utility is dropped from the build ENTIRELY — silently. `border-bad/40` emitted
 * no CSS at all, and because tailwind-merge treats it as a border-color class it
 * also stripped whatever real colour it replaced, leaving `border-color` to fall
 * back to `currentColor`. That is how a danger panel got a white border.
 *
 * A function token gets called by Tailwind with the alpha it wants, so we can
 * answer with `color-mix`. Base utilities are deliberately left byte-identical:
 * for those Tailwind passes its own `var(--tw-*-opacity)` variable, and wrapping
 * every colour in the codebase in a `color-mix` to support a modifier nobody
 * used there would be a much larger change than the bug warrants.
 */
/** Tailwind passes the alpha as a CSS string for most utilities, but the
 *  gradient plugin's `transparentTo()` passes the NUMBER 0 — so this is not
 *  always a string, and must never be treated as one without coercing. */
type Alpha = { opacityValue?: string | number }

/** Tailwind calls a colour function at build time with the alpha it wants, but
 *  its published types only model plain strings — so the return is cast. The
 *  cast is contained here so both consuming configs stay type-clean. */
const tok = (value: string): string =>
  (({ opacityValue }: Alpha = {}) => {
    if (opacityValue === undefined) return value
    const alpha = String(opacityValue)
    // A base utility: Tailwind hands us its own `--tw-*-opacity` variable and
    // sets it to 1. Answer with the plain token so every existing colour
    // utility in the codebase keeps byte-identical output.
    if (alpha.startsWith("var(--tw-")) return value
    return `color-mix(in srgb, ${value} calc(${alpha} * 100%), transparent)`
  }) as unknown as string

export const colors = {
  // ── Surfaces ──────────────────────────────────────────────────────────────
  // bg-base, bg-base-2, bg-base-deep
  base: tok("var(--bg)"),
  "base-2": tok("var(--bg-2)"),
  "base-deep": tok("var(--bg-deep)"),
  panel: {
    DEFAULT: tok("var(--panel)"),
    2: tok("var(--panel-2)"),
  },

  // ── Hairlines / borders ───────────────────────────────────────────────────
  // border-line, border-line-2
  line: {
    DEFAULT: tok("var(--line)"),
    2: tok("var(--line-2)"),
    // Decoration dim (borders, bars, strokes). Text uses txt-dim.
    dim: tok("var(--line-dim)"),
  },

  // ── Text ──────────────────────────────────────────────────────────────────
  // text-txt, text-txt-muted, text-txt-dim
  txt: {
    DEFAULT: tok("var(--text)"),
    muted: tok("var(--muted)"),
    dim: tok("var(--dim)"),
    soft: tok("var(--text-soft)"),
  },

  // ── Brand accent (orange) ─────────────────────────────────────────────────
  // bg-accent, text-accent, bg-accent-soft, border-accent-line
  accent: {
    DEFAULT: tok("var(--accent)"),
    bright: tok("var(--accent-bright)"),
    soft: tok("var(--accent-soft)"),
    line: tok("var(--accent-line)"),
    ink: tok("var(--naranja-ink)"),
    tint: tok("var(--accent-tint)"),
    fg: tok("var(--accent-fg)"),
  },

  // ── Status ────────────────────────────────────────────────────────────────
  ok: {
    DEFAULT: tok("var(--ok)"),
    soft: tok("var(--ok-soft)"),
    tint: tok("var(--ok-tint)"),
    fg: tok("var(--ok-fg)"),
  },
  warn: {
    DEFAULT: tok("var(--warn)"),
    soft: tok("var(--warn-soft)"),
    tint: tok("var(--warn-tint)"),
    fg: tok("var(--warn-fg)"),
  },
  bad: {
    DEFAULT: tok("var(--bad)"),
    soft: tok("var(--bad-soft)"),
    tint: tok("var(--bad-tint)"),
    fg: tok("var(--bad-fg)"),
    text: tok("var(--bad-text)"),
  },
  info: {
    DEFAULT: tok("var(--info)"),
    soft: tok("var(--info-soft)"),
    tint: tok("var(--info-tint)"),
    fg: tok("var(--info-fg)"),
  },
  neutral: {
    tint: tok("var(--neutral-tint)"),
    fg: tok("var(--neutral-fg)"),
  },
  // Legacy alias of info; phase 2 migrates users.
  signal: {
    DEFAULT: tok("var(--info)"),
    soft: tok("var(--info-soft)"),
  },
}

/** The cut ladder: which size classes exist per shape family (dd7).
 *  chamfer-N sets --cut-tag (pairs with .cut-tag / .cut-frame-tag), corner-N sets
 *  --cut-lg, slant-N and seal-N set --cut. chamfer-0 is square. */
export const cutLadder = {
  chamfer: ["0", "4", "8", "12", "16"],
  corner: ["12", "16"],
  slant: ["4", "8", "12", "16"],
  seal: ["4", "8", "12"],
} as const

/** CRT scanline overlay utilities (`--scanlines` in base.css). Callers keep
 *  `absolute inset-0 z-local-1` and must not add `opacity-*`: the layer opacity
 *  is part of the recipe. `scanlines` is 0.4, `scanlines-soft` 0.35. */
export const scanlineUtilities = ["scanlines", "scanlines-soft"] as const

/** The shared geometry. SmartRotom's `sr-*` chrome uses these too — they are
 *  design-system-neutral, which is why they sit in base rather than a
 *  Boffmedia-only layer. Size via --cut/--cut-lg/--cut-tag; override
 *  per-instance with e.g. `[--cut:4px]`. */
export const geometry = plugin(({ addComponents, addUtilities }) => {
  /** Every diagonal stroke is drawn DIAG times the axis stroke. Two things
   *  thin a non-axis-aligned line that the borders it continues never suffer:
   *  it cannot sit on the pixel grid, so a 1px line is spread across two
   *  pixel columns at ~50% each, and its outer edge lies exactly on the
   *  clip-path, whose antialiasing fades the outer half-pixel. At 1px that
   *  rendered as a dotted line beside solid borders. The target weight is √2,
   *  the chamfer weight `.cut-frame` already has by construction (an inner
   *  box inset by --cut-w on both axes puts its 45° edge --cut-w·√2 from the
   *  outer one), so the `-edge` utilities and the frames share one optical
   *  weight — but exactly √2 is a knife edge: on a 45° chamfer it puts the
   *  band's inner edge on the pixel-centre lattice and a 1x screen rounds it
   *  back to one pixel per row. 1.5 sits just past that and renders the same
   *  two pixels per row a frame's chamfer does. */
  const DIAG = "1.5"
  const wd = `calc(var(--cut-w, 1px) * ${DIAG})`
  /** A wd-wide band along one diagonal of a box, painted as a gradient so
   *  the colour can come from a custom property. `dir` is the gradient direction,
   *  which CSS defines as perpendicular to the diagonal joining the two corners
   *  it does NOT point at — so `to top right` bands the main (TL→BR) diagonal
   *  and `to bottom right` bands the anti-diagonal (BL→TR).
   *
   *  `side` says which half of the box the shape KEEPS, in gradient-axis terms:
   *  `lo` = the low-percentage side (toward the gradient's origin corner), `hi`
   *  = the high side. The band is laid entirely on that side, never centred on
   *  the diagonal — the diagonal is exactly where the clip-path cuts, so a
   *  centred band loses its outer half and renders at half width. A CSS
   *  border sits inside the border box; so does this.
   *
   *  Each utility below passes its own `side` rather than deriving one: the
   *  answer depends on the shape, not just on which corner the pseudo is
   *  anchored to (`.cut-edge-slant`'s two halves sit on opposite sides while
   *  sharing a direction). */
  const band = (dir: string, side: "lo" | "hi") => {
    const c = "var(--cut-line, var(--line))"
    return side === "lo"
      ? `linear-gradient(${dir}, transparent calc(50% - ${wd}), ${c} 0 50%, transparent 0)`
      : `linear-gradient(${dir}, transparent 50%, ${c} 0 calc(50% + ${wd}), transparent 0)`
  }
  /** Places a chamfer stroke over one corner. Sized off the shape's own token
   *  and pulled out by --cut-w, because an absolutely positioned pseudo is laid
   *  out against the PADDING box while clip-path cuts the BORDER box — without
   *  the offset the stroke lands one border-width inside its own chamfer. */
  const edge = (size: string, dir: string, side: "lo" | "hi", corner: Record<string, string>) => ({
    content: '""',
    position: "absolute" as const,
    width: size,
    height: size,
    background: band(dir, side),
    // Above in-flow content, so a card whose child media reaches the corner
    // cannot paint over the stroke. Inert, so it never eats a click.
    zIndex: "2",
    pointerEvents: "none" as const,
    ...corner,
  })
  const out = "calc(var(--cut-w, 1px) * -1)"
  /** One slanted side of a `.cut` parallelogram: the border box, clipped to a
   *  strip straddling the slant line. Both slants lean the same way — left
   *  runs (--cut, 0)→(0, 100%), right runs (100%, 0)→(100% − --cut, 100%) —
   *  which is what makes the shape a parallelogram rather than a trapezoid.
   *  The strip's outer points sit past the
   *  edge (negative / >100% coordinates are fine in a polygon) so the shape's
   *  clip, not this one, decides where the stroke ends. */
  const slant = (side: "l" | "r") => ({
    content: '""',
    position: "absolute" as const,
    inset: out,
    background: "var(--cut-line, var(--line))",
    clipPath:
      side === "l"
        ? `polygon(calc(var(--cut) - ${wd}) 0, calc(var(--cut) + ${wd}) 0, ${wd} 100%, calc(${wd} * -1) 100%)`
        : `polygon(calc(100% - ${wd}) 0, calc(100% + ${wd}) 0, calc(100% - var(--cut) + ${wd}) 100%, calc(100% - var(--cut) - ${wd}) 100%)`,
    zIndex: "2",
    pointerEvents: "none" as const,
  })

  addComponents({
    ".cut": {
      clipPath: "polygon(var(--cut) 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%)",
    },
    // Chamfered box: top-left + bottom-right corners cut, straight edges (seals,
    // avatars, icon glyphs, game logos). Unlike `.cut` (a slanted parallelogram
    // for pills/buttons), this keeps all four sides square.
    ".cut-seal": {
      clipPath:
        "polygon(var(--cut) 0, 100% 0, 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%, 0 var(--cut))",
    },
    ".cut-corner": {
      clipPath: "polygon(0 0, calc(100% - var(--cut-lg)) 0, 100% var(--cut-lg), 100% 100%, 0 100%)",
    },
    // Bottom-left chamfer alone, and the two-corner notch. Like the slants
    // below, these had `-edge` strokes but no clip, so call sites hand-wrote the
    // polygon. Both size off --cut-e to match the stroke that draws them.
    ".cut-bl": {
      clipPath: "polygon(0 0, 100% 0, 100% 100%, var(--cut-e, var(--cut-lg)) 100%, 0 calc(100% - var(--cut-e, var(--cut-lg))))",
    },
    ".cut-notch": {
      clipPath:
        "polygon(0 0, calc(100% - var(--cut-e, var(--cut-lg))) 0, 100% var(--cut-e, var(--cut-lg)), 100% 100%, var(--cut-e, var(--cut-lg)) 100%, 0 calc(100% - var(--cut-e, var(--cut-lg))))",
    },
    // Half-parallelograms: one slanted side, the other square. The `-edge`
    // strokes for these already existed; the clips did not, so call sites that
    // wanted the shape hand-wrote the polygon inline.
    ".cut-slant-l": {
      clipPath: "polygon(var(--cut) 0, 100% 0, 100% 100%, 0 100%)",
    },
    ".cut-slant-r": {
      clipPath: "polygon(0 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%)",
    },
    ".cut-tag": {
      clipPath:
        "polygon(0 0, 100% 0, 100% calc(100% - var(--cut-tag, 8px)), calc(100% - var(--cut-tag, 8px)) 100%, 0 100%)",
    },
    // Bordered `.cut`. A CSS `border` cannot survive a clip-path: the clip slices
    // the left/right borders off entirely and leaves the two diagonals unstroked,
    // so an outline shape collapses into two loose horizontal rules. This draws
    // the stroke as geometry instead — the element itself is a solid slab in the
    // line colour, and `::before` re-cuts the same parallelogram inset by
    // --cut-w, leaving a stroke that follows all four edges including the slants.
    //
    // Use INSTEAD of `border` + `.cut`, never alongside them. Set the colours via
    // --cut-line / --cut-fill (utilities: `[--cut-line:var(--accent)]`), which
    // also makes hover/active variants a one-token swap. Because the fill is a
    // real paint, --cut-fill must name the surface the element sits on; a
    // genuinely transparent shape is not expressible here.
    //
    // The inner clip reuses --cut over a box shortened by 2*--cut-w vertically
    // and 2*--cut-ix horizontally, so the slant is a hair steeper than the
    // outer one: at the sizes the primitives use (--cut 3-10px, height 20-56px)
    // the stroke drifts well under half a pixel. --cut-ix is the horizontal
    // inset, and so the slant's horizontal thickness: DIAG·--cut-w here, because
    // the slant's outer edge is antialiased by the clip and a 1px diagonal
    // reads thinner than the 1px rules above and below it (see DIAG). The
    // chamfer variants reset it — their diagonals already come out at √2 from
    // the plain inset, the weight DIAG is matched to.
    //
    // The shape lives in --cut-path so the `.cut-frame-*` variants below can
    // restroke every other cut geometry off one implementation.
    ".cut-frame": {
      "--cut-path": "polygon(var(--cut) 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%)",
      "--cut-ix": wd,
      position: "relative",
      border: "0",
      background: "transparent",
      clipPath: "var(--cut-path)",
      // Both layers sit at a negative z-index so they paint above the element's
      // own background but below its content — otherwise the fill would cover
      // bare text nodes, which cannot be raised with z-index.
      "&::after": {
        content: '""',
        position: "absolute",
        inset: "0",
        zIndex: "-2",
        background: "var(--cut-line, var(--line-2))",
        pointerEvents: "none",
      },
      "&::before": {
        content: '""',
        position: "absolute",
        inset: "var(--cut-w, 1px) var(--cut-ix, var(--cut-w, 1px))",
        zIndex: "-1",
        background: "var(--cut-fill, var(--panel))",
        clipPath: "var(--cut-path)",
        pointerEvents: "none",
      },
    },
    // Chamfer variants of `.cut-frame` — same stroke-as-geometry machinery, one
    // per shape. Use with `.cut-frame`: `class="cut-frame cut-frame-corner"`.
    // The inner clip is the outer one inset by --cut-w, so on a 45° chamfer the
    // diagonal reads ~1.41x the width of the straight edges; at 1px strokes that
    // is the same optical weight a mitred CSS border has.
    ".cut-frame-corner": {
      "--cut-path": "polygon(0 0, calc(100% - var(--cut-lg)) 0, 100% var(--cut-lg), 100% 100%, 0 100%)",
      "--cut-ix": "var(--cut-w, 1px)",
    },
    ".cut-frame-seal": {
      "--cut-ix": "var(--cut-w, 1px)",
      "--cut-path":
        "polygon(var(--cut) 0, 100% 0, 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%, 0 var(--cut))",
    },
    ".cut-frame-tag": {
      "--cut-ix": "var(--cut-w, 1px)",
      "--cut-path":
        "polygon(0 0, 100% 0, 100% calc(100% - var(--cut-tag, 8px)), calc(100% - var(--cut-tag, 8px)) 100%, 0 100%)",
    },
    // Both corners of the leading edge chamfered (banners, heroes).
    ".cut-frame-notch": {
      "--cut-ix": "var(--cut-w, 1px)",
      "--cut-path":
        "polygon(0 0, calc(100% - var(--cut-lg)) 0, 100% var(--cut-lg), 100% 100%, var(--cut-lg) 100%, 0 calc(100% - var(--cut-lg)))",
    },
    // Escape hatch for a card whose children paint edge to edge (media, split
    // panels): the stroke is a paint layer under the content, so a child that
    // reaches the outer edge would cover it. Padding keeps children off the
    // stroke; the pseudo insets shift because an absolutely positioned child
    // resolves against the PADDING box, which the padding has just shrunk.
    ".cut-frame-inset": {
      padding: "var(--cut-w, 1px) var(--cut-ix, var(--cut-w, 1px))",
      "&::after": { inset: "calc(var(--cut-w, 1px) * -1) calc(var(--cut-ix, var(--cut-w, 1px)) * -1)" },
      "&::before": { inset: "0" },
    },
    // ── chamfer strokes ────────────────────────────────────────────────────
    // The chamfer shapes (`.cut-corner`, `.cut-tag`, `.cut-seal`) only lose the
    // diagonal to the clip — every axis-aligned edge survives, so a real CSS
    // `border` still draws them correctly. These add just the missing diagonal
    // and are therefore a one-class drop-in: unlike `.cut-frame`, the element
    // keeps its own border, background, hover transitions and per-side accents.
    //
    // Pair each with its shape and set --cut-line to the border colour (default
    // --line); bump --cut-w to match a thicker border on the chamfered corner.
    // The `side` argument is the half the CLIP KEEPS. A chamfer removes the
    // triangle at its own corner, so a pseudo whose gradient points AT that
    // corner keeps the low side, and one pointing away keeps the high side.
    ".cut-corner-edge": {
      position: "relative",
      "&::after": edge("var(--cut-lg)", "to top right", "lo", { top: out, right: out }),
    },
    ".cut-tag-edge": {
      position: "relative",
      "&::after": edge("var(--cut-tag, 8px)", "to bottom right", "lo", { bottom: out, right: out }),
    },
    // Replaced elements (<input>, <select>, <textarea>) never render ::after, so
    // the stroke above silently vanishes on every native form control while the
    // clip-path still cuts the corner. Paint the same band as a background tile
    // instead, anchored to the border box (where clip-path measures from) so the
    // tile's diagonal lands exactly on the cut. `bg-*` utilities only set
    // background-color, so the image layers on top of them without a fight.
    //
    // A control that needs its own image layers (Select's caret) must not set
    // `background-image` itself — that would replace this one. It hands them
    // over through --ctl-bg / --ctl-bg-size / --ctl-bg-pos instead and they are
    // stacked above the band; `none` is a valid (empty) image layer, so the
    // defaults cost nothing.
    "input.cut-tag-edge, select.cut-tag-edge, textarea.cut-tag-edge": {
      backgroundImage: `var(--ctl-bg, none), ${band("to bottom right", "lo")}`,
      backgroundSize: "var(--ctl-bg-size, auto), var(--cut-tag, 8px) var(--cut-tag, 8px)",
      backgroundPosition: "var(--ctl-bg-pos, 0 0), right bottom",
      backgroundRepeat: "no-repeat",
      backgroundOrigin: "border-box",
      backgroundClip: "border-box",
    },
    // One-off chamfers that do not match a named shape: pick the corner and
    // size it with --cut-e (e.g. `cut-edge-bl [--cut-e:10px]`).
    ".cut-edge-tr": {
      position: "relative",
      "&::after": edge("var(--cut-e, var(--cut-lg))", "to top right", "lo", { top: out, right: out }),
    },
    ".cut-edge-bl": {
      position: "relative",
      "&::after": edge("var(--cut-e, var(--cut-lg))", "to top right", "hi", { bottom: out, left: out }),
    },
    ".cut-edge-tl": {
      position: "relative",
      "&::after": edge("var(--cut-e, var(--cut-lg))", "to bottom right", "hi", { top: out, left: out }),
    },
    ".cut-edge-br": {
      position: "relative",
      "&::after": edge("var(--cut-e, var(--cut-lg))", "to bottom right", "lo", { bottom: out, right: out }),
    },
    // Opposite-corner pairs. Both spend ::before as well as ::after — do not use
    // them on an element that already carries a ::before.
    ".cut-edge-notch": {
      position: "relative",
      "&::before": edge("var(--cut-e, var(--cut-lg))", "to top right", "lo", { top: out, right: out }),
      "&::after": edge("var(--cut-e, var(--cut-lg))", "to top right", "hi", { bottom: out, left: out }),
    },
    ".cut-seal-edge": {
      position: "relative",
      "&::before": edge("var(--cut)", "to bottom right", "hi", { top: out, left: out }),
      "&::after": edge("var(--cut)", "to bottom right", "lo", { bottom: out, right: out }),
    },
    // The parallelogram is the one shape whose left and right edges ARE the
    // diagonals, so the clip is right to discard those two borders — but then
    // nothing strokes the slants. Each slant is a pseudo covering the whole
    // border box (the same box the element's clip-path measures from, so
    // --cut means the same thing in both), clipped to a strip 2·wd wide
    // centred on the slant line. The element's clip discards the outer half,
    // leaving a stroke wd wide (measured horizontally) inside the shape whose
    // only antialiased edge is the clip's own.
    //
    // Not a gradient band like the chamfers above: a band lives inside a
    // --cut-wide box whose anti-diagonal is the slant, and where that
    // diagonal meets the box's top or bottom the interior side of the stroke
    // falls OUTSIDE the box, so the top rows of a left slant (and the bottom
    // rows of a right one) went unpainted — the stroke stopped short of the
    // horizontal rule it was meant to meet. A strip starts where the rule
    // does.
    ".cut-edge-slant": {
      position: "relative",
      "&::before": slant("l"),
      "&::after": slant("r"),
    },
    // Half-parallelograms: only one side is slanted, the other stays square.
    ".cut-edge-slant-l": {
      position: "relative",
      "&::after": slant("l"),
    },
    ".cut-edge-slant-r": {
      position: "relative",
      "&::after": slant("r"),
    },
  })

  // Size classes of the cut ladder. Shape class says WHAT (.cut-tag), size
  // class says HOW BIG (.chamfer-8). Custom properties inherit, so every
  // primitive sets its own size class instead of relying on an ancestor's.
  const sizes: Record<string, Record<string, string>> = {}
  for (const n of cutLadder.chamfer) sizes[`.chamfer-${n}`] = { "--cut-tag": n === "0" ? "0px" : `var(--cut-${n})` }
  for (const n of cutLadder.corner) sizes[`.corner-${n}`] = { "--cut-lg": `var(--cut-${n})` }
  for (const n of cutLadder.slant) sizes[`.slant-${n}`] = { "--cut": `var(--cut-${n})` }
  for (const n of cutLadder.seal) sizes[`.seal-${n}`] = { "--cut": `var(--cut-${n})` }
  addUtilities(sizes)

  addUtilities({
    ".scanlines": {
      backgroundImage: "var(--scanlines)",
      mixBlendMode: "multiply",
      opacity: "0.4",
      pointerEvents: "none",
    },
    ".scanlines-soft": {
      backgroundImage: "var(--scanlines)",
      mixBlendMode: "multiply",
      opacity: "0.35",
      pointerEvents: "none",
    },
  })
})

/** Content globs for the shared primitives. A host that renders @boffmedia/ui
 *  must include these or every class the package owns is purged. */
export const uiContent = ["../../packages/ui/src/**/*.{ts,tsx}"]

/** Content globs for the workspace tool packages (@boffmedia/tools-*). Same
 *  deal as `uiContent`: a host rendering a tool must include these or the
 *  tool's classes are purged out of that host's build. One glob covers every
 *  domain package, so porting tool #2..N needs no host config change. */
export const toolsContent = ["../../packages/tools/*/src/**/*.{ts,tsx}"]

// ─────────────────────────────────────────────────────────────────────────────
// SCALES — the named values the v3 kit is allowed to use: type steps, tracking,
// elevation, layers, the control scale, motion (duration/easing), the disabled
// opacity and the fade animation. The cut ladder is exported next to the shapes.
//
// Before these existed the kit carried 43 arbitrary font sizes, 24 letter
// spacings, 38 one-off shadows and overlay z-indexes from 60 to 9999, most of
// them px→rem conversions sitting half a pixel apart. Every value below is in
// rem so it rides `--ui-scale` (see base.css). The showcase at
// /styles/components → Sistema → Escalas renders each step.
//
// tailwind-merge must know every key here — see packages/ui/src/cn.ts. A key it
// does not know is read as a COLOUR (`text-12`) or kept beside its rival
// (`z-modal` next to `z-[500]`), and `cn()` silently drops or keeps the wrong one.
// ─────────────────────────────────────────────────────────────────────────────

/** Type steps, named by their nominal px at --ui-scale 100%. One px apart up
 *  to 16 because the kit's mono labels live at 9-11px and a half-pixel there is
 *  a real difference; above 16 the steps widen because display type is set in
 *  Saira Condensed, where 2px is the smallest change that reads.
 *  Font-size ONLY — no line-height — so swapping `text-[0.75rem]` for `text-12`
 *  is byte-identical in layout. Set leading with `/none` etc. as before. */
export const fontSize = {
  "8": "0.5rem",
  "9": "0.5625rem",
  "10": "0.625rem",
  "11": "0.6875rem",
  "12": "0.75rem",
  "13": "0.8125rem",
  "14": "0.875rem",
  "15": "0.9375rem",
  "16": "1rem",
  "18": "1.125rem",
  "20": "1.25rem",
  "22": "1.375rem",
  "24": "1.5rem",
  "28": "1.75rem",
  "32": "2rem",
  "36": "2.25rem",
  "44": "2.75rem",
  "54": "3.375rem",
} as const

/** Letter spacing by job, not by value.
 *  snug      large italic display headlines (Empty, hero numbers)
 *  text      sentence-case UI text that wants a hair of air
 *  display   uppercase Saira Condensed: titles, buttons, tabs
 *  caps      uppercase mono at 11-12px: chips, crumbs, toggles, seg
 *  caps-wide uppercase mono at 9-10px: field labels, stat captions, kickers
 *  spread    codes and seeds people read character by character */
export const letterSpacing = {
  snug: "-0.005em",
  text: "0.02em",
  display: "0.05em",
  caps: "0.08em",
  "caps-wide": "0.14em",
  spread: "0.18em",
} as const

/** Elevation, three levels. The values are CSS vars (base.css) because a black
 *  75% drop is right on graphite and a smear on the light theme's #eef0f3.
 *  raise    a drop and nothing else: toasts, hover cards, drawers, HUD panels
 *  pop      raise + the accent hairline on the top edge that anchored v3 floats
 *           wear: Menu, Popover, nav dropdowns
 *  overlay  the modal: a deeper drop under the same hairline */
export const boxShadow = {
  raise: "var(--elev-raise)",
  pop: "var(--elev-pop)",
  overlay: "var(--elev-overlay)",
} as const

/** Overlay layers, lowest first. The numbers are the ones the kit already used,
 *  kept so nothing outside the kit changes its stacking — except two fixes:
 *  portalled floats (Menu, HoverCard) were at 500, BELOW the modal at 920, so a
 *  menu opened inside a dialog rendered behind it; and toasts were at 900, under
 *  the modal's scrim. */
export const zIndex = {
  /* Paint order INSIDE an isolated box (art / veil / content / pin / fx), never
   * across the page. Pair with `relative isolate` on the box. */
  "local-0": "0",
  "local-1": "1",
  "local-2": "2",
  "local-3": "3",
  "local-4": "4",
  "local-5": "5",
  "local-6": "6",
  /* In-flow sticky layers, under the tool bar: section bars, then a strip's
   * recessed second row, then the bar itself. */
  section: "20",
  strip: "25",
  sticky: "30",
  nav: "60",
  dropdown: "70",
  drawer: "80",
  tooltip: "90",
  modal: "920",
  float: "950",
  toast: "980",
} as const

/** The one control scale: 32 / 40 / 48. `h-control-md`, `min-h-control-sm`,
 *  `size-control-lg`. Button, IconButton, Input and Select all sit on it so a
 *  toolbar lines up whatever each control carries. */
export const spacing = {
  "control-sm": "2rem",
  "control-md": "2.5rem",
  "control-lg": "3rem",
} as const

/** Keyboard focus, one recipe per shape. Pick by how the element is drawn:
 *
 *  focus-ring   no clip-path. An offset outline. (Checkbox, Tabs, Seg, Toggle…)
 *  focus-inset  no clip-path, but flush against neighbours, or a clip with no
 *               border to recolour. An inset line. (RadioGroup rows, current page)
 *  focus-edge   a `cut-*` clip with a real border + `cut-*-edge` stroke. Border
 *               and chamfer both turn accent. (Chip, Input-shaped triggers)
 *  focus-cut    a `.cut-frame`, whose stroke IS geometry. The stroke thickens
 *               to 3px. (Button, IconButton, OptionGroup, AuthProviderBtn)
 *
 *  A clip-path removes an outline with the corner it cuts, which is why the
 *  shaped recipes exist at all; `scripts/check-v3-conventions.mjs` fails a
 *  focusable `cut-*` element that carries none of them.
 *
 *  Colour comes from `--focus-line`, so a variant whose fill is already the
 *  accent re-points it instead of writing a second recipe:
 *  `[--focus-line:var(--naranja-ink)]`. */
export const focus = plugin(({ addComponents }) => {
  const line = (fallback: string) => `var(--focus-line, ${fallback})`
  addComponents({
    ".focus-ring": {
      "&:focus-visible": {
        outline: `2px solid ${line("var(--accent-line)")}`,
        outlineOffset: "3px",
      },
    },
    ".focus-inset": {
      outline: "none",
      "&:focus-visible": {
        boxShadow: `inset 0 0 0 2px ${line("var(--accent-line)")}`,
      },
    },
    ".focus-edge": {
      outline: "none",
      "&:focus-visible": {
        borderColor: line("var(--accent)"),
        "--cut-line": line("var(--accent)"),
      },
    },
    ".focus-cut": {
      outline: "none",
      "&:focus-visible": {
        "--cut-w": "3px",
        "--cut-line": line("var(--accent-bright)"),
      },
    },
  })
})

/** Motion, split from the --t-* shorthands (base.css) so a duration utility can
 *  be backed by the same single source. `duration-fast ease-std`. */
export const transitionDuration = {
  fast: "var(--dur-fast)",
  med: "var(--dur-med)",
  slow: "var(--dur-slow)",
} as const

export const transitionTimingFunction = {
  std: "var(--ease-std)",
  emph: "var(--ease-emph)",
} as const

/** One named disabled value: `disabled:opacity-disabled`. */
export const opacity = { disabled: "0.45" } as const

/** `animate-fade`: bm-fade lives in base.css with its reduced-motion neutraliser. */
export const animation = { fade: "bm-fade var(--dur-med) var(--ease-std)" } as const

/** Everything above in one object, for a host's `theme.extend`. */
export const scales = {
  fontSize,
  letterSpacing,
  boxShadow,
  zIndex,
  spacing,
  transitionDuration,
  transitionTimingFunction,
  opacity,
  animation,
}
