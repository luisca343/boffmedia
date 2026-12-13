import type { Config } from "tailwindcss"
import plugin from "tailwindcss/plugin"

import {
  colors as baseColors,
  fontFamily as baseFontFamily,
  geometry,
  focus,
  scales,
  uiContent,
  toolsContent,
} from "@boffmedia/tailwind-config/base"

/**
 * `tailwindcss-animate` registers `duration`, `delay` and `ease` for
 * animation-*, which collide head-on with core Tailwind's transition-* versions.
 * Tailwind cannot resolve an ARBITRARY value against two candidates, so it warns
 * and emits NOTHING: every `duration-[140ms]` / `ease-[cubic-bezier(...)]` in the
 * codebase was silently dead, leaving the transition at its 150ms default. (A
 * named value like `duration-200` does not warn — it quietly emits both rules.)
 *
 * This wrapper renames the animation trio to `animate-duration-*`,
 * `animate-delay-*` and `animate-ease-*`, so each namespace owns one property
 * and arbitrary values resolve. Use the `animate-` forms next to `animate-in` /
 * `animate-out`; plain `duration-*` / `ease-*` / `delay-*` are transitions.
 */
const animateNamespaced = (() => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const animate: { handler: (api: any) => void; config?: unknown } = require("tailwindcss-animate")
  const COLLIDING = ["duration", "delay", "ease"]
  return {
    ...animate,
    handler: (api: any) =>
      animate.handler({
        ...api,
        matchUtilities: (utilities: Record<string, unknown>, options: unknown) =>
          api.matchUtilities(
            Object.fromEntries(
              Object.entries(utilities).map(([name, fn]) => [COLLIDING.includes(name) ? `animate-${name}` : name, fn]),
            ),
            options,
          ),
      }),
  }
})()

const config: Config = {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
    // The v3 primitives live in @boffmedia/ui now — without these globs every
    // class they own gets purged out of the build.
    ...uiContent,
    // Tool packages (@boffmedia/tools-*) render inside these routes.
    ...toolsContent,
    "*.{js,ts,jsx,tsx,mdx}",
  ],
  prefix: "",
  theme: {
    extend: {
      fontFamily: {
        vinque: ["Vinque", "sans-serif"],
        roboto: ["Roboto", "sans-serif"],
        bebas: ["Bebas Neue", "sans-serif"],
        // Boffmedia type system (default) — shared with @boffmedia/ui's hosts
        ...baseFontFamily,
        // Legacy family retained for not-yet-migrated components
        orbitron: ["Orbitron", "sans-serif"],
        // Starbank (SmartRotom) — fintech dual type system (self-hosted)
        sb: ["Manrope", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        "sb-display": ["Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
        "sb-mono": ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
        // ChatApp (SmartRotom) — native system UI stack, no external fonts.
        ca: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Helvetica Neue", "Helvetica", "Arial", "sans-serif"],
        "ca-mono": ["ui-monospace", "SF Mono", "Roboto Mono", "Menlo", "Consolas", "monospace"],
        // Pokédex (SmartRotom) — dark/gaming dual type system (self-hosted).
        // IBM Plex Mono stands in for the handoff's JetBrains Mono (already hosted).
        pk: ["IBM Plex Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        "pk-display": ["Chakra Petch", "ui-sans-serif", "system-ui", "sans-serif"],
        "pk-mono": ["IBM Plex Mono", "ui-monospace", "monospace"],
        // Notes (SmartRotom) — linked-notes quad type system (self-hosted).
        // IBM Plex Mono stands in for the handoff's Roboto Mono; the optional
        // serif reading mode uses a system serif stack (no new font added).
        nt: ["Instrument Sans", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        "nt-display": ["Bricolage Grotesque", "Instrument Sans", "sans-serif"],
        "nt-mono": ["JetBrains Mono", "ui-monospace", "Consolas", "monospace"],
        "nt-read": ["Georgia", "Cambria", "Times New Roman", "serif"],
        // Arcade (SmartRotom) — synthwave triple type system (self-hosted).
        // Press Start 2P is the pixel display face: it ships a single 400 weight
        // and each glyph is a full em square, so it is only ever used at small
        // sizes for kickers, titles and score readouts — never for body copy.
        ar: ["Space Grotesk", "ui-sans-serif", "system-ui", "sans-serif"],
        "ar-display": ["Press Start 2P", "ui-monospace", "monospace"],
        "ar-mono": ["JetBrains Mono", "ui-monospace", "monospace"],
        // PC (SmartRotom) — the storage console, triple type system (self-hosted).
        // Chakra Petch is the squared-off HUD face: it carries the wordmark, box
        // names and panel titles and nothing else. Every figure — dex numbers,
        // levels, box counts, IV/EV, stat totals — is JetBrains Mono, because the
        // whole app is a grid of numbers that must align down a column.
        pc: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        "pc-display": ["Chakra Petch", "Inter", "ui-sans-serif", "sans-serif"],
        "pc-mono": ["JetBrains Mono", "ui-monospace", "monospace"],
        // Taxi (SmartRotom) — mobility triple type system (self-hosted).
        // Orbitron carries the wordmark and the rider tier only; every figure
        // (fares, coords, distances) is JetBrains Mono with tabular numerals.
        tx: ["Plus Jakarta Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        "tx-display": ["Orbitron", "ui-sans-serif", "system-ui", "sans-serif"],
        "tx-mono": ["JetBrains Mono", "ui-monospace", "monospace"],
        // Misiones (SmartRotom) — the tavern quest board. Self-hosted faces, all
        // serif or hand: display carves the titles, body is the manuscript,
        // uppercase is a true small-caps face used for every label, mono carries
        // the figures (n/total).
        ms: ["EB Garamond", "Iowan Old Style", "Georgia", "serif"],
        "ms-display": ["Cinzel Decorative", "Cinzel", "Georgia", "serif"],
        "ms-uppercase": ["IM Fell English SC", "Cinzel", "Georgia", "serif"],
        "ms-mono": ["IM Fell DW Pica", "ui-monospace", "monospace"],
        // Misiones v2: hand notes, typed memos, engraved sign.
        "ms-script": ["Caveat", "Segoe Print", "cursive"],
        "ms-typed": ["Special Elite", "Courier New", "monospace"],
        "ms-sign": ["Cinzel", "Georgia", "serif"],
        // Furret Today (SmartRotom) — the pop-art magazine. Four faces: Bangers
        // shouts every headline (single 400 weight — never ask for another),
        // Fraunces is the italic serif deck/byline, Space Grotesk is the body
        // copy, and Inter carries every uppercase UI label (eyebrows, pills,
        // buttons) where the display face would be unreadable at 11px.
        ft: ["Space Grotesk", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        "ft-display": ["Bangers", "Anton", "Archivo Black", "ui-sans-serif", "sans-serif"],
        "ft-deck": ["Fraunces", "Georgia", "Times New Roman", "serif"],
        "ft-ui": ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        // Gobierno de Teras (SmartRotom) — the civic paper system. Libre
        // Baskerville is the engraved face: every heading, every figure on a
        // stat tile, the seal's circular legend. Public Sans is the UI. Space
        // Mono is the institutional label face — it carries every uppercase
        // kicker, table header, badge and case number, and nothing else.
        gt: ["Public Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        "gt-display": ["Libre Baskerville", "Georgia", "Times New Roman", "serif"],
        "gt-mono": ["Space Mono", "Roboto Mono", "ui-monospace", "monospace"],
        // Wigglypop (SmartRotom) — the bubbly marketplace. Only two families, and
        // the split is unusual: Fredoka is the ROUNDED face (wordmark, card and
        // panel titles, every heading) and tops out at 600 — asking it for 700+
        // silently falls back, so the design's "bold" IS 600. Nunito carries body
        // copy AND every figure: `font-wp-mono` is not a real monospace, it is
        // Nunito 800 with tabular-nums (see the `.wp-num` component class), which
        // is what keeps prices column-aligned without importing a third family.
        wp: ["Nunito", "ui-sans-serif", "system-ui", "sans-serif"],
        "wp-display": ["Fredoka", "Nunito", "ui-rounded", "sans-serif"],
        "wp-mono": ["Nunito", "ui-sans-serif", "system-ui", "sans-serif"],
        // Rooker (SmartRotom) — the social nest. Alone among the twelve, its
        // body face is the reader's OWN system UI font: a timeline should read
        // like the device it is on. `font-rk-chirp` (Hanken Grotesk, self-hosted
        // variable 400–900) is the opt-in alternative offered in Pantalla — it
        // is applied by swapping `--rk-font` on the scope root, so `font-rk`
        // resolves to whichever face the reader chose. There is no display face:
        // Rooker sets hierarchy with weight, never with a second family.
        rk: ["var(--rk-font)", "ui-sans-serif", "system-ui", "sans-serif"],
        "rk-chirp": ["Hanken Grotesk", "ui-sans-serif", "system-ui", "sans-serif"],
        "rk-mono": ["IBM Plex Mono", "Roboto Mono", "ui-monospace", "monospace"],
        // Pasaporte (SmartRotom) — a state-issued travel document, so the type is
        // the type of officialdom. Four faces, each with one job and no overlap:
        // `ps-display` (Cinzel) is INSCRIPTIONAL — engraved caps, used only where a
        // real passport engraves: the cover word PASAPORTE, the seal's roman
        // numeral, folio numerals. `ps-ceremony` (Marcellus) is the Roman serif
        // that carries every heading and every *value* on the paper. `ps` (Public
        // Sans) is the civic grotesque for field labels and prose. `ps-mono`
        // (Spline Sans Mono) is the OCR voice — the MRZ strip, record codes,
        // dates, captions. Setting a value in the wrong one is the fastest way to
        // make the document read like an app instead of a passport.
        ps: ["Public Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        "ps-display": ["Cinzel", "Playfair Display", "serif"],
        "ps-ceremony": ["Marcellus", "Cormorant Garamond", "serif"],
        "ps-mono": ["Spline Sans Mono", "ui-monospace", "monospace"],
        // MewTube redesign (D-02). Lexend is the owner's file (S-03 blocked), so
        // titles fall back to Inter until the woff2 lands.
        mtb: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        "mtb-display": ["Lexend", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        "mtb-wordmark": ["Lexend Mega", "Lexend", "sans-serif"],
        // MewTwitch redesign (D-02).
        mtw: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        "mtw-display": ["Orbitron", "ui-sans-serif", "system-ui", "sans-serif"],
        "mtw-mono": ["IBM Plex Mono", "ui-monospace", "monospace"],
        "mtw-wordmark": ["Lexend Mega", "sans-serif"],
      },
      fontSize: {
        // v3 type steps (text-9 … text-54). See @boffmedia/tailwind-config.
        ...scales.fontSize,
        "4xl": ["2.25rem", { lineHeight: "normal" }],
        "5xl": ["3rem", { lineHeight: "normal" }],
        "6xl": ["3.75rem", { lineHeight: "normal" }],
        "t-4xs": ["0.54rem", { lineHeight: "1" }],
        "t-3xs": ["0.6rem", { lineHeight: "1" }],
        "t-2xs": ["0.7rem", { lineHeight: "1" }],
        "t-xs": ["0.75rem", { lineHeight: "1" }],
        "t-sm": ["0.875rem", { lineHeight: "1.4" }],
        "t-base": ["1rem", { lineHeight: "1.6" }],
        "t-lg": ["1.125rem", { lineHeight: "1.5" }],
        "t-xl": ["1.375rem", { lineHeight: "1.3" }],
        "t-2xl": ["1.75rem", { lineHeight: "1.2" }],
        "t-3xl": ["2.25rem", { lineHeight: "1.1" }],
        "t-4xl": ["3rem", { lineHeight: "1.08" }],
        "t-5xl": ["3.9rem", { lineHeight: "1.05" }],
        "t-6xl": ["5rem", { lineHeight: "1" }],
        // ── MewTube redesign (D-02): size, line-height, tracking, weight. The
        // family is never part of the step: pair with font-mtb / font-mtb-display.
        "mtb-wordmark": ["16px", { lineHeight: "1", letterSpacing: "-0.09em", fontWeight: "700" }],
        "mtb-hero": ["clamp(34px,4vw,56px)", { lineHeight: "1.02", letterSpacing: "-0.03em", fontWeight: "700" }],
        "mtb-h1": ["40px", { lineHeight: "1.05", letterSpacing: "-0.03em", fontWeight: "700" }],
        "mtb-display": ["36px", { lineHeight: "1.1", letterSpacing: "-0.03em", fontWeight: "700" }],
        "mtb-title": ["28px", { lineHeight: "1.2", letterSpacing: "-0.02em", fontWeight: "600" }],
        "mtb-h2": ["24px", { lineHeight: "1.3", letterSpacing: "-0.02em", fontWeight: "600" }],
        "mtb-state": ["22px", { lineHeight: "1.25", letterSpacing: "-0.02em", fontWeight: "600" }],
        "mtb-h3": ["20px", { lineHeight: "1.3", letterSpacing: "-0.01em", fontWeight: "600" }],
        "mtb-h4": ["16px", { lineHeight: "1.3", fontWeight: "600" }],
        "mtb-row": ["18px", { lineHeight: "1.3", fontWeight: "600" }],
        "mtb-card": ["15px", { lineHeight: "21px", fontWeight: "600" }],
        "mtb-prose": ["15px", { lineHeight: "1.6", fontWeight: "400" }],
        "mtb-lede": ["16px", { lineHeight: "1.5", fontWeight: "400" }],
        "mtb-body": ["14px", { lineHeight: "1.55", fontWeight: "400" }],
        "mtb-meta": ["13px", { lineHeight: "1.4", fontWeight: "400" }],
        "mtb-small": ["12px", { lineHeight: "1", fontWeight: "500" }],
        "mtb-min": ["11px", { lineHeight: "1.3", fontWeight: "500" }],
        // ── MewTwitch redesign (D-02). Pair with font-mtw / -display / -mono;
        // tabular-nums and uppercase are classes, not part of the step.
        "mtw-wordmark": ["15px", { lineHeight: "1", letterSpacing: "-0.09em", fontWeight: "700" }],
        "mtw-h1": ["26px", { lineHeight: "1.2", letterSpacing: "0.01em", fontWeight: "700" }],
        "mtw-h2": ["20px", { lineHeight: "1.2", fontWeight: "700" }],
        "mtw-h3": ["18px", { lineHeight: "1.3", fontWeight: "600" }],
        "mtw-readout": ["20px", { lineHeight: "1", fontWeight: "600" }],
        "mtw-tile": ["16px", { lineHeight: "20px", fontWeight: "600" }],
        "mtw-name": ["15px", { lineHeight: "1.3", fontWeight: "600" }],
        "mtw-body": ["14px", { lineHeight: "1.55", fontWeight: "400" }],
        "mtw-label": ["13px", { lineHeight: "1.4", fontWeight: "600" }],
        "mtw-meta": ["13px", { lineHeight: "1.45", fontWeight: "400" }],
        "mtw-num": ["12px", { lineHeight: "1", fontWeight: "500" }],
        "mtw-caps": ["11px", { lineHeight: "1", letterSpacing: "0.08em", fontWeight: "600" }],
        "mtw-status": ["11px", { lineHeight: "1", letterSpacing: "0.06em", fontWeight: "600" }],
        "mtw-tag": ["11px", { lineHeight: "1", letterSpacing: "0.1em", fontWeight: "700" }],
      },
      fontWeight: {
        light: "300",
        normal: "400",
        medium: "500",
        semibold: "600",
        bold: "700",
        extrabold: "800",
        black: "900",
      },
      textShadow: {
        // Black outline effects — pure black strokes at increasing radii.
        // Use on white/light text over photographic or colourful backgrounds.
        // text-shadow-border05 → text-shadow-border1 → border2 → border3 (thicker each step)
        border05:
          "rgb(0,0,0) 0.5px 0px 0px, rgb(0,0,0) 0.270151px 0.420735px 0px, rgb(0,0,0) -0.208073px 0.454649px 0px, rgb(0,0,0) -0.494996px 0.07056px 0px, rgb(0,0,0) -0.326822px -0.378401px 0px, rgb(0,0,0) 0.141831px -0.479462px 0px, rgb(0,0,0) 0.480085px -0.139708px 0px",
        border1:
          "rgb(0, 0, 0) 1px 0px 0px, rgb(0, 0, 0) 0.540302px 0.841471px 0px, rgb(0, 0, 0) -0.416147px 0.909297px 0px, rgb(0, 0, 0) -0.989992px 0.14112px 0px, rgb(0, 0, 0) -0.653644px -0.756802px 0px, rgb(0, 0, 0) 0.283662px -0.958924px 0px, rgb(0, 0, 0) 0.96017px -0.279415px 0px",
        border2:
          "rgb(0, 0, 0) 2px 0px 0px, rgb(0, 0, 0) 1.75517px 0.958851px 0px, rgb(0, 0, 0) 1.0806px 1.68294px 0px, rgb(0, 0, 0) 0.141474px 1.99499px 0px, rgb(0, 0, 0) -0.832294px 1.81859px 0px, rgb(0, 0, 0) -1.60229px 1.19694px 0px, rgb(0, 0, 0) -1.97998px 0.28224px 0px, rgb(0, 0, 0) -1.87291px -0.701566px 0px, rgb(0, 0, 0) -1.30729px -1.5136px 0px, rgb(0, 0, 0) -0.421592px -1.95506px 0px, rgb(0, 0, 0) 0.567324px -1.91785px 0px, rgb(0, 0, 0) 1.41734px -1.41108px 0px, rgb(0, 0, 0) 1.92034px -0.558831px 0px",
        border3:
          "rgb(0, 0, 0) 3px 0px 0px, rgb(0, 0, 0) 2.83487px 0.981584px 0px, rgb(0, 0, 0) 2.35766px 1.85511px 0px, rgb(0, 0, 0) 1.62091px 2.52441px 0px, rgb(0, 0, 0) 0.705713px 2.91581px 0px, rgb(0, 0, 0) -0.287171px 2.98622px 0px, rgb(0, 0, 0) -1.24844px 2.72789px 0px, rgb(0, 0, 0) -2.07227px 2.16926px 0px, rgb(0, 0, 0) -2.66798px 1.37182px 0px, rgb(0, 0, 0) -2.96998px 0.42336px 0px, rgb(0, 0, 0) -2.94502px -0.571704px 0px, rgb(0, 0, 0) -2.59586px -1.50383px 0px, rgb(0, 0, 0) -1.96093px -2.27041px 0px, rgb(0, 0, 0) -1.11013px -2.78704px 0px, rgb(0, 0, 0) -0.137119px -2.99686px 0px, rgb(0, 0, 0) 0.850987px -2.87677px 0px, rgb(0, 0, 0) 1.74541px -2.43999px 0px, rgb(0, 0, 0) 2.44769px -1.73459px 0px, rgb(0, 0, 0) 2.88051px -0.838247px 0px",
        glow: "0 0 10px var(--primary-soft, rgba(249,115,22,0.5))",
        "glow-lg": "0 0 20px var(--primary-soft, rgba(249,115,22,0.4))",
      },
      // v3 letter spacing / overlay layers. See @boffmedia/tailwind-config.
      letterSpacing: scales.letterSpacing,
      zIndex: scales.zIndex,
      boxShadow: {
        // v3 elevation (shadow-raise, shadow-overlay).
        ...scales.boxShadow,
        // ── Furret Today (SmartRotom) — the hard offset "print" drop ────────
        // No blur, no spread: a solid ink slab offset down-right, the way a
        // misregistered second pass looks on cheap newsprint. This IS the
        // app's elevation system; there is no soft shadow anywhere in it.
        "ft-pop": "6px 6px 0 0 rgb(var(--ft-ink))",
        "ft-pop-sm": "3px 3px 0 0 rgb(var(--ft-ink))",
        "ft-pop-md": "5px 5px 0 0 rgb(var(--ft-ink))",
        "ft-pop-lg": "10px 10px 0 0 rgb(var(--ft-ink))",
        "ft-pop-xs": "2px 2px 0 0 rgb(var(--ft-ink))",
        // ── Taxi (SmartRotom) elevation — theme-dependent, see `.tx-app` ────
        "tx-1": "var(--tx-shadow-1)",
        "tx-2": "var(--tx-shadow-2)",
        "tx-glow": "0 8px 22px var(--tx-accent-glow)",
        left: "-5px 0px 10px 2px rgba(33, 33, 33, 0.3)",
        right: "5px 0px 10px 2px rgba(33, 33, 33, 0.3)",
        light: "4px 4px 0px 0px #000",
        dark: "4px 4px 0px 2px #000",
        glow: "0 0 20px var(--primary-soft, rgba(249,115,22,0.3))",
        "glow-lg": "0 0 40px var(--primary-soft, rgba(249,115,22,0.2))",
        "inner-glow": "inset 0 0 20px var(--primary-soft, rgba(249,115,22,0.1))",
        elevated: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
        "elevated-lg": "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
        // Neon direction shadows
        "neon-card": "0 24px 60px -28px var(--shadow-color, rgba(0,0,0,0.55)), inset 0 1px 0 rgba(255,255,255,0.05)",
        "neon-card-hover": "0 30px 70px -26px var(--shadow-color, rgba(0,0,0,0.55)), inset 0 1px 0 rgba(255,255,255,0.08)",
        "neon-btn": "0 8px 24px -8px var(--accent-color, #06b6d4)",
        "neon-toast": "0 24px 50px -20px var(--shadow-color, rgba(0,0,0,0.55))",
        "neon-modal": "0 40px 90px -30px var(--shadow-color, rgba(0,0,0,0.55))",
        "neon-popover": "0 24px 50px -20px var(--shadow-color, rgba(0,0,0,0.55))",
        // ── Starbank (SmartRotom) — fintech elevation ───────────────────────
        // Var-backed: dark needs its own shadows (a hairline tuned for white cards
        // is invisible on navy), so `--sb-sh-1..3` are swapped by the `.sb-app`
        // base layer below. Brand + focus are constant across themes.
        "sb-1": "var(--sb-sh-1)",
        "sb-2": "var(--sb-sh-2)",
        "sb-3": "var(--sb-sh-3)",
        "sb-brand": "var(--sb-sh-brand)",
        "sb-focus": "var(--sb-sh-focus)",
        // ChatApp (SmartRotom) — bubble/menu elevation (theme-var backed).
        "ca-bubble": "var(--ca-bubble-shadow)",
        "ca-pop": "0 16px 44px -10px rgb(0 0 0 / .4)",
        "ca-modal": "0 30px 70px -20px rgb(0 0 0 / .6)",
        // ── Pokédex (SmartRotom) — dark/gaming elevation ────────────────────
        "pk-glow": "0 0 24px rgba(249,115,22,.25)",
        "pk-elevated": "0 8px 32px rgba(0,0,0,.4), 0 2px 8px rgba(0,0,0,.3)",
        "pk-inner": "inset 0 1px 0 rgba(255,255,255,.06), inset 0 -1px 0 rgba(0,0,0,.4)",
        // The reused inset "3D" highlight on chips / stat-bar fills / progress segs.
        "pk-chip": "inset 0 1px 0 rgba(255,255,255,.18), inset 0 -1px 0 rgba(0,0,0,.18)",
        // ── Gobierno de Teras (SmartRotom) — paper elevation ───────────────
        // Every shadow carries a warm-white inset top edge: on cream paper a
        // neutral drop shadow alone reads as dirt, not as lift.
        "gt-sm": "0 1px 2px rgba(74,64,40,.08), inset 0 1px 0 rgba(255,255,255,.6)",
        gt: "0 2px 10px -4px rgba(74,64,40,.22), inset 0 1px 0 rgba(255,255,255,.7)",
        "gt-lg": "0 16px 40px -20px rgba(50,42,22,.45), inset 0 1px 0 rgba(255,255,255,.7)",
        // ── Wigglypop (SmartRotom) — candy elevation ────────────────────────
        // Every shadow is tinted with the accent's plum (223,63,137), never a
        // neutral black: on a pink-cream page a grey drop shadow reads as soot.
        // The ramp is deliberately long-and-soft (large blur, large negative
        // spread) — that softness is what makes the surfaces read as inflated.
        "wp-soft": "0 8px 22px -12px rgba(223,63,137,.22)",
        wp: "0 16px 36px -18px rgba(223,63,137,.30)",
        "wp-btn": "0 3px 8px -5px rgba(223,63,137,.3)",
        // The primary button and the active tab sit on a much heavier drop —
        // that is what lifts the pink gradient off the pink page.
        "wp-primary": "0 10px 20px -8px rgba(223,63,137,.7)",
        "wp-tab": "0 8px 16px -8px rgba(223,63,137,.6)",
        "wp-card-hover": "0 22px 40px -20px rgba(223,63,137,.5)",
        "wp-modal": "0 30px 70px -24px rgba(223,63,137,.5)",
        // Ring + glow in one, for the hovered/selected slot and card.
        "wp-glow":
          "0 0 0 1px rgba(242,99,160,.5), 0 8px 24px -8px rgba(242,99,160,.45)",
        // The three rarity hovers. Literal classes, applied from the map in
        // `_utils/rarity.ts` — never `shadow-wp-${rarity}`.
        "wp-raro": "0 22px 40px -20px rgba(18,192,176,.45)",
        "wp-epico": "0 22px 40px -20px rgba(157,92,224,.5)",
        "wp-legendario": "0 22px 42px -18px rgba(243,165,31,.55)",
        "wp-slot": "inset 0 1px 0 #fff, 0 4px 10px -7px rgba(223,63,137,.18)",
        // ── MewTube / MewTwitch redesign (D-28, D-30): focus rings on field
        // wrappers, current-tab underline, mini-player dock, button hover.
        "mtb-focus": "0 0 0 2px #f9a8d4",
        "mtb-tab": "inset 0 -3px 0 #ec4899",
        "mtb-dock": "0 24px 48px -12px rgba(0,0,0,.8), 0 0 0 1px rgba(255,220,240,.18)",
        "mtw-focus": "0 0 0 2px #d8b4fe",
        "mtw-btn-hover": "inset 0 0 0 1px #d8b4fe",
      },
      backdropBlur: {
        xs: "2px",
      },
      translate: {
        boxShadowX: "4px",
        boxShadowY: "4px",
        reverseBoxShadowX: "-4px",
        reverseBoxShadowY: "-4px",
      },
      colors: {
        // ════════════════════════════════════════════════════════════════════
        // STARBANK (SmartRotom) — blue-anchored fintech tokens. Light theme
        // baked as hex (dark/density are deferred; convert to CSS-var-backed
        // when those are wired). Namespaced `sb-*` so nothing collides with the
        // other design systems sharing this config. Categoricals are colours so
        // `bg-sb-league/10 text-sb-league` gives the 10%-tint chip pattern.
        // ════════════════════════════════════════════════════════════════════
        sb: {
          // CSS-var backed (values in the `.sb-app` base layer below) so the handoff's
          // `[data-theme="dark"]` really swaps. Solid colours are RGB triplets, which is
          // what keeps the alpha modifier working — `bg-sb-league/10 text-sb-league` is
          // the categorical chip pattern and would break under a plain `var()`.
          50: "rgb(var(--sb-50) / <alpha-value>)",
          100: "rgb(var(--sb-100) / <alpha-value>)",
          200: "rgb(var(--sb-200) / <alpha-value>)",
          300: "rgb(var(--sb-300) / <alpha-value>)",
          400: "rgb(var(--sb-400) / <alpha-value>)",
          500: "rgb(var(--sb-500) / <alpha-value>)",
          600: "rgb(var(--sb-600) / <alpha-value>)",
          700: "rgb(var(--sb-700) / <alpha-value>)",
          800: "rgb(var(--sb-800) / <alpha-value>)",
          900: "rgb(var(--sb-900) / <alpha-value>)",
          950: "rgb(var(--sb-950) / <alpha-value>)",
          // surfaces
          bg: "rgb(var(--sb-bg) / <alpha-value>)",
          "bg-grid": "rgb(var(--sb-bg-grid) / <alpha-value>)",
          // keyboard focus outline colour (>= 3:1 on bg + surfaces, per theme)
          focus: "rgb(var(--sb-focus-line) / <alpha-value>)",
          // toast: dark card in light, light card in dark (>= 4.5:1 both)
          "toast-bg": "rgb(var(--sb-toast-bg) / <alpha-value>)",
          "toast-fg": "rgb(var(--sb-toast-fg) / <alpha-value>)",
          surface: "rgb(var(--sb-surface) / <alpha-value>)",
          "surface-2": "rgb(var(--sb-surface-2) / <alpha-value>)",
          "surface-3": "rgb(var(--sb-surface-3) / <alpha-value>)",
          border: "rgb(var(--sb-border) / <alpha-value>)",
          "border-strong": "rgb(var(--sb-border-strong) / <alpha-value>)",
          ring: "rgb(var(--sb-ring) / <alpha-value>)",
          // text
          fg: "rgb(var(--sb-fg) / <alpha-value>)",
          "fg-2": "rgb(var(--sb-fg-2) / <alpha-value>)",
          "fg-muted": "rgb(var(--sb-fg-muted) / <alpha-value>)",
          "fg-subtle": "rgb(var(--sb-fg-subtle) / <alpha-value>)",
          onbrand: "rgb(var(--sb-onbrand) / <alpha-value>)",
          // semantic — the `-soft` tints are solid in light but ALPHA in dark
          // (rgba over navy), so they stay plain vars: no alpha modifier on them.
          pos: "rgb(var(--sb-pos) / <alpha-value>)",
          "pos-2": "rgb(var(--sb-pos-2) / <alpha-value>)",
          "pos-soft": "var(--sb-pos-soft)",
          neg: "rgb(var(--sb-neg) / <alpha-value>)",
          "neg-2": "rgb(var(--sb-neg-2) / <alpha-value>)",
          "neg-soft": "var(--sb-neg-soft)",
          warn: "rgb(var(--sb-warn) / <alpha-value>)",
          "warn-soft": "var(--sb-warn-soft)",
          info: "rgb(var(--sb-info) / <alpha-value>)",
          "info-soft": "var(--sb-info-soft)",
          // categorical — constant across themes
          league: "rgb(var(--sb-league) / <alpha-value>)",
          shop: "rgb(var(--sb-shop) / <alpha-value>)",
          heal: "rgb(var(--sb-heal) / <alpha-value>)",
          transfer: "rgb(var(--sb-transfer) / <alpha-value>)",
          reward: "rgb(var(--sb-reward) / <alpha-value>)",
          fee: "rgb(var(--sb-fee) / <alpha-value>)",
          subscription: "rgb(var(--sb-subscription) / <alpha-value>)",
          other: "rgb(var(--sb-other) / <alpha-value>)",
          // category LABEL inks, per theme: >= 4.6 on the 10% chip tint over every surface
          "league-ink": "rgb(var(--sb-league-ink) / <alpha-value>)",
          "shop-ink": "rgb(var(--sb-shop-ink) / <alpha-value>)",
          "heal-ink": "rgb(var(--sb-heal-ink) / <alpha-value>)",
          "transfer-ink": "rgb(var(--sb-transfer-ink) / <alpha-value>)",
          "reward-ink": "rgb(var(--sb-reward-ink) / <alpha-value>)",
          "fee-ink": "rgb(var(--sb-fee-ink) / <alpha-value>)",
          "subscription-ink": "rgb(var(--sb-subscription-ink) / <alpha-value>)",
          "other-ink": "rgb(var(--sb-other-ink) / <alpha-value>)",

          // «Cartera» identity (2026-12-11): cobalt = the action colour, gold = the
          // accent that marks "yours / pending", ink = the text that sits ON either.
          // `acc`/`goldt` are the same hues re-picked as TEXT per theme (>= 4.5).
          cob: "rgb(var(--sb-cob) / <alpha-value>)",
          "cob-h": "rgb(var(--sb-cob-h) / <alpha-value>)",
          gold: "rgb(var(--sb-gold) / <alpha-value>)",
          "gold-h": "rgb(var(--sb-gold-h) / <alpha-value>)",
          ink: "rgb(var(--sb-ink) / <alpha-value>)",
          acc: "rgb(var(--sb-acc) / <alpha-value>)",
          "acc-soft": "var(--sb-acc-soft)",
          goldt: "rgb(var(--sb-goldt) / <alpha-value>)",
          "gold-soft": "var(--sb-gold-soft)",
          "nav-1": "rgb(var(--sb-nav-1) / <alpha-value>)",
          "nav-2": "rgb(var(--sb-nav-2) / <alpha-value>)",
          "nav-3": "rgb(var(--sb-nav-3) / <alpha-value>)",
        },

        // ════════════════════════════════════════════════════════════════════
        // CHATAPP (SmartRotom) — WhatsApp-style messaging tokens. REAL light/dark
        // + accent (CSS-var backed, swapped by `data-theme` / a runtime
        // `--ca-accent` triplet on the `.ca-app` root; see the ChatApp base-layer
        // plugin below). Wallpaper/bubble/density/font are baked. Namespaced
        // `ca-*` so nothing collides with the other systems sharing this config.
        // Alpha works: `bg-ca-accent/14`, `text-ca-500`, `bg-ca-panel`.
        // ════════════════════════════════════════════════════════════════════
        ca: {
          // neutral surface ramp (inverts light↔dark)
          50: "rgb(var(--ca-50) / <alpha-value>)",
          100: "rgb(var(--ca-100) / <alpha-value>)",
          200: "rgb(var(--ca-200) / <alpha-value>)",
          300: "rgb(var(--ca-300) / <alpha-value>)",
          400: "rgb(var(--ca-400) / <alpha-value>)",
          500: "rgb(var(--ca-500) / <alpha-value>)",
          600: "rgb(var(--ca-600) / <alpha-value>)",
          700: "rgb(var(--ca-700) / <alpha-value>)",
          800: "rgb(var(--ca-800) / <alpha-value>)",
          900: "rgb(var(--ca-900) / <alpha-value>)",
          950: "rgb(var(--ca-950) / <alpha-value>)",
          // semantic surfaces
          panel: "rgb(var(--ca-panel) / <alpha-value>)",
          header: "rgb(var(--ca-header) / <alpha-value>)",
          "search-bg": "rgb(var(--ca-search-bg) / <alpha-value>)",
          "input-bg": "rgb(var(--ca-input-bg) / <alpha-value>)",
          "bubble-in": "rgb(var(--ca-bubble-in) / <alpha-value>)",
          "bubble-in-text": "rgb(var(--ca-bubble-in-text) / <alpha-value>)",
          "bubble-out-text": "rgb(var(--ca-bubble-out-text) / <alpha-value>)",
          "bubble-out": "var(--ca-bubble-out)", // accent-derived (color-mix)
          wallpaper: "var(--ca-wallpaper-bg)",
          doodle: "var(--ca-doodle-color)",
          // brand accent (runtime-settable triplet) + derived soft
          accent: "rgb(var(--ca-accent) / <alpha-value>)",
          "on-accent": "rgb(var(--ca-on-accent) / <alpha-value>)",
          "accent-soft": "var(--ca-accent-soft)",
          // deeper fill for primary buttons: white label >= 4.7:1 on all 8 accents
          "accent-deep": "var(--ca-accent-deep)",
          // keyboard focus outline colour, derived from the accent (>= 3:1 on panel/header/wallpaper)
          focus: "var(--ca-focus)",
          // status
          online: "rgb(var(--ca-online) / <alpha-value>)",
          "tick-read": "rgb(var(--ca-tick-read) / <alpha-value>)",
          highlight: "rgb(var(--ca-highlight) / <alpha-value>)",
          info: "rgb(var(--ca-info) / <alpha-value>)",
          error: "rgb(var(--ca-error) / <alpha-value>)",
          "bad-ink": "rgb(var(--ca-bad-ink) / <alpha-value>)",
          // Secondary text (timestamps, placeholders, hints): >= 4.6 on every surface per theme.
          meta: "rgb(var(--ca-meta) / <alpha-value>)",
          warning: "rgb(var(--ca-warning) / <alpha-value>)",
        },

        // Notes (SmartRotom) — linked-notes surfaces + text + runtime accent,
        // all CSS-var-backed for real dark(default)/light theming. Values live in
        // the `.nt-app` base-layer plugin below. `--nt-accent`/`--nt-accent-fg`
        // are runtime-settable triplets (the tweaks accent picker sets them
        // inline on the root). Category hues (nt-c-*) are theme-independent and
        // drive folder/tag colours.
        nt: {
          // orange brand ramp (constant)
          50: "rgb(var(--nt-50) / <alpha-value>)",
          100: "rgb(var(--nt-100) / <alpha-value>)",
          200: "rgb(var(--nt-200) / <alpha-value>)",
          300: "rgb(var(--nt-300) / <alpha-value>)",
          400: "rgb(var(--nt-400) / <alpha-value>)",
          500: "rgb(var(--nt-500) / <alpha-value>)",
          600: "rgb(var(--nt-600) / <alpha-value>)",
          700: "rgb(var(--nt-700) / <alpha-value>)",
          800: "rgb(var(--nt-800) / <alpha-value>)",
          900: "rgb(var(--nt-900) / <alpha-value>)",
          950: "rgb(var(--nt-950) / <alpha-value>)",
          // category hues (constant) — folders + tags
          "c-primary": "rgb(var(--nt-c-primary) / <alpha-value>)",
          "c-secondary": "rgb(var(--nt-c-secondary) / <alpha-value>)",
          "c-accent": "rgb(var(--nt-c-accent) / <alpha-value>)",
          "c-success": "rgb(var(--nt-c-success) / <alpha-value>)",
          "c-warning": "rgb(var(--nt-c-warning) / <alpha-value>)",
          "c-error": "rgb(var(--nt-c-error) / <alpha-value>)",
          "c-info": "rgb(var(--nt-c-info) / <alpha-value>)",
          // surfaces (theme-dependent)
          bg: "rgb(var(--nt-bg) / <alpha-value>)",
          "bg-1": "rgb(var(--nt-bg-1) / <alpha-value>)",
          "bg-2": "rgb(var(--nt-bg-2) / <alpha-value>)",
          panel: "rgb(var(--nt-panel) / <alpha-value>)",
          "panel-2": "rgb(var(--nt-panel-2) / <alpha-value>)",
          elevated: "rgb(var(--nt-elevated) / <alpha-value>)",
          doc: "rgb(var(--nt-doc) / <alpha-value>)",
          // alpha-based surfaces (full colours)
          hover: "var(--nt-hover)",
          "hover-strong": "var(--nt-hover-strong)",
          border: "var(--nt-border)",
          "border-2": "var(--nt-border-2)",
          // text
          fg: "rgb(var(--nt-fg) / <alpha-value>)",
          "fg-muted": "rgb(var(--nt-fg-muted) / <alpha-value>)",
          "fg-subtle": "rgb(var(--nt-fg-subtle) / <alpha-value>)",
          // brand accent (runtime-settable) + status
          accent: "rgb(var(--nt-accent) / <alpha-value>)",
          "accent-fg": "rgb(var(--nt-accent-fg) / <alpha-value>)",
          "on-accent": "rgb(var(--nt-on-accent) / <alpha-value>)",
          ok: "rgb(var(--nt-ok) / <alpha-value>)",
          warn: "rgb(var(--nt-warn) / <alpha-value>)",
          bad: "rgb(var(--nt-bad) / <alpha-value>)",
          info: "rgb(var(--nt-c-info) / <alpha-value>)",
          // ── Rotulador tokens (design/styles.css), var-backed, light default ──
          paper: "rgb(var(--nt-paper) / <alpha-value>)",
          desk: "rgb(var(--nt-desk) / <alpha-value>)",
          side: "rgb(var(--nt-side) / <alpha-value>)",
          raise: "rgb(var(--nt-raise) / <alpha-value>)",
          ink: "rgb(var(--nt-ink) / <alpha-value>)",
          ink2: "rgb(var(--nt-ink2) / <alpha-value>)",
          ink3: "rgb(var(--nt-ink3) / <alpha-value>)",
          line: "var(--nt-line)",
          line2: "var(--nt-line2)",
          press: "var(--nt-press)",
          mk: "rgb(var(--nt-mk) / <alpha-value>)",
          pen: "rgb(var(--nt-pen) / <alpha-value>)",
          "pen-soft": "rgb(var(--nt-pen-soft) / <alpha-value>)",
          "ok-soft": "rgb(var(--nt-ok-soft) / <alpha-value>)",
          "warn-soft": "rgb(var(--nt-warn-soft) / <alpha-value>)",
          "bad-soft": "rgb(var(--nt-bad-soft) / <alpha-value>)",
          btn: "rgb(var(--nt-btn) / <alpha-value>)",
          "btn-ink": "rgb(var(--nt-btn-ink) / <alpha-value>)",
          dot: "var(--nt-dot)",
          // six marker hues (D3 keys m1..m6 = amarillo, verde, rosa, azul, naranja, lila)
          m1: "rgb(var(--nt-m1) / <alpha-value>)",
          m2: "rgb(var(--nt-m2) / <alpha-value>)",
          m3: "rgb(var(--nt-m3) / <alpha-value>)",
          m4: "rgb(var(--nt-m4) / <alpha-value>)",
          m5: "rgb(var(--nt-m5) / <alpha-value>)",
          m6: "rgb(var(--nt-m6) / <alpha-value>)",
        },

        // ── Taxi (SmartRotom) · "Teras Transit" ─────────────────────────────
        // Blue structure, yellow money: the blue ramp carries every structural
        // affordance (pins, player, routes) and stays fixed across themes, while
        // the amber accent is reserved for money and the one primary action per
        // surface. Backed by `.tx-app[data-theme]` — real light + dark.
        tx: {
          // canvas + map field (theme-dependent)
          bg: "rgb(var(--tx-bg-0) / <alpha-value>)",
          "bg-1": "rgb(var(--tx-bg-1) / <alpha-value>)",
          field: "rgb(var(--tx-field) / <alpha-value>)",
          // surfaces — the two translucent ones are alpha-composited over the
          // canvas, so they stay full colours rather than triplets.
          surface: "var(--tx-surface)",
          "surface-2": "var(--tx-surface-2)",
          "surface-solid": "rgb(var(--tx-surface-solid) / <alpha-value>)",
          "surface-raise": "rgb(var(--tx-surface-raise) / <alpha-value>)",
          line: "var(--tx-line)",
          "line-2": "var(--tx-line-2)",
          // ink ramp
          txt: "rgb(var(--tx-txt) / <alpha-value>)",
          "txt-2": "var(--tx-txt-2)",
          "txt-3": "var(--tx-txt-3)",
          // structural blue (constant — identical in both themes)
          "blue-300": "rgb(var(--tx-blue-300) / <alpha-value>)",
          "blue-400": "rgb(var(--tx-blue-400) / <alpha-value>)",
          "blue-500": "rgb(var(--tx-blue-500) / <alpha-value>)",
          "blue-600": "rgb(var(--tx-blue-600) / <alpha-value>)",
          "blue-700": "rgb(var(--tx-blue-700) / <alpha-value>)",
          "blue-ink": "rgb(var(--tx-blue-ink) / <alpha-value>)",
          // money accent (runtime-settable triplet; soft/glow follow it)
          accent: "rgb(var(--tx-accent) / <alpha-value>)",
          "accent-deep": "var(--tx-accent-deep)",
          "accent-soft": "var(--tx-accent-soft)",
          "accent-glow": "var(--tx-accent-glow)",
          "on-accent": "rgb(var(--tx-on-accent) / <alpha-value>)",
          money: "rgb(var(--tx-money) / <alpha-value>)",
          // status — ok/no are the original pair; warn/info are new, and bad aliases no
          ok: "rgb(var(--tx-ok) / <alpha-value>)",
          "ok-soft": "var(--tx-ok-soft)",
          "ok-ink": "rgb(var(--tx-ok-ink) / <alpha-value>)",
          no: "rgb(var(--tx-no) / <alpha-value>)",
          "no-soft": "var(--tx-no-soft)",
          bad: "rgb(var(--tx-no) / <alpha-value>)",
          "bad-soft": "var(--tx-no-soft)",
          warn: "rgb(var(--tx-warn) / <alpha-value>)",
          "warn-soft": "var(--tx-warn-soft)",
          info: "rgb(var(--tx-info) / <alpha-value>)",
          "info-soft": "var(--tx-info-soft)",
          // Ink ON a toast fill (the toast kinds), replacing the hard-coded #042a1c.
          "toast-ink": "rgb(var(--tx-toast-ink) / <alpha-value>)",
          // Blue as TEXT (RegionTag, StatBox icons). blue-ink above stays the fill ink.
          "blue-text": "rgb(var(--tx-blue-text) / <alpha-value>)",
          // Event-type inks (per theme; text on a 16% tint of the same colour).
          "ev-gym": "rgb(var(--tx-ev-gym) / <alpha-value>)",
          "ev-market": "rgb(var(--tx-ev-market) / <alpha-value>)",
          "ev-raid": "rgb(var(--tx-ev-raid) / <alpha-value>)",
          "ev-social": "rgb(var(--tx-ev-social) / <alpha-value>)",
          "ev-boss": "rgb(var(--tx-ev-boss) / <alpha-value>)",
          // map pin chrome (a pin sits on the field, not on a surface)
          "pin-bg": "var(--tx-pin-bg)",
          "pin-ink": "rgb(var(--tx-pin-ink) / <alpha-value>)",
          scrim: "var(--tx-scrim)",
        },

        // ════════════════════════════════════════════════════════════════════
        // LEGACY (Neon/v2) TOKEN VOCABULARY — @deprecated for Boffmedia v3, do
        // NOT use in new Boffmedia code. `boffmedia-v2` is deleted, but these
        // tokens are still live infrastructure for the OTHER design systems that
        // share this one config: SmartRotom, wingull, and the shadcn-compat
        // `components/ui` layer (hundreds of consumers). Not prunable until those
        // migrate. The CURRENT Boffmedia v3 vocabulary is further down:
        // base/panel/line/txt/accent/ok/warn/bad/signal.
        // ════════════════════════════════════════════════════════════════════

        // Standard gray palette for compatibility
        gray: {
          50: "#f9fafb",
          100: "#f3f4f6",
          200: "#e5e7eb",
          300: "#d1d5db",
          400: "#9ca3af",
          500: "#6b7280",
          600: "#4b5563",
          700: "#374151",
          800: "#1f2937",
          850: "#141b28",
          900: "#111827",
          950: "#030712",
        },

        // ── Semantic surface layers ───────────────────────────────────────────
        // bg-base, bg-layer-1, bg-layer-2, bg-layer-3
        // from-layer-1, to-layer-2, ring-offset-layer-1, etc.
        "layer-1": "var(--layer-1)",
        "layer-2": "var(--layer-2)",
        "layer-3": "var(--layer-3)",

        // ── Brand: primary (orange) ───────────────────────────────────────────
        // bg-primary, bg-primary-hover, bg-primary-active, bg-primary-soft, bg-primary-on
        // text-primary, text-primary-hover, border-primary, etc.
        primary: {
          DEFAULT: "var(--primary)",
          hover:   "var(--primary-hover)",
          active:  "var(--primary-active)",
          soft:    "var(--primary-soft)",
          on:      "var(--on-primary)",
        },

        // ── Brand: secondary (cyan) ───────────────────────────────────────────
        secondary: {
          DEFAULT: "var(--secondary)",
          hover:   "var(--secondary-hover)",
          active:  "var(--secondary-active)",
          soft:    "var(--secondary-soft)",
          on:      "var(--on-secondary)",
        },

        // ── Semantic status ───────────────────────────────────────────────────
        success: {
          DEFAULT: "var(--success)",
          hover:   "var(--success-hover)",
          soft:    "var(--success-soft)",
          border:  "var(--success-border)",
          on:      "var(--on-success)",
        },
        warning: {
          DEFAULT: "var(--warning)",
          hover:   "var(--warning-hover)",
          soft:    "var(--warning-soft)",
          border:  "var(--warning-border)",
          on:      "var(--on-warning)",
        },
        danger: {
          DEFAULT: "var(--danger)",
          hover:   "var(--danger-hover)",
          soft:    "var(--danger-soft)",
          border:  "var(--danger-border)",
          on:      "var(--on-danger)",
        },
        // info: merged after `...baseColors` below (base now owns info.tint / info.fg).

        // ── Typography ────────────────────────────────────────────────────────
        // text-ink, text-ink-muted, text-ink-dim
        ink: {
          DEFAULT: "var(--text)",
          muted:   "var(--text-muted)",
          dim:     "var(--text-dim)",
        },

        // ── Borders ───────────────────────────────────────────────────────────
        // border-edge, border-edge-strong, border-edge-divider
        edge: {
          DEFAULT: "var(--border)",
          strong:  "var(--border-strong)",
          divider: "var(--divider)",
        },

        // ── Chart palette ─────────────────────────────────────────────────────
        // bg-chart-1 … bg-chart-8
        chart: {
          1: "var(--chart-1)",
          2: "var(--chart-2)",
          3: "var(--chart-3)",
          4: "var(--chart-4)",
          5: "var(--chart-5)",
          6: "var(--chart-6)",
          7: "var(--chart-7)",
          8: "var(--chart-8)",
        },

        // ── Interaction tokens ────────────────────────────────────────────────
        "row-hover":    "var(--row-hover)",
        "row-selected": "var(--row-selected)",
        skeleton:       "var(--skeleton)",
        scrim:          "var(--scrim)",
        backdrop:       "var(--backdrop)",
        "image-overlay": "var(--image-overlay)",
        glass: {
          DEFAULT: "var(--glass)",
          border:  "var(--glass-border)",
        },

        // ── Badge state colors ────────────────────────────────────────────────
        // bg-badge-live, bg-badge-draft, etc.
        badge: {
          live:       "var(--badge-live)",
          draft:      "var(--badge-draft)",
          archived:   "var(--badge-archived)",
          processing: "var(--badge-processing)",
          paused:     "var(--badge-paused)",
        },

        // ── Code blocks ───────────────────────────────────────────────────────
        // bg-code, border-code-border, text-syntax-keyword, etc.
        code: {
          DEFAULT: "var(--code-bg)",
          border:  "var(--code-border)",
        },
        syntax: {
          keyword: "var(--syntax-keyword)",
          string:  "var(--syntax-string)",
          number:  "var(--syntax-number)",
          comment: "var(--syntax-comment)",
        },

        // ── Shadcn/ui compatibility — namespaced to avoid collision ───────────
        border: "hsl(var(--ui-border))",
        input: "hsl(var(--ui-input))",
        ring: "hsl(var(--ui-ring))",
        background: "hsl(var(--ui-background))",
        foreground: "hsl(var(--ui-foreground))",
        destructive: {
          DEFAULT: "hsl(var(--ui-destructive))",
          foreground: "hsl(var(--ui-destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--ui-muted))",
          foreground: "hsl(var(--ui-muted-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--ui-popover))",
          foreground: "hsl(var(--ui-popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--ui-card))",
          foreground: "hsl(var(--ui-card-foreground))",
        },

        // ════════════════════════════════════════════════════════════════════
        // BOFFMEDIA V3 — CURRENT TOKEN VOCABULARY. Use these in all new code:
        // surfaces base/base-2/base-deep/panel · hairlines line · text txt
        // brand accent · status ok/warn/bad/signal.
        // ════════════════════════════════════════════════════════════════════

        // ── Boffmedia v3 vocabulary ───────────────────────────────────────────
        // surfaces base/base-2/base-deep/panel · hairlines line · text txt
        // brand accent · status ok/warn/bad/signal. Shared with the launcher.
        ...baseColors,
        info: {
          ...baseColors.info,
          hover:   "var(--info-hover)",
          border:  "var(--info-border)",
          on:      "var(--on-info)",
        },

        // ════════════════════════════════════════════════════════════════════
        // SMARTROTOM v3 CHROME — SmartRotom-owned vocabulary, structurally a
        // sibling of the Boffmedia v3 block above but a separate namespace so
        // the two design systems stay isolated (CLAUDE.md). Var-backed aliases
        // (see globals.css --sr-*) so the theme picker drives them for free.
        // Use with the shared geometry (cut/cut-corner/cut-tag) + font-display.
        // ════════════════════════════════════════════════════════════════════
        sr: {
          bg:        "var(--sr-bg)",
          panel:     "var(--sr-panel)",
          "panel-2": "var(--sr-panel-2)",
          line:      "var(--sr-line)",
          "line-2":  "var(--sr-line-2)",
          txt: {
            DEFAULT: "var(--sr-txt)",
            muted:   "var(--sr-txt-muted)",
            dim:     "var(--sr-txt-dim)",
          },
          accent: {
            DEFAULT: "var(--sr-accent)",
            bright:  "var(--sr-accent-bright)",
            soft:    "var(--sr-accent-soft)",
            line:    "var(--sr-accent-line)",
            ink:     "var(--sr-accent-ink)",
          },
          ok:   "var(--sr-ok)",
          warn: "var(--sr-warn)",
          bad:  "var(--sr-bad)",
          info: "var(--sr-info)",
          neutral: "var(--sr-neutral)",
          focus: "var(--sr-focus)",
          // Tone tints: soft bg + readable ink (>=4.5:1). `bg-sr-ok-soft text-sr-ok-ink`.
          "ok-soft":      "var(--sr-ok-soft)",
          "ok-ink":       "var(--sr-ok-ink)",
          "warn-soft":    "var(--sr-warn-soft)",
          "warn-ink":     "var(--sr-warn-ink)",
          "bad-soft":     "var(--sr-bad-soft)",
          "bad-ink":      "var(--sr-bad-ink)",
          "info-soft":    "var(--sr-info-soft)",
          "info-ink":     "var(--sr-info-ink)",
          "neutral-soft": "var(--sr-neutral-soft)",
          "neutral-ink":  "var(--sr-neutral-ink)",
        },
        // ════════════════════════════════════════════════════════════════════
        // POKÉDEX (SmartRotom) — dark/gaming palette. Values ported 1:1 from the
        // handoff styles.css (dark theme baked as hex). Namespaced `pk-*` so it
        // stays isolated from the other design systems sharing this config.
        // Per-type / status / rarity colours are DATA-DRIVEN and live as JS maps
        // in pokedex/_utils (applied via inline style), NOT here — a dynamic
        // `bg-pk-type-${t}` class can't be JIT-compiled (the f12 bug we're fixing).
        // ════════════════════════════════════════════════════════════════════
        pk: {
          // Content accent: var-backed (declared on .pk-app per Aspecto; the fallback is the Rotom orange).
          primary: {
            50: "rgb(var(--pk-p-50, 255 247 237) / <alpha-value>)",
            100: "rgb(var(--pk-p-100, 255 237 213) / <alpha-value>)",
            200: "rgb(var(--pk-p-200, 254 215 170) / <alpha-value>)",
            300: "rgb(var(--pk-p-300, 253 186 116) / <alpha-value>)",
            400: "rgb(var(--pk-p-400, 251 146 60) / <alpha-value>)",
            500: "rgb(var(--pk-p-500, 249 115 22) / <alpha-value>)",
            600: "rgb(var(--pk-p-600, 234 88 12) / <alpha-value>)",
            700: "rgb(var(--pk-p-700, 194 65 12) / <alpha-value>)",
            800: "rgb(var(--pk-p-800, 154 52 18) / <alpha-value>)",
            900: "rgb(var(--pk-p-900, 124 45 18) / <alpha-value>)",
            ink: "rgb(var(--pk-p-ink, 26 15 6) / <alpha-value>)",
          },
          secondary: {
            300: "#67e8f9", 400: "#22d3ee", 500: "#06b6d4",
            600: "#0891b2", 700: "#0e7490", 900: "#164e63",
          },
          accent: {
            300: "#d8b4fe", 400: "#c084fc", 500: "#a855f7",
            600: "#9333ea", 900: "#4c1d95",
          },
          highlight: { 400: "#a3e635", 500: "#84cc16" },
          // 500 lifted from #677790 (3.9:1 on the lightest Pokédex panel) to #75859d (4.8:1):
          // it carries the small mono labels — dex numbers, column heads, counts.
          surface: {
            50: "#f9fbfd", 100: "#f2f6fa", 200: "#e4eaf2", 300: "#cdd7e3",
            400: "#97a6bb", 500: "#75859d", 600: "#4a576e", 700: "#36415a",
            800: "#18212f", 900: "#0c1321", 950: "#030609",
          },
          success: "#10b981", warning: "#f59e0b", error: "#ef4444",
          // Shiny sparkle / text colour (was a raw #f0abfc in screens).
          shiny: "#f0abfc",
          // Pokédex redesign (SL1) — warm dark ramps, literal hex. gr = ground,
          // ln = rules, tx = text, mark = the three dex states, sel = selection.
          gr: { 0: "#0e0c0b", 1: "#161312", 2: "#1e1a18", 3: "#292421" },
          ln: { 1: "#2c2623", 2: "#433a33", 3: "#64574c" },
          tx: { 1: "#f6f2ef", 2: "#c0b6ae", 3: "#978b81" },
          mark: { caught: "#f6f2ef", seen: "#f5c451", unseen: "#5d6e7e" },
          sel: { ring: "rgb(var(--pk-p-300, 253 186 116) / <alpha-value>)", inset: "rgb(var(--pk-p-400, 251 146 60) / <alpha-value>)" },
          // Band colours are var-backed (declared on .pk-app) so one attribute can swap them.
          band: {
            DEFAULT: "rgb(var(--pk-band) / <alpha-value>)",
            ink: "rgb(var(--pk-band-ink) / <alpha-value>)",
            ink2: "rgb(var(--pk-band-ink2) / <alpha-value>)",
          },
          key: {
            DEFAULT: "rgb(var(--pk-key) / <alpha-value>)",
            ink: "rgb(var(--pk-key-ink) / <alpha-value>)",
          },
        },

        // ════════════════════════════════════════════════════════════════════
        // Arcade (SmartRotom) — `ar-*`. Synthwave, dark-only: a deep violet void
        // lit by four neons. There is no light mode; the app ignores the theme
        // picker's mode entirely (a single-mode app).
        // CSS-var backed (declared on `.ar-app`) rather than baked hex, because
        // the effect layer below — horizon, marquee, chrom, glows — has to read
        // the palette from inside plugin CSS. Alpha works: `bg-ar-cyan/12`.
        // The five neons are semantic *accents*, not a ramp: cyan = system/UI,
        // magenta = live/hot, violet = rare, amber = reward, lime = confirmed.
        // ════════════════════════════════════════════════════════════════════
        ar: {
          bg:       "rgb(var(--ar-bg) / <alpha-value>)",
          void:     "rgb(var(--ar-void) / <alpha-value>)",
          "void-2": "rgb(var(--ar-void-2) / <alpha-value>)",
          "void-3": "rgb(var(--ar-void-3) / <alpha-value>)",
          ink: {
            DEFAULT: "rgb(var(--ar-ink) / <alpha-value>)",
            dim:     "rgb(var(--ar-ink-dim) / <alpha-value>)",
            muted:   "rgb(var(--ar-ink-muted) / <alpha-value>)",
          },
          magenta: {
            DEFAULT: "rgb(var(--ar-magenta) / <alpha-value>)",
            2:       "rgb(var(--ar-magenta-2) / <alpha-value>)",
            // Bottom gradient stop of the accent button fill (dark ink >= 4.5 here).
            3:       "rgb(var(--ar-magenta-3) / <alpha-value>)",
          },
          // Dark ink used on every accent/bad fill (dark ink >= 4.5 at every stop).
          "on-accent": "rgb(var(--ar-on-accent) / <alpha-value>)",
          cyan: {
            DEFAULT: "rgb(var(--ar-cyan) / <alpha-value>)",
            2:       "rgb(var(--ar-cyan-2) / <alpha-value>)",
          },
          violet: {
            DEFAULT: "rgb(var(--ar-violet) / <alpha-value>)",
            2:       "rgb(var(--ar-violet-2) / <alpha-value>)",
          },
          amber:  "rgb(var(--ar-amber) / <alpha-value>)",
          lime:   "rgb(var(--ar-lime) / <alpha-value>)",
          danger: {
            DEFAULT: "rgb(var(--ar-danger) / <alpha-value>)",
            3:       "rgb(var(--ar-danger-3) / <alpha-value>)",
          },
          line:          "var(--ar-line)",
          "line-strong": "var(--ar-line-strong)",
          panel:         "var(--ar-panel)",
          "panel-2":     "var(--ar-panel-2)",
        },
        // ════════════════════════════════════════════════════════════════════
        // PC (SmartRotom) — `pc-*`. The storage console: a slate void behind
        // frosted glass panels. Dark-only — the app ignores the theme picker's
        // mode, like Pokédex, Arcade and Misiones.
        // CSS-var backed (declared on `.pc-app`) rather than baked hex, because
        // the glass/slot/wallpaper component classes below have to read the
        // palette from inside plugin CSS. Alpha works: `bg-pc-accent/16`.
        // Blue is the ONE structural accent; the other six are strictly
        // semantic roles and never decorate: cyan = multi-select, violet =
        // compare/filters, green = valid drop, amber = held item, rose =
        // destructive/fainted, gold = shiny.
        // ════════════════════════════════════════════════════════════════════
        pc: {
          bg:    "rgb(var(--pc-bg) / <alpha-value>)",
          "bg-1": "rgb(var(--pc-bg-1) / <alpha-value>)",
          "bg-2": "rgb(var(--pc-bg-2) / <alpha-value>)",
          fg: {
            DEFAULT: "rgb(var(--pc-fg) / <alpha-value>)",
            muted:   "rgb(var(--pc-fg-muted) / <alpha-value>)",
            subtle:  "rgb(var(--pc-fg-subtle) / <alpha-value>)",
          },
          accent: {
            DEFAULT: "rgb(var(--pc-accent) / <alpha-value>)",
            strong:  "rgb(var(--pc-accent-strong) / <alpha-value>)",
            // Primary button fill: white label >= 4.6:1 (bg-gradient-to-b from-pc-accent-deep to-pc-accent-deep-2)
            deep:    "rgb(var(--pc-accent-deep) / <alpha-value>)",
            "deep-2": "rgb(var(--pc-accent-deep-2) / <alpha-value>)",
          },
          cyan:   "rgb(var(--pc-cyan) / <alpha-value>)",
          violet: "rgb(var(--pc-violet) / <alpha-value>)",
          green:  "rgb(var(--pc-green) / <alpha-value>)",
          amber:  "rgb(var(--pc-amber) / <alpha-value>)",
          rose:   "rgb(var(--pc-rose) / <alpha-value>)",
          gold:   "rgb(var(--pc-gold) / <alpha-value>)",
          // Grammar tone names (accent|ok|warn|bad|info|neutral) over the role hues, so screens name
          // the meaning, not the colour: ok = green, warn = amber, bad = rose, info = violet.
          ok:     "rgb(var(--pc-green) / <alpha-value>)",
          warn:   "rgb(var(--pc-amber) / <alpha-value>)",
          bad:    "rgb(var(--pc-rose) / <alpha-value>)",
          info:   "rgb(var(--pc-violet) / <alpha-value>)",
          line:          "var(--pc-line)",
          "line-strong": "var(--pc-line-strong)",
          panel:         "var(--pc-panel)",
          "panel-2":     "var(--pc-panel-2)",
          "panel-solid": "rgb(var(--pc-panel-solid) / <alpha-value>)",
        },
        // ════════════════════════════════════════════════════════════════════
        // MISIONES (SmartRotom) — `ms-*`. The tavern quest board: a cork+wood
        // tablón holding parchment papers pinned with wax seals. Dark-only, one
        // palette (Pergamino) — the app ignores the theme picker's mode, like
        // Pokédex and Arcade.
        // CSS-var backed (declared on `.ms-app`) rather than baked hex so the
        // paper/cork/wood component classes below can read the palette from
        // inside plugin CSS. Alpha works: `border-ms-ink-3/30`, `bg-ms-gold-2/12`.
        // The seal colours are STATUS-driven: they are applied through a literal
        // class map / SVG fill in `_utils/status.ts`, never `bg-ms-seal-${s}`.
        // ════════════════════════════════════════════════════════════════════
        ms: {
          board: {
            3:         "rgb(var(--ms-board-3) / <alpha-value>)",
          },
          paper: {
            1:    "rgb(var(--ms-paper-1) / <alpha-value>)",
            2:    "rgb(var(--ms-paper-2) / <alpha-value>)",
            3:    "rgb(var(--ms-paper-3) / <alpha-value>)",
            edge: "rgb(var(--ms-paper-edge) / <alpha-value>)",
          },
          ink: {
            1: "rgb(var(--ms-ink-1) / <alpha-value>)",
            2: "rgb(var(--ms-ink-2) / <alpha-value>)",
            3: "rgb(var(--ms-ink-3) / <alpha-value>)",
          },
          gold: {
            1: "rgb(var(--ms-gold-1) / <alpha-value>)",
            2: "rgb(var(--ms-gold-2) / <alpha-value>)",
            3: "rgb(var(--ms-gold-3) / <alpha-value>)",
            4: "rgb(var(--ms-gold-4) / <alpha-value>)",
          },
          seal: {
            active:    "rgb(var(--ms-seal-active) / <alpha-value>)",
            available: "rgb(var(--ms-seal-available) / <alpha-value>)",
            completed: "rgb(var(--ms-seal-completed) / <alpha-value>)",
            failed:    "rgb(var(--ms-seal-failed) / <alpha-value>)",
            locked:    "rgb(var(--ms-seal-locked) / <alpha-value>)",
          },
          // ── Misiones v2 (SL1): literal hex, no palette re-themes them. Contrast
          // floors were measured on these values; seal inks are >= 4.5:1 on parchment.
          tinta:  { DEFAULT: "#24170C", suave: "#54402A", rotulo: "#6F5638", mano: "#26264F" },
          foco:   { DEFAULT: "#F5D785" },
          madera: { fondo: "#21140B", marco: "#3B2211", "marco-fondo": "#0C0603", rotulo: "#F6E3B0", carril: "#F4E8C8", oro: "#D9A441" },
          corcho: { DEFAULT: "#8E6034" },
          cordel: { claro: "#D4B47C", oscuro: "#8A6A32" },
          cera:   { disponible: "#C2371B", vigente: "#D6A13F", completada: "#2F4F7F", fallida: "#1E1A17", sellada: "#9A8F7C", glifo: "#2A1A0A", claro: "#FBF0CF" },
          sello:  { disponible: "#A32B12", vigente: "#7A4E0A", sellada: "#4E463A", completada: "#27446F", fallida: "#24170C" },
          // La Trama (SL3): the three strings and their tags. `des` = Desbloquea, `req` = Requiere, `rel` = Relacionado.
          hilo:   { des: "#B3261D", req: "#1F1B24", rel: "#8A6A32", tag: "#F6ECCF" },
          // La Mazmorra (SL5): the chalk slate. `texto` and `suave` are the chalk on `pizarra`.
          tiza:   { pizarra: "#2F3533", texto: "#F1EEE4", suave: "#B9B6AA" },
        },
        // ════════════════════════════════════════════════════════════════════
        // FURRET TODAY (SmartRotom) — `ft-*`. A pop-art printed magazine: warm
        // newsprint paper, comic ink, and six saturated accents that behave like
        // spot colours on a press. Light-only — the paper IS the design, so the
        // app ignores the theme picker's mode (like Pokédex, Arcade, Misiones —
        // SMARTROTOM_V3.md §2b). The dark "ink" cover is a SECTION, not a theme.
        // CSS-var backed (declared on `.ft-app`) so the halftone/newsprint/stripe
        // component classes below can read the palette from inside plugin CSS.
        // Alpha works: `bg-ft-pink/12`, `border-ft-ink/30`.
        // The six accents are DATA-DRIVEN (an article's category picks one), so
        // they are applied through the literal class maps in `_utils/accents.ts`
        // — never `bg-ft-${accent}` (dynamic classes silently never compile).
        // ════════════════════════════════════════════════════════════════════
        ft: {
          ink:   "rgb(var(--ft-ink) / <alpha-value>)",
          paper: {
            DEFAULT: "rgb(var(--ft-paper) / <alpha-value>)",
            2:       "rgb(var(--ft-paper-2) / <alpha-value>)",
            dark:    "rgb(var(--ft-paper-dark) / <alpha-value>)",
          },
          // Body copy sits a touch warmer/lighter than pure ink so long-form
          // reading does not vibrate against the cream paper.
          body:  "rgb(var(--ft-body) / <alpha-value>)",
          deck:  "rgb(var(--ft-deck) / <alpha-value>)",
          pink: {
            DEFAULT: "rgb(var(--ft-pink) / <alpha-value>)",
            soft:    "rgb(var(--ft-pink-soft) / <alpha-value>)",
            // Pink as TEXT (eyebrows, field labels, links).
            ink:     "rgb(var(--ft-pink-ink) / <alpha-value>)",
          },
          yellow: {
            DEFAULT: "rgb(var(--ft-yellow) / <alpha-value>)",
            soft:    "rgb(var(--ft-yellow-soft) / <alpha-value>)",
          },
          cyan: {
            DEFAULT: "rgb(var(--ft-cyan) / <alpha-value>)",
            soft:    "rgb(var(--ft-cyan-soft) / <alpha-value>)",
          },
          orange: {
            DEFAULT: "rgb(var(--ft-orange) / <alpha-value>)",
            soft:    "rgb(var(--ft-orange-soft) / <alpha-value>)",
          },
          purple: {
            DEFAULT: "rgb(var(--ft-purple) / <alpha-value>)",
            soft:    "rgb(var(--ft-purple-soft) / <alpha-value>)",
            ink:     "rgb(var(--ft-purple-ink) / <alpha-value>)",
          },
          lime:  "rgb(var(--ft-lime) / <alpha-value>)",
          red: {
            DEFAULT: "rgb(var(--ft-red) / <alpha-value>)",
            ink:     "rgb(var(--ft-red-ink) / <alpha-value>)",
          },
          bad:         "rgb(var(--ft-bad) / <alpha-value>)",
          placeholder: "rgb(var(--ft-placeholder) / <alpha-value>)",
        },
        // ════════════════════════════════════════════════════════════════════
        // GOBIERNO DE TERAS (SmartRotom) — `gt-*`. A civic institution printed
        // on warm paper: cream surfaces, warm-black ink, municipal green and
        // heraldic gold. Light-only — the paper IS the design, so the app
        // ignores the theme picker's mode (like Furret Today, Pokédex, Arcade,
        // Misiones — SMARTROTOM_V3.md §2b).
        //
        // `accent` is the one themeable axis: four institutional colours
        // (civic / navy / burgundy / gold) swapped by `data-accent` on the
        // scope root. The six `dep-*` hues are NOT themeable — a department's
        // colour is its identity, and it stays put whatever the accent is.
        // ════════════════════════════════════════════════════════════════════
        gt: {
          paper: {
            bg: "rgb(var(--gt-paper-bg) / <alpha-value>)",
            0:  "rgb(var(--gt-paper-0) / <alpha-value>)",
            1:  "rgb(var(--gt-paper-1) / <alpha-value>)",
            2:  "rgb(var(--gt-paper-2) / <alpha-value>)",
            3:  "rgb(var(--gt-paper-3) / <alpha-value>)",
          },
          line: {
            DEFAULT: "rgb(var(--gt-line) / <alpha-value>)",
            strong:  "rgb(var(--gt-line-strong) / <alpha-value>)",
            soft:    "rgb(var(--gt-line-soft) / <alpha-value>)",
          },
          ink: {
            900: "rgb(var(--gt-ink-900) / <alpha-value>)",
            800: "rgb(var(--gt-ink-800) / <alpha-value>)",
            700: "rgb(var(--gt-ink-700) / <alpha-value>)",
            600: "rgb(var(--gt-ink-600) / <alpha-value>)",
            500: "rgb(var(--gt-ink-500) / <alpha-value>)",
            400: "rgb(var(--gt-ink-400) / <alpha-value>)",
            300: "rgb(var(--gt-ink-300) / <alpha-value>)",
          },
          civic: {
            DEFAULT: "rgb(var(--gt-civic) / <alpha-value>)",
            700:     "rgb(var(--gt-civic-700) / <alpha-value>)",
            600:     "rgb(var(--gt-civic-600) / <alpha-value>)",
            300:     "rgb(var(--gt-civic-300) / <alpha-value>)",
            tint:    "rgb(var(--gt-civic-tint) / <alpha-value>)",
          },
          gold: {
            DEFAULT: "rgb(var(--gt-gold) / <alpha-value>)",
            600:     "rgb(var(--gt-gold-600) / <alpha-value>)",
            // Fill for white labels (gold itself is 3.48:1 with white). 700 at rest, 800 on hover.
            700:     "rgb(var(--gt-gold-700) / <alpha-value>)",
            800:     "rgb(var(--gt-gold-800) / <alpha-value>)",
            300:     "rgb(var(--gt-gold-300) / <alpha-value>)",
            tint:    "rgb(var(--gt-gold-tint) / <alpha-value>)",
            // Gold as TEXT on paper and its tint.
            ink:     "rgb(var(--gt-gold-ink) / <alpha-value>)",
          },
          // The accent follows `data-accent`; everything else here does not.
          accent: {
            DEFAULT: "rgb(var(--gt-accent) / <alpha-value>)",
            strong:  "rgb(var(--gt-accent-strong) / <alpha-value>)",
            tint:    "rgb(var(--gt-accent-tint) / <alpha-value>)",
          },
          dep: {
            urbanismo: "rgb(var(--gt-dep-urbanismo) / <alpha-value>)",
            seguridad: "rgb(var(--gt-dep-seguridad) / <alpha-value>)",
            hacienda:  "rgb(var(--gt-dep-hacienda) / <alpha-value>)",
            justicia:  "rgb(var(--gt-dep-justicia) / <alpha-value>)",
            poblacion: "rgb(var(--gt-dep-poblacion) / <alpha-value>)",
            gobierno:  "rgb(var(--gt-dep-gobierno) / <alpha-value>)",
          },
          // Status: the text inks clear 4.5 on paper and on their own 12% tint.
          ok:     { DEFAULT: "rgb(var(--gt-ok) / <alpha-value>)",     tint: "rgb(var(--gt-ok-tint) / <alpha-value>)",     ink: "rgb(var(--gt-ok-ink) / <alpha-value>)" },
          // `strong` is a solid fill that takes white ink (the solid warn badge).
          warn:   { DEFAULT: "rgb(var(--gt-warn) / <alpha-value>)",   tint: "rgb(var(--gt-warn-tint) / <alpha-value>)",   ink: "rgb(var(--gt-warn-ink) / <alpha-value>)", strong: "rgb(var(--gt-warn-strong) / <alpha-value>)" },
          danger: { DEFAULT: "rgb(var(--gt-danger) / <alpha-value>)", tint: "rgb(var(--gt-danger-tint) / <alpha-value>)" },
          // Meaning alias: bad = danger.
          bad:    { DEFAULT: "rgb(var(--gt-danger) / <alpha-value>)", tint: "rgb(var(--gt-danger-tint) / <alpha-value>)" },
          info:   { DEFAULT: "rgb(var(--gt-info) / <alpha-value>)",   tint: "rgb(var(--gt-info-tint) / <alpha-value>)",   ink: "rgb(var(--gt-info-ink) / <alpha-value>)" },
          // Department hues as text: every hue is below 4.5 on paper-3 or on its own tint, so
          // each department reads in its own ink (same hue, deeper); the fill stays the hue.
          "urbanismo-ink": "rgb(var(--gt-urbanismo-ink) / <alpha-value>)",
          "gobierno-ink":  "rgb(var(--gt-gobierno-ink) / <alpha-value>)",
          "seguridad-ink": "rgb(var(--gt-seguridad-ink) / <alpha-value>)",
          "hacienda-ink":  "rgb(var(--gt-hacienda-ink) / <alpha-value>)",
          "justicia-ink":  "rgb(var(--gt-justicia-ink) / <alpha-value>)",
          "poblacion-ink": "rgb(var(--gt-poblacion-ink) / <alpha-value>)",
        },
        // ════════════════════════════════════════════════════════════════════
        // Rooker (SmartRotom) — "el nido social". Backed by `.rk-app[data-theme]`
        // with THREE canvases, not two: Claro, Tenue and Oscuro. Light/dark still
        // comes from the platform picker — what the app owns
        // is *which* dark, which is a contrast preference, not a theme.
        //
        // The accent is a runtime triplet (`--rk-accent`, six choices) and every
        // brand surface derives off it through Tailwind's alpha channel, so one
        // var swap repaints the whole timeline. What must NOT follow the accent
        // are the action colours: a Retrino is always green and a heart is always
        // pink, exactly as on Twitter — recolouring them would destroy the
        // learned meaning. Those five reaction hues are therefore constants.
        // ════════════════════════════════════════════════════════════════════
        // ════════════════════════════════════════════════════════════════════
        // WIGGLYPOP (SmartRotom) — `wp-*`. The bubbly marketplace: Wallapop's
        // friendly second-hand shop crossed with Wigglytuff's balloon pink.
        // Light-only, like Furret Today and Gobierno — the pink-cream paper IS
        // the product, so the app ignores the theme picker's mode.
        // There is no `data-theme` axis on `.wp-app`.
        //
        // TWO accents, and the split is the whole system:
        //   · `wp-accent` (balloon pink) = IDENTITY and ACTION — the brand, the
        //     primary button, the active tab, every focus ring.
        //   · `wp-teal` (Wallapop's teal) = MONEY and TRUST — every price, the
        //     valuation box, the escrow/verified badges. It is never decorative.
        // Keeping money teal is what stops a page of pink prices from turning
        // into visual noise, and it is why a price is legible at a glance.
        //
        // The four rarity hues are DATA-DRIVEN (a Pokémon's IVs pick one), so
        // they are applied through the literal class maps in `_utils/rarity.ts`
        // — never `text-wp-rarity-${r}` (dynamic classes never compile).
        // ════════════════════════════════════════════════════════════════════
        wp: {
          // Surfaces: a pink-cream page, white cards. `bg` is the page, `panel`
          // is the frosted chrome (used at /90), `panel-2` the sunken tint.
          bg: "rgb(var(--wp-bg) / <alpha-value>)",
          "bg-soft": "rgb(var(--wp-bg-soft) / <alpha-value>)",
          panel: "rgb(var(--wp-panel) / <alpha-value>)",
          "panel-2": "rgb(var(--wp-panel-2) / <alpha-value>)",
          // Wigglytuff's belly — the wallet pill and nothing else. It is the one
          // warm note in a cool-pink page, which is what makes money feel held.
          cream: {
            DEFAULT: "rgb(var(--wp-cream) / <alpha-value>)",
            deep: "rgb(var(--wp-cream-deep) / <alpha-value>)",
          },
          // Hairlines are a dusty plum, not grey. One triplet, two strengths via
          // alpha: `border-wp-line/24` is the default rule, `/46` the strong one.
          line: "rgb(var(--wp-line) / <alpha-value>)",
          // Text is deep plum, never black — #000 on this page reads as a hole.
          fg: {
            DEFAULT: "rgb(var(--wp-fg) / <alpha-value>)",
            muted: "rgb(var(--wp-fg-muted) / <alpha-value>)",
            subtle: "rgb(var(--wp-fg-subtle) / <alpha-value>)",
          },
          accent: {
            DEFAULT: "rgb(var(--wp-accent) / <alpha-value>)",
            strong: "rgb(var(--wp-accent-strong) / <alpha-value>)",
            // The two stops of the primary gradient (`.wp-grad-primary`).
            light: "rgb(var(--wp-accent-light) / <alpha-value>)",
          },
          // Money + trust. `teal` is the price colour; `teal-deep` is text ON a
          // teal-tinted surface (the trust chip), where plain teal would fail AA.
          teal: {
            DEFAULT: "rgb(var(--wp-teal) / <alpha-value>)",
            deep: "rgb(var(--wp-teal-deep) / <alpha-value>)",
          },
          green: "rgb(var(--wp-green) / <alpha-value>)",
          violet: "rgb(var(--wp-violet) / <alpha-value>)",
          // A violet FILL that takes white ink (violet itself fails with both inks).
          "violet-strong": "rgb(var(--wp-violet-strong) / <alpha-value>)",
          amber: "rgb(var(--wp-amber) / <alpha-value>)",
          gold: "rgb(var(--wp-gold) / <alpha-value>)",
          rose: "rgb(var(--wp-rose) / <alpha-value>)",
          // The ink that sits ON an accent fill (labels on primary, active Seg/Tabs,
          // badges). Pick B: one dark ink, every fill clears 4.5.
          "on-accent": "rgb(var(--wp-on-accent) / <alpha-value>)",
          // Text inks: the same hues darkened until they read as text on the page,
          // the white cards and the tints. Colour stays for fills and marks; `-ink`
          // is for words.
          "teal-ink":   "rgb(var(--wp-teal-ink) / <alpha-value>)",
          "violet-ink": "rgb(var(--wp-violet-ink) / <alpha-value>)",
          "gold-ink":   "rgb(var(--wp-gold-ink) / <alpha-value>)",
          "comun-ink":  "rgb(var(--wp-comun-ink) / <alpha-value>)",
          "accent-ink": "rgb(var(--wp-accent-ink) / <alpha-value>)",
          "rose-ink":   "rgb(var(--wp-rose-ink) / <alpha-value>)",
          "green-ink":  "rgb(var(--wp-green-ink) / <alpha-value>)",
          "amber-ink":  "rgb(var(--wp-amber-ink) / <alpha-value>)",
          // Meaning aliases (status UI): ok=green, warn=amber, bad=rose, info=teal.
          ok:   "rgb(var(--wp-green) / <alpha-value>)",
          warn: "rgb(var(--wp-amber) / <alpha-value>)",
          bad:  "rgb(var(--wp-rose) / <alpha-value>)",
          info: "rgb(var(--wp-teal) / <alpha-value>)",
          "ok-ink":   "rgb(var(--wp-green-ink) / <alpha-value>)",
          "warn-ink": "rgb(var(--wp-amber-ink) / <alpha-value>)",
          "bad-ink":  "rgb(var(--wp-rose-ink) / <alpha-value>)",
          "info-ink": "rgb(var(--wp-teal-ink) / <alpha-value>)",
          // Rarity. Note `raro` IS teal and `legendario` IS gold — deliberately
          // the same triplets, so the rarity ramp and the money/reward ramp stay
          // one palette rather than two competing ones.
          rarity: {
            comun: "rgb(var(--wp-rarity-comun) / <alpha-value>)",
            raro: "rgb(var(--wp-rarity-raro) / <alpha-value>)",
            epico: "rgb(var(--wp-rarity-epico) / <alpha-value>)",
            legendario: "rgb(var(--wp-rarity-legendario) / <alpha-value>)",
          },
        },
        rk: {
          bg:       "rgb(var(--rk-bg) / <alpha-value>)",
          card:     "rgb(var(--rk-card) / <alpha-value>)",
          elevated: "rgb(var(--rk-elevated) / <alpha-value>)",
          // The nav/header scrim sits over scrolling content and is blurred, so
          // it is a full colour (pre-composited alpha), not a triplet.
          nav:      "var(--rk-nav)",
          hover:    "var(--rk-hover)",
          fg: {
            DEFAULT: "rgb(var(--rk-fg) / <alpha-value>)",
            muted:   "rgb(var(--rk-fg-muted) / <alpha-value>)",
            subtle:  "rgb(var(--rk-fg-subtle) / <alpha-value>)",
          },
          line: {
            DEFAULT: "rgb(var(--rk-line) / <alpha-value>)",
            strong:  "rgb(var(--rk-line-strong) / <alpha-value>)",
          },
          accent: {
            DEFAULT: "rgb(var(--rk-accent) / <alpha-value>)",
            // The ink that sits ON the accent. Pick B: one dark ink (15 20 25)
            // for every accent; morado is lightened just enough to clear 4.5.
            fg:      "rgb(var(--rk-accent-fg) / <alpha-value>)",
          },
          // The accent AS TEXT (links, active icons). A derived colour, per canvas,
          // re-declared wherever --rk-accent is set at runtime (see the base layer).
          "accent-ink": "var(--rk-accent-ink)",
          // Fixed action + status colours. Constant across all three canvases.
          heart:    "rgb(var(--rk-heart) / <alpha-value>)",
          ball:     "rgb(var(--rk-ball) / <alpha-value>)",
          choque:   "rgb(var(--rk-choque) / <alpha-value>)",
          shiny:    "rgb(var(--rk-shiny) / <alpha-value>)",
          fuego:    "rgb(var(--rk-fuego) / <alpha-value>)",
          rt:       "rgb(var(--rk-rt) / <alpha-value>)",
          live:     "rgb(var(--rk-live) / <alpha-value>)",
          verified: "rgb(var(--rk-verified) / <alpha-value>)",
          // Meaning aliases over the fixed hues. Fills and icons use these colours;
          // text on a canvas uses the matching `-ink` token, which is per canvas.
          ok:       "rgb(var(--rk-rt) / <alpha-value>)",
          warn:     "rgb(var(--rk-choque) / <alpha-value>)",
          bad:      "rgb(var(--rk-ball) / <alpha-value>)",
          info:     "rgb(var(--rk-shiny) / <alpha-value>)",
          "ok-ink":    "rgb(var(--rk-ok-ink) / <alpha-value>)",
          "warn-ink":  "rgb(var(--rk-warn-ink) / <alpha-value>)",
          "bad-ink":   "rgb(var(--rk-bad-ink) / <alpha-value>)",
          "info-ink":  "rgb(var(--rk-info-ink) / <alpha-value>)",
          "heart-ink": "rgb(var(--rk-heart-ink) / <alpha-value>)",
          "fuego-ink": "rgb(var(--rk-fuego-ink) / <alpha-value>)",
        },
        // ════════════════════════════════════════════════════════════════════
        // PASAPORTE (SmartRotom) — `ps-*`. The one app with TWO surfaces, and
        // the split is the whole design:
        //
        //   the DESK  — walnut, oxblood leather, gold foil, navy. Dark. It is
        //               the immigration counter the book lies on: topbar, page
        //               controls, inspection chrome, the replay modal.
        //   the PAPER — cream security stock, brown-black ink. Light. Everything
        //               INSIDE the book.
        //
        // Both live in one scope root, always, in both platform modes: a passport
        // is a physical object and its paper does not turn dark because the OS
        // did. So `ps-*` is FIXED-CANVAS, like Furret Today's newsprint — the app
        // never reads `useRotomMode()`.
        //
        // Never put desk ink on paper or paper ink on the desk: `text-ps-ink` on
        // the topbar is invisible, `text-ps-chrome-fg` on a page is invisible.
        ps: {
          // ── The desk ──────────────────────────────────────────────────────
          desk: {
            DEFAULT: "rgb(var(--ps-desk) / <alpha-value>)",
            hi: "rgb(var(--ps-desk-hi) / <alpha-value>)",
            lo: "rgb(var(--ps-desk-lo) / <alpha-value>)",
          },
          // Type on the desk.
          chrome: {
            fg: "rgb(var(--ps-chrome-fg) / <alpha-value>)",
            muted: "rgb(var(--ps-chrome-muted) / <alpha-value>)",
            subtle: "rgb(var(--ps-chrome-subtle) / <alpha-value>)",
          },
          // Navy buckram — the cover cloth, the emblem, the nav buttons, and the
          // carné's header band. The document's institutional colour.
          navy: {
            DEFAULT: "rgb(var(--ps-navy) / <alpha-value>)",
            deep: "rgb(var(--ps-navy-deep) / <alpha-value>)",
            hi: "rgb(var(--ps-navy-hi) / <alpha-value>)",
          },
          // Gold foil. `gild` is the leaf, `hi` its lit edge, `lo` its shadow —
          // all three are needed or the foil reads as flat yellow. Hairlines on
          // the desk are this colour at low alpha: `border-ps-gild/18`.
          gild: {
            DEFAULT: "rgb(var(--ps-gild) / <alpha-value>)",
            hi: "rgb(var(--ps-gild-hi) / <alpha-value>)",
            lo: "rgb(var(--ps-gild-lo) / <alpha-value>)",
            // Gild as text on paper (gild-lo is 3.4:1 there).
            ink: "rgb(var(--ps-gild-ink) / <alpha-value>)",
          },
          // The satin bookmark.
          ribbon: {
            DEFAULT: "rgb(var(--ps-ribbon) / <alpha-value>)",
            hi: "rgb(var(--ps-ribbon-hi) / <alpha-value>)",
          },

          // ── The paper ─────────────────────────────────────────────────────
          paper: {
            DEFAULT: "rgb(var(--ps-paper) / <alpha-value>)",
            "2": "rgb(var(--ps-paper-2) / <alpha-value>)",
            edge: "rgb(var(--ps-paper-edge) / <alpha-value>)",
          },
          // Ink is a warm brown-black, never #000 — pure black on cream reads as
          // a printing error. `ink` at low alpha IS the ruled line: the handoff's
          // `--rule` is nothing but `rgb(var(--ps-ink) / .22)`, so use
          // `border-ps-ink/22` rather than inventing a rule token.
          ink: {
            DEFAULT: "rgb(var(--ps-ink) / <alpha-value>)",
            soft: "rgb(var(--ps-ink-soft) / <alpha-value>)",
            faint: "rgb(var(--ps-ink-faint) / <alpha-value>)",
          },

          // ── The security inks ─────────────────────────────────────────────
          // The chapter accents. Desaturated on purpose: these are intaglio inks
          // sharing one low chroma, which is what makes twelve differently
          // coloured chapters still look like one document. A chapter picks a
          // pair and passes it down as `--ps-chapter` / `--ps-chapter-deep`
          // (see `chapter` below) — it does NOT reach for these directly, so the
          // primitives stay chapter-agnostic.
          oxblood: {
            DEFAULT: "rgb(var(--ps-oxblood) / <alpha-value>)",
            deep: "rgb(var(--ps-oxblood-deep) / <alpha-value>)",
          },
          teal: {
            DEFAULT: "rgb(var(--ps-teal) / <alpha-value>)",
            deep: "rgb(var(--ps-teal-deep) / <alpha-value>)",
            ink: "rgb(var(--ps-teal-ink) / <alpha-value>)",
          },
          plum: {
            DEFAULT: "rgb(var(--ps-plum) / <alpha-value>)",
            deep: "rgb(var(--ps-plum-deep) / <alpha-value>)",
          },
          olive: {
            DEFAULT: "rgb(var(--ps-olive) / <alpha-value>)",
            deep: "rgb(var(--ps-olive-deep) / <alpha-value>)",
          },
          info: {
            DEFAULT: "rgb(var(--ps-info) / <alpha-value>)",
            deep: "rgb(var(--ps-info-deep) / <alpha-value>)",
          },
          // Competiciones and Crónica inks (the 2026-12 book).
          rust: {
            DEFAULT: "rgb(var(--ps-rust) / <alpha-value>)",
            deep: "rgb(var(--ps-rust-deep) / <alpha-value>)",
          },
          umber: {
            DEFAULT: "rgb(var(--ps-umber) / <alpha-value>)",
            deep: "rgb(var(--ps-umber-deep) / <alpha-value>)",
          },
          ok: "rgb(var(--ps-ok) / <alpha-value>)",
          warn: "rgb(var(--ps-warn) / <alpha-value>)",
          bad: "rgb(var(--ps-bad) / <alpha-value>)",

          // The RUNTIME chapter accent. Every page sets these two on its own root
          // (`style={chapterVars(accent)}`), so `text-ps-chapter-deep` means
          // "this chapter's ink" wherever it is used and no primitive ever needs
          // to know which chapter it is inside. This is the one pair whose value
          // is data-driven — §4's sanctioned inline-style case, not a dynamic
          // class name.
          chapter: {
            DEFAULT: "rgb(var(--ps-chapter) / <alpha-value>)",
            deep: "rgb(var(--ps-chapter-deep) / <alpha-value>)",
          },

          // Medal + ladder tiers. Fixed, and shared by the Logros coins and the
          // Temporada ladder — one metal ramp, used twice, so a gold logro and a
          // gold rung are the same gold.
          tier: {
            bronce: "rgb(var(--ps-tier-bronce) / <alpha-value>)",
            plata: "rgb(var(--ps-tier-plata) / <alpha-value>)",
            oro: "rgb(var(--ps-tier-oro) / <alpha-value>)",
            "oro-ink": "rgb(var(--ps-tier-oro-ink) / <alpha-value>)",
            platino: "rgb(var(--ps-tier-platino) / <alpha-value>)",
            diamante: "rgb(var(--ps-tier-diamante) / <alpha-value>)",
            maestro: "rgb(var(--ps-tier-maestro) / <alpha-value>)",
          },
        },

        // ═══════════════════════════════════════════════════════════════
        // MEWTUBE (SmartRotom) — redesign tokens (plan D-02, D-28, D-30).
        // Literal values, no CSS vars. `wordmark-tone` is the colour of the second
        // half of the wordmark; it cannot be `wordmark` because `text-mtb-wordmark`
        // is already the font-size step.
        // ═══════════════════════════════════════════════════════════════
        mtb: {
          bg: "#0f080d",
          surface: "#1a0f16",
          raised: "#2a1a24",
          avatar: "#4a2f3e",
          ink: "#faf5f8",
          "ink-2": "#cdbfc8",
          "ink-3": "#a3969e",
          "ink-soft": "#e6dbe1",
          line: "rgba(255,220,240,.1)",
          "line-2": "rgba(255,220,240,.18)",
          "line-3": "rgba(255,220,240,.3)",
          accent: "#ec4899",
          "accent-ink": "#1a0610",
          "accent-text": "#f9a8d4",
          "wordmark-tone": "#f472b6",
          bad: "#fca5a5",
          "bad-line": "rgba(239,68,68,.6)",
          // Button states (D-28): computed from the kit's brightness filters.
          "accent-hover": "#f9a8d4",
          "accent-pressed": "#d4418a",
          "outline-hover": "#1a0f16",
          "outline-hover-line": "#f9a8d4",
          "outline-pressed-line": "rgba(224,194,211,.3)",
          "soft-hover-ink": "#f9a8d4",
          "soft-pressed": "#251720",
          "ink-pressed": "#dcd8da",
          live: "#dc2626",
          "live-ink": "#ffffff",
        },

        // ═══════════════════════════════════════════════════════════════
        // MEWTWITCH (SmartRotom) — redesign tokens (plan D-02, D-28, D-30).
        // ═══════════════════════════════════════════════════════════════
        mtw: {
          bg: "#03050f",
          surface: "#0c1220",
          raised: "#161f33",
          select: "#1e293b",
          avatar: "#334155",
          pending: "#475569",
          ink: "#f8fafc",
          "ink-2": "#cbd5e1",
          "ink-3": "#94a3b8",
          chat: "#e2e8f0",
          line: "rgba(255,255,255,.08)",
          "line-row": "rgba(255,255,255,.06)",
          "line-2": "rgba(255,255,255,.14)",
          btn: "#7c3aed",
          pick: "#a855f7",
          "pick-text": "#c084fc",
          "pick-soft": "#d8b4fe",
          live: "#ff5a5a",
          "live-fill": "#dc2626",
          "live-text": "#fca5a5",
          ok: "#10b981",
          "ok-text": "#6ee7b7",
          warn: "#f59e0b",
          "warn-text": "#fcd34d",
          "warn-bg": "#2b230f",
          mod: "#84cc16",
          "mod-ink": "#0b1203",
          notice: "#bef264",
          // Button states (D-28).
          "btn-pressed": "#6931c9",
          "outline-hover": "#0c1220",
          "outline-hover-line": "#d8b4fe",
          "outline-pressed-line": "rgba(217,217,217,.14)",
          "ink-pressed": "#d3d5d6",
          "ghost-hover": "#1e293b",
          "ghost-pressed-ink": "#adb5bf",
        },
      },
      keyframes: {
        // Notas (Rotulador) — values from design/styles.css
        "nt-spin": { to: { transform: "rotate(360deg)" } },
        "nt-sk": { to: { backgroundPosition: "-200% 0" } },
        "nt-pop": { from: { opacity: "0", transform: "translateY(6px) scale(.985)" } },
        "nt-in": { from: { transform: "translateX(24px)", opacity: "0" } },
        // Existing animations
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "float-wingull": {
          "0%, 100%": { transform: "translateY(0) rotate(-12deg)" },
          "50%": { transform: "translateY(-30px) rotate(5deg)" },
        },
        "bounce-spin": {
          "0%, 100%": { transform: "translateY(0) rotate(0deg)" },
          "50%": { transform: "translateY(-20px) rotate(180deg)" },
        },
        // New enhanced animations
        appear: {
          "0%": { opacity: "0", transform: "scale(0.9)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "slide-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-down": {
          "0%": { opacity: "0", transform: "translateY(-10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulse: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 5px var(--primary-soft, rgba(249,115,22,0.3))" },
          "50%": { boxShadow: "0 0 20px var(--primary-soft, rgba(249,115,22,0.6))" },
        },
        "k-shimmer": {
          from: { backgroundPosition: "200% 0" },
          to: { backgroundPosition: "-200% 0" },
        },
        "k-toast-in": {
          from: { opacity: "0", transform: "translateX(20px)" },
        },
        "k-fade": {
          from: { opacity: "0" },
        },
        "k-modal-in": {
          from: { opacity: "0", transform: "translateY(14px) scale(0.98)" },
        },
        "dd-in": {
          from: { opacity: "0", transform: "translateY(-6px)" },
        },
        "pulse-dot": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.3" },
        },
        // ── ChatApp (SmartRotom) ──────────────────────────────────────────
        "ca-bounce": {
          "0%, 60%, 100%": { transform: "translateY(0)", opacity: ".5" },
          "30%": { transform: "translateY(-4px)", opacity: "1" },
        },
        "ca-shimmer": {
          "0%": { backgroundPosition: "100% 0" },
          "100%": { backgroundPosition: "-100% 0" },
        },
        "ca-pop": { from: { opacity: "0", transform: "translateY(8px) scale(.98)" } },
        "ca-fade": { from: { opacity: "0" } },
        "ca-modal-in": { from: { opacity: "0", transform: "translateY(14px) scale(.98)" } },
        "ca-slide-in": { from: { opacity: "0", transform: "translateX(20px)" } },
        // ── Pokédex (SmartRotom) ──────────────────────────────────────────
        "pk-drop-in": { from: { opacity: "0", transform: "translateY(-6px)" } },
        "pk-fade-up": { from: { opacity: "0", transform: "translateY(6px)" } },
        // ── Arcade (SmartRotom) ───────────────────────────────────────────
        // Marquee wordmark: a neon gradient swept across clipped text.
        "ar-marquee": {
          "0%": { backgroundPosition: "0% 50%" },
          "100%": { backgroundPosition: "200% 50%" },
        },
        // Attract-mode blink. `steps(1)` at the call site on purpose — a CRT
        // cursor snaps, it does not fade.
        "ar-blink": {
          "0%, 55%": { opacity: "1" },
          "60%, 100%": { opacity: ".15" },
        },
        // Breathing cyan halo on the primary/active control.
        "ar-pulse": {
          "0%, 100%": {
            boxShadow: "0 0 0 0 rgb(var(--ar-cyan) / .35), inset 0 0 24px rgb(var(--ar-cyan) / .18)",
          },
          "50%": {
            boxShadow: "0 0 0 6px rgb(var(--ar-cyan) / 0), inset 0 0 38px rgb(var(--ar-cyan) / .28)",
          },
        },
        "ar-float": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-4px)" },
        },
        // Expanding ring marking "today" / the winning tile.
        "ar-ring": {
          "0%": { transform: "scale(.9)", opacity: ".5" },
          "100%": { transform: "scale(1.6)", opacity: "0" },
        },
        // The reward "moment": card pop, shockwave, particle burst.
        "ar-pop": {
          "0%": { transform: "scale(.6)", opacity: "0" },
          "60%": { transform: "scale(1.06)", opacity: "1" },
          "100%": { transform: "scale(1)" },
        },
        "ar-celeb-ring": {
          "0%": { transform: "scale(.5)", opacity: ".7" },
          "100%": { transform: "scale(2.2)", opacity: "0" },
        },
        // `--ar-dx`/`--ar-dy` are set per particle inline — a data-driven value,
        // the sanctioned inline-style case.
        "ar-particle": {
          "0%": { transform: "translate(0, 0) scale(1)", opacity: "1" },
          "100%": { transform: "translate(var(--ar-dx, 0), var(--ar-dy, 0)) scale(0)", opacity: "0" },
        },
        "ar-skeleton": {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        // Marquee bulbs: the row shifts half a bulb, two steps, so they chase.
        "ar-chase": {
          "50%": { backgroundPosition: "11px 50%" },
        },
        // ── Taxi (SmartRotom) ─────────────────────────────────────────────
        // Route beam: the dashed stroke crawls from player to destination.
        // 13 = the dash period (2 + 11) — any other value makes it stutter.
        "tx-beam": { to: { strokeDashoffset: "-13" } },
        // Player marker: sonar ping expanding out of the core.
        "tx-ping": {
          "0%": { transform: "scale(.5)", opacity: ".5" },
          "100%": { transform: "scale(1.7)", opacity: "0" },
        },
        "tx-card-in": {
          from: { opacity: "0", transform: "translateY(14px) scale(.98)" },
          to: { opacity: "1", transform: "none" },
        },
        // ── PC (SmartRotom) ─────────────────────────────────────────────────
        "pc-fade": { from: { opacity: "0" }, to: { opacity: "1" } },
        "pc-pop": {
          from: { opacity: "0", transform: "scale(.92)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "pc-slide-up": {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "none" },
        },
        "pc-slide-in-right": {
          from: { opacity: "0", transform: "translateX(40px)" },
          to: { opacity: "1", transform: "none" },
        },
        "pc-float": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-5px)" },
        },
        "pc-shimmer": {
          from: { backgroundPosition: "-200% 0" },
          to: { backgroundPosition: "200% 0" },
        },
        // Referenced by name from the `.pc-boot-scan::after` component class.
        pcBootSweep: { from: { transform: "translateY(0)" }, to: { transform: "translateY(420%)" } },
        pcSlotFlash: {
          "0%": { boxShadow: "0 0 0 4px rgb(56 211 159 / .7)" },
          "100%": { boxShadow: "0 0 0 0 rgb(56 211 159 / 0)" },
        },
        "pc-boot-cell": {
          "0%": { opacity: "0", transform: "scale(.5)" },
          "70%": { transform: "scale(1.08)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "pc-boot-spin": { to: { transform: "rotate(360deg)" } },
        "pc-boot-blink": { "50%": { opacity: ".2" } },
        "tx-sheet-up": {
          from: { opacity: "0", transform: "translateY(60px)" },
          to: { opacity: "1", transform: "none" },
        },
        "tx-toast-in": {
          from: { opacity: "0", transform: "translate(-50%, -24px)" },
          to: { opacity: "1", transform: "translate(-50%, 0)" },
        },
        "tx-fade": { from: { opacity: "0" }, to: { opacity: "1" } },
        // Teleport progress bar — fills once, then holds.
        "tx-load": { from: { width: "6%" }, to: { width: "100%" } },
        // ── Misiones (SmartRotom) ─────────────────────────────────────────
        // Misiones v2 (SL1). The hanging tag sways, the lantern flickers, papers
        // fall onto the board once, the seal is struck once, the compass trembles
        // and the arrival halo pulses five times — nothing else loops.
        "ms-mece": {
          "0%, 100%": { transform: "rotate(.9deg)" },
          "50%": { transform: "rotate(-.5deg)" },
        },
        "ms-luz": {
          "0%, 100%": { opacity: ".5" },
          "38%": { opacity: "1" },
          "46%": { opacity: ".62" },
          "54%": { opacity: ".95" },
          "72%": { opacity: ".7" },
        },
        "ms-cae": {
          from: { opacity: "0", transform: "translateY(-16px) rotate(-3deg) scale(1.04)" },
        },
        "ms-sello-cae": {
          "0%": { transform: "rotate(var(--r, -9deg)) scale(2.4)", opacity: "0" },
          "55%": { transform: "rotate(var(--r, -9deg)) scale(.92)", opacity: ".95" },
          "100%": { transform: "rotate(var(--r, -9deg)) scale(1)", opacity: ".86" },
        },
        "ms-tiembla": {
          "0%, 100%": { transform: "rotate(-1.6deg)" },
          "32%": { transform: "rotate(1.8deg)" },
          "58%": { transform: "rotate(-.6deg)" },
          "80%": { transform: "rotate(1deg)" },
        },
        "ms-pulso": {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: ".35", transform: "scale(1.04)" },
        },
        // ── Furret Today (SmartRotom) ───────────────────────────────────────
        "ft-pulse": { "0%, 100%": { opacity: "1" }, "50%": { opacity: ".4" } },
        "ft-bob": {
          "0%, 100%": { transform: "translateY(0) rotate(-2deg)" },
          "50%": { transform: "translateY(-4px) rotate(-1deg)" },
        },
        "ft-marquee": {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
        "ft-burst": {
          "0%": { transform: "scale(.8)", opacity: "0" },
          "60%": { transform: "scale(1.05)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "ft-shimmer": {
          from: { backgroundPosition: "200% 0" },
          to: { backgroundPosition: "-200% 0" },
        },
        // ── Gobierno de Teras (SmartRotom) ────────────────────────────────
        // The seal's circular legend turns once every 90s — slow enough to read
        // as engraving that happens to move, not as a spinner.
        "gt-seal": { to: { transform: "rotate(360deg)" } },
        // Transform-only, so a throttled or backgrounded tab can never leave
        // the content stuck invisible at opacity 0.
        "gt-pop": { from: { transform: "translateY(8px)" }, to: { transform: "translateY(0)" } },
        "gt-pop-scale": { from: { transform: "scale(.97)" }, to: { transform: "scale(1)" } },
        "gt-blink": { "0%, 55%": { opacity: "1" }, "56%, 100%": { opacity: ".25" } },
        "gt-pulse": { "0%, 100%": { opacity: "1" }, "50%": { opacity: ".5" } },
        "gt-stamp": {
          "0%":   { opacity: "0", transform: "scale(1.5) rotate(-14deg)" },
          "60%":  { opacity: "1", transform: "scale(.94) rotate(-9deg)" },
          "100%": { transform: "scale(1) rotate(-9deg)" },
        },
        "gt-toast": {
          from: { opacity: "0", transform: "translateY(10px) scale(.98)" },
          to:   { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        // ── Wigglypop (SmartRotom) ──────────────────────────────────────────
        // The system's motion signature is OVERSHOOT. `wp-pop` deliberately
        // scales past 1 before settling — that 8% overshoot on the bouncy ease
        // is what makes a card feel inflated rather than merely animated, and it
        // is the one thing to preserve if any of these are ever retuned.
        "wp-pop": {
          "0%":   { opacity: "0", transform: "scale(.6)" },
          "60%":  { transform: "scale(1.08)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "wp-fade": { from: { opacity: "0" }, to: { opacity: "1" } },
        "wp-slide-up": {
          from: { opacity: "0", transform: "translateY(14px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        // The detail hero bobs. Slow and small — it reads as a balloon holding
        // station, not as a thing demanding attention.
        "wp-floaty": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%":      { transform: "translateY(-7px)" },
        },
        // ── Rooker (SmartRotom) ─────────────────────────────────────────────
        "rk-pop": {
          "0%":   { transform: "scale(.4)", opacity: "0" },
          "60%":  { transform: "scale(1.15)" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        // The reaction that flies off the button when you tap it.
        "rk-fly": {
          "0%":   { transform: "translateY(0) rotate(0)" },
          "100%": { transform: "translateY(-46px) rotate(8deg)", opacity: "0" },
        },
        "rk-fadeup": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        // The sheen that crawls across a shiny capture. Drives background-position,
        // so the gradient it animates must be sized 200% wide.
        "rk-shimmer": { to: { backgroundPosition: "200% 0" } },
        // The halo on anything live. Hard-coded to the live red because that is
        // what "live" means here — it does not follow the accent.
        "rk-live": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgb(var(--rk-live) / .5)" },
          "50%":      { boxShadow: "0 0 0 5px rgb(var(--rk-live) / 0)" },
        },
        // ── Pasaporte (SmartRotom) ────────────────────────────────────────
        // A rubber stamp being brought down on the page: it arrives oversized and
        // rotated, overshoots, and settles a few degrees off-square. The final
        // -4deg is the point — a stamp that lands perfectly straight looks
        // printed, not struck.
        "ps-stamp": {
          "0%":   { transform: "scale(2.6) rotate(-18deg)", opacity: "0" },
          "60%":  { opacity: "1" },
          "72%":  { transform: "scale(.9) rotate(2deg)" },
          "100%": { transform: "scale(1) rotate(-4deg)", opacity: "1" },
        },
        // The narrower beam that runs inside the carné's QR box.
        "ps-qrscan": { "0%, 100%": { top: "5px" }, "50%": { top: "64px" } },
        "ps-spin": { to: { transform: "rotate(360deg)" } },
        "ps-shimmer": {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
        "ps-fade": { from: { opacity: "0" } },
        "ps-sheet-in": {
          from: { opacity: "0", transform: "translateY(14px) scale(.98)" },
        },
        "ps-toast-in": {
          from: { opacity: "0", transform: "translate(-50%, 20px)" },
          to: { opacity: "1", transform: "translate(-50%, 0)" },
        },
        // The page turn: a leaf swinging about the spine. 620 ms, see `ps-turn-*` below.
        "ps-turn-next": {
          from: { transform: "rotateY(0)" },
          to: { transform: "rotateY(-180deg)", opacity: ".2" },
        },
        "ps-turn-prev": {
          from: { transform: "rotateY(0)" },
          to: { transform: "rotateY(180deg)", opacity: ".2" },
        },
      },
      animation: {
        "nt-spin": "nt-spin .7s linear infinite",
        "nt-sk": "nt-sk 1.2s linear infinite",
        "nt-pop": "nt-pop .16s ease-out",
        "nt-in": "nt-in .18s ease-out",
        // v3 named animation (animate-fade). See @boffmedia/tailwind-config.
        ...scales.animation,
        // Existing animations
        "float-wingull": "float-wingull 8s ease-in-out infinite",
        "bounce-spin": "bounce-spin 6s ease-in-out infinite",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        // Enhanced animations
        appear: "appear 0.3s ease-out",
        "fade-in": "fade-in 0.2s ease-out",
        "slide-up": "slide-up 0.3s ease-out",
        "slide-down": "slide-down 0.3s ease-out",
        pulse: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        "k-shimmer": "k-shimmer 1.5s linear infinite",
        "k-toast-in": "k-toast-in 0.28s var(--ease)",
        "k-fade": "k-fade 0.2s var(--ease)",
        "k-modal-in": "k-modal-in 0.26s var(--ease)",
        "dd-in": "dd-in 0.16s var(--ease)",
        "pulse-dot": "pulse-dot 1.6s var(--ease) infinite",
        // ── ChatApp (SmartRotom) ──────────────────────────────────────────
        "ca-bounce": "ca-bounce 1s infinite",
        "ca-shimmer": "ca-shimmer 1.4s infinite",
        "ca-pop": "ca-pop 0.14s cubic-bezier(.2,.8,.3,1)",
        "ca-fade": "ca-fade 0.18s ease",
        "ca-modal-in": "ca-modal-in 0.2s cubic-bezier(.2,.8,.3,1)",
        "ca-slide-in": "ca-slide-in 0.24s ease",
        // ── Pokédex (SmartRotom) ──────────────────────────────────────────
        "pk-drop-in": "pk-drop-in 0.18s cubic-bezier(.16,1,.3,1)",
        "pk-fade-up": "pk-fade-up 0.25s cubic-bezier(.16,1,.3,1)",
        // ── Arcade (SmartRotom) ───────────────────────────────────────────
        "ar-marquee": "ar-marquee 6s linear infinite",
        "ar-blink": "ar-blink 1.05s steps(1) infinite",
        "ar-pulse": "ar-pulse 2.4s ease-in-out infinite",
        "ar-float": "ar-float 4s ease-in-out infinite",
        "ar-ring": "ar-ring 1.6s ease-out infinite",
        "ar-pop": "ar-pop .5s cubic-bezier(.2,.9,.2,1)",
        "ar-celeb-ring": "ar-celeb-ring 1.3s ease-out infinite",
        "ar-particle": "ar-particle 1s ease-out forwards",
        "ar-skeleton": "ar-skeleton 1.4s ease-in-out infinite",
        "ar-chase": "ar-chase 1s steps(2) infinite",
        // ── Taxi (SmartRotom) ─────────────────────────────────────────────
        "tx-beam": "tx-beam 0.7s linear infinite",
        "tx-ping": "tx-ping 1.9s cubic-bezier(.22,1,.36,1) infinite",
        "tx-card-in": "tx-card-in 0.32s cubic-bezier(.22,1,.36,1)",
        // ── PC (SmartRotom) ─────────────────────────────────────────────────
        "pc-fade": "pc-fade .3s cubic-bezier(.22,.61,.36,1) both",
        "pc-pop": "pc-pop .22s cubic-bezier(.22,.61,.36,1) both",
        "pc-slide-up": "pc-slide-up .28s cubic-bezier(.22,.61,.36,1) both",
        "pc-slide-in-right": "pc-slide-in-right .28s cubic-bezier(.22,.61,.36,1) both",
        "pc-float": "pc-float 5s ease-in-out infinite",
        "pc-shimmer": "pc-shimmer 1.4s linear infinite",
        "pc-boot-cell": "pc-boot-cell .3s cubic-bezier(.22,.61,.36,1) both",
        "pc-boot-spin": "pc-boot-spin 1.5s linear infinite",
        "pc-boot-blink": "pc-boot-blink 1s steps(2) infinite",
        "tx-sheet-up": "tx-sheet-up 0.34s cubic-bezier(.22,1,.36,1)",
        "tx-toast-in": "tx-toast-in 0.4s cubic-bezier(.22,1,.36,1)",
        "tx-fade": "tx-fade 0.22s ease",
        "tx-load": "tx-load 1.7s cubic-bezier(.22,1,.36,1) forwards",
        // ── Misiones (SmartRotom) ─────────────────────────────────────────
        "ms-mece": "ms-mece 7s ease-in-out infinite",
        "ms-luz": "ms-luz 6.5s ease-in-out infinite",
        "ms-cae": "ms-cae .5s cubic-bezier(.3,1.3,.5,1) backwards",
        "ms-sello-cae": "ms-sello-cae .5s cubic-bezier(.3,1.4,.5,1) both",
        "ms-tiembla": "ms-tiembla 4.2s ease-in-out infinite",
        "ms-pulso": "ms-pulso 1.3s ease-in-out 5 both",
        // ── Furret Today (SmartRotom) ─────────────────────────────────────
        "ft-pulse": "ft-pulse 1.4s ease-in-out infinite",
        "ft-bob": "ft-bob 4.5s ease-in-out infinite",
        "ft-marquee": "ft-marquee 40s linear infinite",
        "ft-burst": "ft-burst .36s cubic-bezier(.2,.8,.2,1) both",
        "ft-shimmer": "ft-shimmer 1.4s linear infinite",
        // ── Gobierno de Teras (SmartRotom) ────────────────────────────────
        "gt-seal": "gt-seal 90s linear infinite",
        "gt-pop": "gt-pop .28s ease-out both",
        "gt-pop-scale": "gt-pop-scale .22s ease-out both",
        "gt-blink": "gt-blink 1.3s step-end infinite",
        "gt-pulse": "gt-pulse 1.8s ease-in-out infinite",
        "gt-stamp": "gt-stamp .4s cubic-bezier(.2,.8,.3,1) both",
        "gt-toast": "gt-toast .22s ease-out both",
        // ── Wigglypop (SmartRotom) ──────────────────────────────────────────
        // `wp-pop` rides the bouncy ease (it is the one that overshoots); the
        // other two ride the soft ease, because content sliding in should not
        // wobble. Pair each with `motion-reduce:animate-none` at the usage site.
        "wp-pop": "wp-pop .3s cubic-bezier(.34,1.4,.5,1) both",
        "wp-fade": "wp-fade .3s cubic-bezier(.22,.61,.36,1) both",
        "wp-slide-up": "wp-slide-up .3s cubic-bezier(.22,.61,.36,1) both",
        "wp-floaty": "wp-floaty 5s cubic-bezier(.22,.61,.36,1) infinite",
        // ── Rooker (SmartRotom) ─────────────────────────────────────────────
        "rk-pop": "rk-pop .18s ease-out both",
        "rk-fly": "rk-fly .65s ease-out forwards",
        "rk-fadeup": "rk-fadeup .28s ease-out both",
        "rk-shimmer": "rk-shimmer 3.4s linear infinite",
        "rk-live": "rk-live 2s ease-in-out infinite",
        // ── Pasaporte (SmartRotom) ──────────────────────────────────────────
        "ps-stamp": "ps-stamp .62s cubic-bezier(.3,1.4,.4,1) both",
        "ps-qrscan": "ps-qrscan 1.9s ease-in-out infinite",
        "ps-spin": "ps-spin 6s linear infinite",
        "ps-spin-slow": "ps-spin 16s linear infinite",
        "ps-shimmer": "ps-shimmer 1.4s linear infinite",
        "ps-fade": "ps-fade .3s ease-out both",
        "ps-sheet-in": "ps-sheet-in .32s cubic-bezier(.22,.9,.31,1) both",
        "ps-toast-in": "ps-toast-in .32s cubic-bezier(.22,.9,.31,1) both",
        "ps-turn-next": "ps-turn-next 620ms ease-in-out forwards",
        "ps-turn-prev": "ps-turn-prev 620ms ease-in-out forwards",
      },
      // v3 motion (duration-fast / duration-med / duration-slow).
      transitionDuration: {
        ...scales.transitionDuration,
      },
      transitionTimingFunction: {
        // v3 easings (ease-std / ease-emph).
        ...scales.transitionTimingFunction,
        "pk-out": "cubic-bezier(.16, 1, .3, 1)",
        "pk-spring": "cubic-bezier(.34, 1.56, .64, 1)",
        // The Taxi handoff's single easing curve (`--ease`).
        tx: "cubic-bezier(.22, 1, .36, 1)",
        // Furret Today — the "snap" the pop cards lift on.
        ft: "cubic-bezier(.2, .7, .2, 1)",
        // Wigglypop's two curves. `ease-wp` OVERSHOOTS (the 1.4 control point is
        // past 1) — it is the bouncy one, and it belongs on anything that scales
        // or lifts: buttons, cards, slots, the toggle knob. `ease-wp-soft` does
        // not overshoot and belongs on anything that fades or slides, where a
        // bounce would look like a bug. Do not swap them.
        wp: "cubic-bezier(.34, 1.4, .5, 1)",
        "wp-soft": "cubic-bezier(.22, .61, .36, 1)",
      },
      spacing: {
        // v3 control scale (h-control-md …). See @boffmedia/tailwind-config.
        ...scales.spacing,
        18: "4.5rem",
        88: "22rem",
        128: "32rem",
        // MewTube / MewTwitch page side padding (px-mtb-gutter, px-mtw-gutter).
        "mtb-gutter": "clamp(16px,3.4vw,48px)",
        "mtw-gutter": "clamp(16px,2.2vw,32px)",
      },
      // Alpha steps the default scale does not have. Tailwind's built-in `opacity`
      // scale steps in 5s, so a modifier like `/24` matches no utility and emits
      // NOTHING — the border simply does not exist, with no error and no warning.
      // This is §4's silent-failure mode reached through the alpha modifier instead
      // of through an interpolated class name, and it had already bitten four apps:
      //
      //   /12  gobierno (dept tints, `bg-gt-ok/12`), rooker (`bg-rk-accent/12`)
      //   /14  mewtube  (the retired media kit's accent tint)
      //   /18  pasaporte — the desk hairline (`border-ps-gild/18`)
      //   /22  pasaporte — the rule on the paper (`border-ps-ink/22`)
      //   /24  wigglypop — its default hairline, `border-wp-line/24`, 60 call sites
      //   /46  wigglypop — its strong hairline
      //
      // These are measured values, not roundable to the nearest 5 without changing
      // the design, so the scale grows to fit them. Anything added here must be a
      // value some app actually uses — this is not a dumping ground.
      opacity: {
        // v3 named disabled value (opacity-disabled).
        ...scales.opacity,
        12: "0.12",
        14: "0.14",
        18: "0.18",
        22: "0.22",
        24: "0.24",
        46: "0.46",
        // MewTube / MewTwitch disabled controls (D-28).
        "mtb-disabled": "0.45",
        "mtw-disabled": "0.45",
      },
      borderWidth: {
        // ── Furret Today (SmartRotom) — the comic ink outline ───────────────
        // The half-pixel is deliberate: 2.5px is the handoff's stroke and it
        // renders crisper than 2px against the halftone dots at 1x.
        ft: "2.5px",
        "ft-thick": "4px",
        "ft-hair": "1.5px",
        // ── Wigglypop (SmartRotom) — the soft 1.5px rule ────────────────────
        // Every card, button, input and slot in Wigglypop is bordered at 1.5px,
        // not 1px. It is the single most load-bearing number in the system: at
        // 1px the white cards dissolve into the pink page, and at 2px they turn
        // into stickers. The hairline (`border-wp-line/24`) stays 1px.
        wp: "1.5px",
        // MewTwitch tally: the 3px top bar of the player, panels and banner.
        "mtw-tally": "3px",
      },
      borderRadius: {
        "4xl": "2rem",
        "neon": "14px",
        "neon-lg": "22px",
        "neon-pill": "9999px",
        // ── Rooker (SmartRotom) radii ───────────────────────────────────────
        // A two-value system on purpose: every container is a 16px card and
        // every control is a full pill. `rk-sm` exists only for the tiny
        // square-ish things (the clear-search chip, an inline swatch).
        "rk-sm": "4px",
        "rk-md": "12px",
        rk: "16px",
        "rk-pill": "9999px",
        // ── Furret Today (SmartRotom) radii ─────────────────────────────────
        "ft-sm": "6px",
        "ft-md": "10px",
        ft: "14px",
        "ft-lg": "24px",
        "ft-pill": "999px",
        // ── Wigglypop (SmartRotom) radii ────────────────────────────────────
        // Generous and rounded — this is a balloon system. `wp` (18px) is the
        // card/panel, `wp-sm` (13px) every control and input, `wp-lg` (26px) the
        // modal. Anything interactive that is not a rectangle is a full pill.
        "wp-sm": "13px",
        wp: "18px",
        "wp-lg": "26px",
        "wp-pill": "999px",
        // ── Starbank (SmartRotom) radii ─────────────────────────────────────
        "sb-xs": "6px",
        "sb-sm": "10px",
        "sb-md": "14px",
        "sb-lg": "18px",
        "sb-xl": "24px",
        "sb-pill": "999px",
        // ── ChatApp (SmartRotom) radii ──────────────────────────────────────
        "ca-sm": "6px",
        "ca-md": "8px",
        "ca-lg": "12px",
        "ca-xl": "16px",
        "ca-2xl": "22px",
        // ── PC (SmartRotom) radii ───────────────────────────────────────────
        "pc-sm": "10px",
        pc: "14px",
        "pc-lg": "20px",
        "pc-pill": "999px",
        // ── Pokédex (SmartRotom) radii ──────────────────────────────────────
        "pk-sm": "6px",
        "pk-md": "10px",
        "pk-lg": "14px",
        "pk-xl": "20px",
        "pk-2xl": "28px",
        "pk-pill": "999px",
        // ── Notes (SmartRotom) radii — handoff scale ───────────────────────
        "nt-sm": "6px",
        "nt-md": "9px",
        "nt-lg": "12px",
        "nt-xl": "16px",
        "nt-2xl": "22px",
        // ── Taxi (SmartRotom) radii — handoff scale ────────────────────────
        "tx-xs": "8px",
        "tx-sm": "11px",
        "tx-md": "14px",
        "tx-lg": "18px",
        "tx-xl": "24px",
        "tx-pill": "999px",
        // ── Gobierno de Teras (SmartRotom) radii ───────────────────────────
        // Deliberately tight: this is a printed document, not an app surface.
        "gt-sm": "5px",
        gt: "8px",
        "gt-pill": "999px",
        // ── MewTube redesign radii (D-02) ───────────────────────────────────
        "mtb-xs": "6px",
        "mtb-sm": "8px",
        "mtb-md": "10px",
        "mtb-lg": "12px",
        "mtb-xl": "14px",
        "mtb-2xl": "18px",
        // MewTwitch has one radius: controls only; tags, tiles and tables stay square.
        mtw: "4px",
      },
      // ── MewTube / MewTwitch redesign sizing (D-02, D-32) ──────────────────
      width: {
        "mtb-dock": "min(360px, calc(100% - 48px))",
        // D-54: at the 854x432 game window the dock narrows to 40vw so it covers less of the page.
        "mtb-dock-short": "min(360px, 40vw / var(--mtb-zoom, 1))",
        "mtb-short": "min(394px, calc((100vh / var(--mtb-zoom, 1) - 220px) * 9 / 16))",
        // Cortos in the 854x432 window: nav 48 + bar 48 + 40 padding + 8 spare = 144 px of chrome, not 220.
        "mtb-short-tight": "min(394px, calc((100vh / var(--mtb-zoom, 1) - 144px) * 9 / 16))",
        "mtw-rail": "248px",
        "mtw-rail-sm": "80px",
        "mtw-chat": "340px",
        "mtw-chat-sm": "280px",
        "mtw-dock": "min(360px, calc(100% - 48px))",
        // 854x432 game window: 30vw (256px) keeps the dock under half the page height.
        "mtw-dock-short": "min(280px, 30vw / var(--mtw-zoom, 1))",
        "mtw-clip": "min(calc(100% - 80px), calc((100vh / var(--mtw-zoom, 1) - 220px) * 16 / 9))",
      },
      height: {
        "mtb-bar": "64px",
        "mtb-bar-short": "48px",
        "mtb-field": "40px",
        "mtb-field-short": "34px",
        "mtw-row": "60px",
        "mtw-bar": "56px",
        "mtw-bar-short": "48px",
        "mtw-field": "40px",
        "mtw-field-short": "34px",
        "mtw-chat": "calc(100vh / var(--mtw-zoom, 1) - 104px)",
        "mtw-chat-short": "calc(100vh / var(--mtw-zoom, 1) - 96px)",
      },
      maxHeight: {
        "mtb-player": "calc(100vh / var(--mtb-zoom, 1) - 220px)",
        "mtb-player-short": "calc(100vh / var(--mtb-zoom, 1) - 216px)",
        "mtb-short-tight": "calc(100vh / var(--mtb-zoom, 1) - 144px)",
        "mtw-player": "calc(100vh / var(--mtw-zoom, 1) - 220px)",
      },
      maxWidth: {
        // 1440 up to a 2057 px wide page (in game and at every zoom step on a 16:9 screen),
        // then 70% of the page, so an ultrawide does not leave two black bands (2026-12-08).
        "mtb-page": "max(1440px, 70%)",
        // MewTwitch list pages (directory, categories, history, search, channel). Wider than the
        // 1672 px the 1920 game window gives them, so the in-game layout is unchanged; it only
        // stops the directory table stretching its columns apart on a wide screen.
        "mtw-page": "1760px",
      },
      // Short window (854x432 in-game): the mtb-short: / mtw-short: variants are
      // registered as plugin variants below, NOT as `screens` entries. A raw
      // screen makes Tailwind 3 drop every arbitrary min-[…]/max-[…] variant
      // in the whole app (they need all screens to be simple min-widths).
    },
  },
  plugins: [
    plugin(({ addVariant, addBase }) => {
      addVariant("mtb-short", "@media (min-height: 320px) and (max-height: 560px)")
      addVariant("mtw-short", "@media (min-height: 320px) and (max-height: 560px)")
      // Big screens (2026-12-08): both kits are drawn in fixed px for the 1920x1080
      // game window, so a 4K screen at 100% showed them at a quarter of their size.
      // Past these steps the whole app zooms; a step needs width AND height, so an
      // ultrawide or a short wide window stays at a smaller step. 3840x2160 -> x2,
      // which lays out exactly like the game window. Anything sized from the
      // viewport inside the app divides by --mtb-zoom / --mtw-zoom (zoom multiplies
      // vh too), and the two embed hosts divide their measured rects by it.
      const steps: Array<[number, number, string]> = [
        [2400, 1350, "1.25"],
        [2880, 1620, "1.5"],
        [3600, 2000, "2"],
      ]
      for (const kit of ["mtb", "mtw"]) {
        const root = `.${kit}-app`
        const v = `--${kit}-zoom`
        addBase({ [root]: { [v]: "1", zoom: `var(${v})` } })
        for (const [w, h, z] of steps) {
          addBase({ [`@media (min-width: ${w}px) and (min-height: ${h}px)`]: { [root]: { [v]: z } } })
        }
      }
    }),
    // Shared .cut/.cut-seal/.cut-corner/.cut-tag geometry.
    geometry,
    // v3 focus recipes: focus-ring / focus-inset / focus-edge / focus-cut.
    focus,
    animateNamespaced,
    require("tailwindcss-textshadow"),
    // ── Boffmedia v3 design system ─────────────────────────────────────────
    // Base heading treatment + shared geometry/label patterns, so pages get
    // the system look without repeating utility stacks. Scoped to the
    // `[data-ds="boffmedia"]` shell (set in `(boffmedia)/layout.tsx`) via
    // `:where()` so specificity stays at element level — any utility class on
    // a heading still wins.
    plugin(({ addBase, addComponents }) => {
      addBase({
        // Shared layout tokens (navbar height drives sticky offsets in the shells).
        ":root": {
          "--nav-h": "66px",
        },
        ':where([data-ds="boffmedia"]) :is(h1, h2, h3)': {
          fontFamily: "var(--font-display)",
          fontWeight: "800",
          fontStyle: "italic",
          textTransform: "uppercase",
          lineHeight: "0.92",
          letterSpacing: "-0.005em",
        },
        ':where([data-ds="boffmedia"]) :is(h1, h2, h3) em': {
          fontStyle: "italic",
          color: "transparent",
          WebkitTextStroke: "1.6px var(--accent)",
        },
        ':where([data-ds="boffmedia"]) :is(h4, h5, h6)': {
          fontFamily: "var(--font-display)",
          fontWeight: "700",
          textTransform: "uppercase",
          letterSpacing: "0.02em",
          lineHeight: "1.05",
        },
      })
      addComponents({
        // The .cut* geometry moved to @boffmedia/tailwind-config (the `geometry`
        // plugin below) — shared with @boffmedia/ui and SmartRotom chrome alike.
        // Page gutter. Both the cap and the gutter are tokens now
        // (@boffmedia/tailwind-config/base.css) so they can step on a large
        // display; the hardcoded 1280px was the single biggest reason the site
        // read as a 1080p layout centred in a 4K window.
        //
        // TWO caps, because the right answer depends on what is inside. Prose
        // has a readable measure and more pixels cannot improve it, so `.wrap`
        // stays tight; a card grid genuinely wants the room, so `.wrap-wide`
        // goes much further. Picking per view is the whole point — a forum
        // thread at 2100px is worse, not better.
        ".wrap": {
          width: "100%",
          maxWidth: "var(--wrap-max, 1280px)",
          marginInline: "auto",
          paddingInline: "var(--wrap-pad, 2.5rem)",
        },
        ".wrap-wide": {
          width: "100%",
          maxWidth: "var(--wrap-max-wide, 1280px)",
          marginInline: "auto",
          paddingInline: "var(--wrap-pad, 2.5rem)",
        },
        // Small uppercase mono label (dim). Color/size overridable by utilities.
        ".mono-label": {
          // rem, not 11px: this kicker sits beside type that now rides the display
          // scale, and a label that stays 11px next to grown type reads as a bug.
          font: "600 0.6875rem/1 var(--font-mono)",
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "var(--muted)",
        },
      })
    }),
    // ── Starbank (SmartRotom) theme layer ──────────────────────────────────
    // Real light/dark, ported 1:1 from the handoff's `:root` + `[data-theme="dark"]`.
    // Scoped to `.sb-app`; `data-theme` on that root swaps it (driven by the one
    // SmartRotom theme picker via `useRotomMode()`). The brand ramp, the categorical
    // accents and the focus/brand shadows are CONSTANT — the handoff overrides only
    // surfaces, text, the `-soft` tints and elevation.
    plugin(({ addBase, addVariant }) => {
      // Low window (854x480 in game): sb-low: swaps the sidebar for the rail. Registered
      // as a plugin variant, NEVER in `screens` (a raw height screen makes Tailwind 3
      // drop every min-[…]/max-[…] variant in the app).
      addVariant("sb-low", "@media (max-height: 560px)")
      const constant = {
        "--sb-50": "239 246 255", "--sb-100": "219 234 254", "--sb-200": "191 219 254",
        "--sb-300": "147 197 253", "--sb-400": "96 165 250", "--sb-500": "59 130 246",
        "--sb-600": "36 99 235", "--sb-700": "29 78 216", "--sb-800": "30 58 138",
        "--sb-900": "23 37 84", "--sb-950": "11 22 56",
        "--sb-ring": "36 99 235",
        "--sb-onbrand": "255 255 255",
        "--sb-focus-line": "36 99 235",
        "--sb-toast-bg": "12 24 48", "--sb-toast-fg": "255 255 255",
        "--sb-pos": "4 120 87", "--sb-pos-2": "5 150 105",
        "--sb-neg": "185 28 28", "--sb-neg-2": "220 38 38",
        "--sb-warn": "180 83 9",
        "--sb-info": "29 78 216",
        "--sb-league-ink": "33 91 216", "--sb-shop-ink": "4 113 131", "--sb-heal-ink": "177 54 115",
        "--sb-transfer-ink": "115 76 204", "--sb-reward-ink": "10 118 83", "--sb-fee-ink": "95 104 118",
        "--sb-subscription-ink": "145 93 6", "--sb-other-ink": "88 102 122",
        "--sb-league": "36 99 235", "--sb-shop": "6 182 212", "--sb-heal": "236 72 153",
        "--sb-transfer": "139 92 246", "--sb-reward": "16 185 129", "--sb-fee": "148 163 184",
        "--sb-subscription": "245 158 11", "--sb-other": "100 116 139",
        // «Cartera»: navy sidebar ramp (same in both themes: the sidebar is always navy),
        // cobalt + gold + the ink that sits on them.
        "--sb-nav-1": "6 16 29", "--sb-nav-2": "11 31 58", "--sb-nav-3": "13 49 92",
        "--sb-cob": "0 150 217", "--sb-cob-h": "27 169 234",
        "--sb-gold": "248 184 48", "--sb-gold-h": "232 169 31",
        "--sb-ink": "6 16 29",
        "--sb-sh-brand": "0 14px 40px -16px rgba(36, 99, 235, .55)",
        "--sb-sh-focus": "0 0 0 3px rgba(36, 99, 235, .22)",
      }
      const light = {
        "--sb-bg": "243 246 252", "--sb-bg-grid": "234 240 250",
        "--sb-surface": "255 255 255", "--sb-surface-2": "247 250 255",
        "--sb-surface-3": "238 243 251",
        "--sb-border": "227 235 245", "--sb-border-strong": "201 214 236",
        "--sb-fg": "12 24 48", "--sb-fg-2": "44 58 85",
        // Faint text reads at 11px: subtle >= 4.6 on every light surface, muted a step above it.
        "--sb-fg-muted": "74 87 108", "--sb-fg-subtle": "100 109 127",
        "--sb-acc": "0 111 171", "--sb-goldt": "122 86 0",
        "--sb-acc-soft": "#ddf0fb", "--sb-gold-soft": "#fbf1d6",
        "--sb-pos-soft": "#e7f7ef", "--sb-neg-soft": "#fdecec",
        "--sb-warn-soft": "#fff5e0", "--sb-info-soft": "#e8f0ff",
        "--sb-sh-1": "0 1px 0 rgba(15, 30, 60, .04), 0 1px 2px rgba(15, 30, 60, .04)",
        "--sb-sh-2": "0 1px 0 rgba(15, 30, 60, .03), 0 6px 18px -8px rgba(15, 30, 60, .15)",
        "--sb-sh-3": "0 10px 30px -12px rgba(15, 30, 60, .25)",
      }
      const dark = {
        "--sb-bg": "7 17 42", "--sb-bg-grid": "10 23 52",
        "--sb-surface": "14 28 63", "--sb-surface-2": "17 35 73",
        "--sb-surface-3": "21 41 90",
        "--sb-border": "29 50 104", "--sb-border-strong": "39 64 126",
        "--sb-fg": "232 238 252", "--sb-fg-2": "194 204 228",
        // subtle >= 4.6 on surface-3, muted a step above it.
        "--sb-fg-muted": "169 181 208", "--sb-fg-subtle": "135 148 178",
        // meaning colours re-picked for dark: readable as TEXT on surface/surface-2 (>= 4.5)
        "--sb-pos": "52 211 153", "--sb-neg": "248 113 113",
        "--sb-warn": "251 191 36", "--sb-info": "122 167 255",
        "--sb-league-ink": "113 154 242", "--sb-shop-ink": "6 182 212", "--sb-heal-ink": "240 110 174",
        "--sb-transfer-ink": "171 138 249", "--sb-reward-ink": "16 185 129", "--sb-fee-ink": "148 163 184",
        "--sb-subscription-ink": "245 158 11", "--sb-other-ink": "147 158 174",
        "--sb-acc": "98 195 245", "--sb-goldt": "248 184 48",
        "--sb-acc-soft": "rgba(0, 150, 217, .17)", "--sb-gold-soft": "rgba(248, 184, 48, .13)",
        "--sb-pos-soft": "rgba(52, 211, 153, .14)", "--sb-neg-soft": "rgba(248, 113, 113, .10)",
        "--sb-warn-soft": "rgba(251, 191, 36, .14)", "--sb-info-soft": "rgba(122, 167, 255, .12)",
        "--sb-focus-line": "96 165 250",
        "--sb-toast-bg": "232 238 252", "--sb-toast-fg": "7 17 42",
        "--sb-sh-1": "0 1px 0 rgba(0,0,0,.4), 0 1px 2px rgba(0,0,0,.4)",
        "--sb-sh-2": "0 1px 0 rgba(0,0,0,.4), 0 8px 24px -8px rgba(0,0,0,.55)",
        "--sb-sh-3": "0 14px 40px -14px rgba(0,0,0,.6)",
      }
      addBase({
        ".sb-app": { ...constant, ...light, colorScheme: "light" },
        '.sb-app[data-theme="dark"]': { ...dark, colorScheme: "dark" },
        ".sb-app :focus-visible": {
          outline: "2px solid rgb(var(--sb-focus-line))",
          outlineOffset: "2px",
        },
      })
    }),

    // ── ChatApp (SmartRotom) theme layer ───────────────────────────────────
    // Real light/dark + accent, scoped to the `.ca-app` root so it never leaks
    // into the rest of SmartRotom. `--ca-accent` is a runtime-settable RGB
    // triplet (an inline style on the root drives the accent picker); the soft
    // accent + outgoing-bubble tints are color-mixed off it per theme. Baked:
    // warm doodle wallpaper, tail bubbles, regular density, system font.
    plugin(({ addBase, addComponents }) => {
      const light = {
        "--ca-50": "17 27 33", "--ca-100": "31 44 52", "--ca-200": "59 74 84",
        "--ca-300": "84 101 111", "--ca-400": "102 119 129", "--ca-500": "134 150 160",
        "--ca-600": "174 186 193", "--ca-700": "209 215 219", "--ca-800": "240 242 245",
        "--ca-900": "255 255 255", "--ca-950": "255 255 255",
        "--ca-panel": "255 255 255", "--ca-header": "240 242 245",
        "--ca-search-bg": "255 255 255", "--ca-input-bg": "255 255 255",
        "--ca-bubble-in": "255 255 255", "--ca-bubble-in-text": "17 27 33",
        "--ca-bubble-out-text": "17 27 33",
        "--ca-bubble-out": "color-mix(in srgb, rgb(var(--ca-accent)) 20%, #ffffff)",
        // Accent as TEXT (soft/ghost labels, selected chips): >= 4.6 on panel, header and the
        // accent tint for all 8 accents.
        "--ca-accent-soft": "color-mix(in srgb, rgb(var(--ca-accent)) 64%, black)",
        "--ca-accent-deep": "color-mix(in srgb, rgb(var(--ca-accent)) 78%, black)",
        "--ca-focus": "color-mix(in srgb, rgb(var(--ca-accent)) 78%, black)",
        "--ca-wallpaper-bg": "#efeae2",
        // Destructive label: 5.6:1 on panel, 5.0 on header.
        "--ca-bad-ink": "198 40 40",
        "--ca-meta": "84 101 111",
        "--ca-doodle-color": "rgba(86, 72, 53, .07)",
        "--ca-bubble-shadow": "0 1px .5px rgba(11,20,26,.13)",
      }
      const dark = {
        "--ca-50": "233 237 239", "--ca-100": "217 222 224", "--ca-200": "207 217 222",
        "--ca-300": "174 186 193", "--ca-400": "134 150 160", "--ca-500": "102 119 129",
        "--ca-600": "55 72 81", "--ca-700": "42 57 66", "--ca-800": "32 44 51",
        "--ca-900": "17 27 33", "--ca-950": "11 20 26",
        "--ca-panel": "17 27 33", "--ca-header": "32 44 51",
        "--ca-search-bg": "42 57 66", "--ca-input-bg": "42 57 66",
        "--ca-bubble-in": "31 44 51", "--ca-bubble-in-text": "233 237 239",
        "--ca-bubble-out-text": "233 237 239",
        "--ca-bubble-out": "color-mix(in srgb, rgb(var(--ca-accent)) 42%, #0b141a)",
        // Accent as TEXT: >= 4.6 on panel, header, search and the accent tint for all 8 accents.
        "--ca-accent-soft": "color-mix(in srgb, rgb(var(--ca-accent)) 52%, white)",
        "--ca-accent-deep": "color-mix(in srgb, rgb(var(--ca-accent)) 78%, black)",
        "--ca-focus": "color-mix(in srgb, rgb(var(--ca-accent)) 70%, white)",
        "--ca-wallpaper-bg": "#0b141a",
        // Destructive label: 6.3:1 on panel, 5.2 on header.
        "--ca-bad-ink": "248 113 113",
        "--ca-meta": "150 164 172",
        "--ca-doodle-color": "rgba(233, 237, 239, .045)",
        "--ca-bubble-shadow": "0 1px .5px rgba(0,0,0,.28)",
      }
      // Accent + status are theme-independent (default = WhatsApp green).
      const constant = {
        "--ca-accent": "0 168 132", "--ca-on-accent": "255 255 255",
        "--ca-online": "37 211 102", "--ca-tick-read": "83 189 235",
        "--ca-highlight": "37 211 102", "--ca-info": "53 145 235",
        "--ca-error": "240 84 84", "--ca-warning": "234 179 8",
        "--ca-t-fast": "120ms cubic-bezier(.4,0,.2,1)",
        "--ca-t-base": "200ms cubic-bezier(.4,0,.2,1)",
      }
      addBase({
        ".ca-app": { ...constant, ...light, colorScheme: "light" },
        '.ca-app[data-theme="dark"]': { ...dark, colorScheme: "dark" },
        // Derived vars are resolved where they are DECLARED, so a descendant that sets its own
        // --ca-accent (Modal, showcase swatches) must re-declare them to follow it.
        '.ca-app [style*="--ca-accent"]': {
          "--ca-accent-soft": light["--ca-accent-soft"],
          "--ca-accent-deep": light["--ca-accent-deep"],
          "--ca-focus": light["--ca-focus"],
          "--ca-bubble-out": light["--ca-bubble-out"],
        },
        // The compound selector covers a dark root that sets its own accent inside a light one:
        // without it the light rule above wins on source order.
        '.ca-app[data-theme="dark"] [style*="--ca-accent"], .ca-app[data-theme="dark"][style*="--ca-accent"]': {
          "--ca-accent-soft": dark["--ca-accent-soft"],
          "--ca-accent-deep": dark["--ca-accent-deep"],
          "--ca-focus": dark["--ca-focus"],
          "--ca-bubble-out": dark["--ca-bubble-out"],
        },
        ".ca-app :focus-visible": {
          outline: "2px solid var(--ca-focus)",
          outlineOffset: "2px",
        },
      })
      const doodle =
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300' viewBox='0 0 300 300'%3E%3Cg fill='none' stroke='%23000' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='40' cy='52' r='14'/%3E%3Ccircle cx='110' cy='30' r='3.4' fill='%23000' stroke='none'/%3E%3Cpath d='M174 56h16M182 48v16'/%3E%3Crect x='206' y='104' width='44' height='32' rx='11'/%3E%3Cpath d='M214 136l-4 9 11-5'/%3E%3Ccircle cx='70' cy='150' r='9'/%3E%3Cpath d='M126 128l22 22'/%3E%3Cpath d='M244 196l18 0-9 16z'/%3E%3Ccircle cx='40' cy='232' r='3.4' fill='%23000' stroke='none'/%3E%3Ccircle cx='150' cy='236' r='16'/%3E%3Cpath d='M250 36h16M258 28v16'/%3E%3Crect x='18' y='118' width='22' height='22' rx='7'/%3E%3Ccircle cx='212' cy='262' r='3.4' fill='%23000' stroke='none'/%3E%3Cpath d='M88 92l22-18'/%3E%3Ccircle cx='272' cy='150' r='8'/%3E%3Cpath d='M104 244h22M115 233v22'/%3E%3Ccircle cx='178' cy='160' r='3.4' fill='%23000' stroke='none'/%3E%3C/g%3E%3C/svg%3E\")"
      addComponents({
        // Repeating WhatsApp-style doodle wallpaper overlay (tinted by theme).
        ".ca-doodle": {
          backgroundColor: "var(--ca-doodle-color)",
          WebkitMaskImage: doodle, maskImage: doodle,
          WebkitMaskSize: "300px 300px", maskSize: "300px 300px",
          WebkitMaskRepeat: "repeat", maskRepeat: "repeat",
        },
        // Thin, theme-aware scrollbar (opt-in on scroll containers).
        ".ca-scroll": {
          scrollbarWidth: "thin",
          scrollbarColor: "rgb(var(--ca-500) / .55) transparent",
        },
        ".ca-scroll::-webkit-scrollbar": { width: "7px", height: "7px" },
        ".ca-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--ca-500) / .5)", borderRadius: "99px",
          border: "1.5px solid transparent", backgroundClip: "padding-box",
        },
        ".ca-scroll::-webkit-scrollbar-thumb:hover": { background: "rgb(var(--ca-500) / .8)" },
      })
    }),
    // ── Notes (SmartRotom) theme layer ─────────────────────────────────────
    // Real dark(default)/light + runtime accent, scoped to `.nt-app` so nothing
    // leaks into the rest of SmartRotom. `--nt-accent`/`--nt-accent-fg` are
    // runtime-settable RGB triplets (the tweaks accent picker sets them inline).
    // The editor prose (`.nt-app .nt-doc`) and thin scrollbar live here as components so
    // no per-app CSS file is needed — descendant-styled contentEditable output
    // is the "absolutely necessary" case.
    plugin(({ addBase, addComponents, addVariant }) => {
      // Layout modes (set as a class on the `.nt-app` root by useLayoutMode):
      // m-wide / m-narrow / m-compact (854x480) / m-phone, plus m-rail for the two rail modes.
      addVariant("m-wide", ".nt-app.m-wide &")
      addVariant("m-narrow", ".nt-app.m-narrow &")
      addVariant("m-compact", ".nt-app.m-compact &")
      addVariant("m-phone", ".nt-app.m-phone &")
      addVariant("m-rail", [".nt-app.m-narrow &", ".nt-app.m-compact &"])
      const constant = {
        // orange brand ramp
        "--nt-50": "255 247 237", "--nt-100": "255 237 213", "--nt-200": "254 215 170",
        "--nt-300": "253 186 116", "--nt-400": "251 146 60", "--nt-500": "249 115 22",
        "--nt-600": "234 88 12", "--nt-700": "194 65 12", "--nt-800": "154 52 18",
        "--nt-900": "124 45 18", "--nt-950": "67 20 7",
        // category hues (folders + tags)
        "--nt-c-primary": "249 115 22", "--nt-c-secondary": "59 130 246",
        "--nt-c-accent": "217 70 239", "--nt-c-success": "16 185 129",
        "--nt-c-warning": "245 158 11", "--nt-c-error": "239 68 68",
        "--nt-c-info": "139 92 246",
        // Rotulador marker hues (theme-independent)
        "--nt-m1": "255 225 74", "--nt-m2": "164 232 140", "--nt-m3": "255 158 198",
        "--nt-m4": "146 203 255", "--nt-m5": "255 184 110", "--nt-m6": "203 180 255",
        "--nt-band": "56%",
      }
      const dark = {
        "--nt-bg": "3 6 9", "--nt-bg-1": "8 13 24", "--nt-bg-2": "12 19 33",
        "--nt-panel": "15 22 38", "--nt-panel-2": "20 29 47", "--nt-elevated": "26 36 56",
        "--nt-doc": "11 16 28",
        "--nt-hover": "rgb(255 255 255 / .04)", "--nt-hover-strong": "rgb(255 255 255 / .07)",
        "--nt-border": "rgb(255 255 255 / .08)", "--nt-border-2": "rgb(255 255 255 / .13)",
        // subtle >= 4.6 on elevated (the lightest dark surface).
        "--nt-fg": "236 241 248", "--nt-fg-muted": "154 168 191", "--nt-fg-subtle": "129 141 161",
        "--nt-accent": "249 115 22", "--nt-accent-fg": "251 146 60", "--nt-on-accent": "31 13 2",
        // Tag labels: the tag colour pulled toward white until >= 4.6 on its own 14% tint (all 7 keys).
        "--nt-tag-ink-keep": "74%", "--nt-tag-ink-toward": "white",
        // Rotulador (dark)
        "--nt-paper": "27 30 38", "--nt-desk": "16 18 23", "--nt-side": "21 24 30", "--nt-raise": "36 40 50",
        "--nt-ink": "236 238 243", "--nt-ink2": "177 184 199", "--nt-ink3": "152 160 177",
        "--nt-line": "rgb(255 255 255 / .1)", "--nt-line2": "rgb(255 255 255 / .19)", "--nt-press": "rgb(255 255 255 / .12)",
        "--nt-mk": "255 225 74", "--nt-band": "88%",
        "--nt-pen": "163 185 255", "--nt-pen-soft": "35 43 71",
        "--nt-ok": "116 216 160", "--nt-ok-soft": "23 48 34",
        "--nt-warn": "242 198 94", "--nt-warn-soft": "58 47 18",
        "--nt-bad": "255 144 133", "--nt-bad-soft": "59 31 29",
        "--nt-btn": "255 225 74", "--nt-btn-ink": "20 27 45",
        "--nt-dot": "rgb(255 255 255 / .1)",
        "--nt-shadow": "0 22px 54px -14px rgb(0 0 0 / .75), 0 2px 8px rgb(0 0 0 / .4)",
      }
      const light = {
        "--nt-bg": "244 247 251", "--nt-bg-1": "248 250 253", "--nt-bg-2": "255 255 255",
        "--nt-panel": "255 255 255", "--nt-panel-2": "248 250 253", "--nt-elevated": "255 255 255",
        "--nt-doc": "255 255 255",
        "--nt-hover": "rgb(15 23 42 / .04)", "--nt-hover-strong": "rgb(15 23 42 / .07)",
        "--nt-border": "rgb(15 23 42 / .09)", "--nt-border-2": "rgb(15 23 42 / .14)",
        // subtle >= 4.6 on bg, muted a step above it.
        "--nt-fg": "17 25 41", "--nt-fg-muted": "69 80 98", "--nt-fg-subtle": "98 108 124",
        // accent-fg >= 4.7 on the soft-button tint (accent /25 over bg) and >= 6 on the inline-code tint.
        "--nt-accent": "234 88 12", "--nt-accent-fg": "160 54 9", "--nt-on-accent": "31 13 2",
        // Tag labels: the tag colour pulled toward black until >= 4.6 on its own 14% tint (all 7 keys).
        "--nt-tag-ink-keep": "58%", "--nt-tag-ink-toward": "black",
        // Rotulador (light, default)
        "--nt-paper": "252 252 253", "--nt-desk": "233 236 240", "--nt-side": "242 244 246", "--nt-raise": "255 255 255",
        "--nt-ink": "20 27 45", "--nt-ink2": "67 77 102", "--nt-ink3": "88 97 120",
        "--nt-line": "rgb(20 27 45 / .12)", "--nt-line2": "rgb(20 27 45 / .22)", "--nt-press": "rgb(20 27 45 / .11)",
        "--nt-mk": "255 225 74", "--nt-band": "56%",
        "--nt-pen": "36 67 198", "--nt-pen-soft": "231 236 252",
        "--nt-ok": "23 104 63", "--nt-ok-soft": "223 243 231",
        "--nt-warn": "122 79 0", "--nt-warn-soft": "255 241 201",
        "--nt-bad": "176 42 32", "--nt-bad-soft": "252 230 227",
        "--nt-btn": "20 27 45", "--nt-btn-ink": "255 255 255",
        "--nt-dot": "rgb(20 27 45 / .13)",
        "--nt-shadow": "0 20px 50px -16px rgb(20 27 45 / .38), 0 2px 8px rgb(20 27 45 / .08)",
      }
      addBase({
        // Rotulador: light is the default, dark on [data-theme="dark"].
        ".nt-app": { ...constant, ...light, colorScheme: "light" },
        '.nt-app[data-theme="dark"]': { ...dark, colorScheme: "dark" },
        ".nt-app.m-compact": { fontSize: "13px" },
        ".nt-app ::selection": { background: "rgb(var(--nt-accent) / .30)" },
        // accent-fg is the readable-as-text accent (>= 4.5 on white in light, >= 3:1 focus in both)
        ".nt-app :focus-visible": {
          outline: "2px solid rgb(var(--nt-pen))",
          outlineOffset: "2px",
        },
        // Imprimir (RF-52): only the note page. Everything else on a page that holds `.nt-app` (shell
        // nav, sidebar, list, panels, banners, toolbars) is invisible and un-clipped, the page is pulled
        // to the top-left, black on white, no shadows. `:has` keeps every other route's print untouched.
        "@media print": {
          "@page": { margin: "16mm" },
          "html:has(.nt-app), body:has(.nt-app)": {
            height: "auto !important", minHeight: "0 !important", overflow: "visible !important",
            display: "block !important", background: "#fff !important",
          },
          "body:has(.nt-app) *:not(.nt-doc *)": {
            visibility: "hidden",
            position: "static !important",
            overflow: "visible !important",
            height: "auto !important",
            maxHeight: "none !important",
            boxShadow: "none !important",
            textShadow: "none !important",
          },
          // Chrome off the page's path takes no room (visibility alone leaves blank pages).
          "body:has(.nt-app) *:not(:has(.nt-doc)):not(.nt-doc):not(.nt-doc *)": {
            display: "none !important",
          },
          "body:has(.nt-app) *:has(.nt-doc)": {
            display: "block !important",
            width: "auto !important", minWidth: "0 !important",
            margin: "0 !important", padding: "0 !important", border: "0 !important",
          },
          "body:has(.nt-app) .nt-app .nt-doc, body:has(.nt-app) .nt-app .nt-doc *": {
            visibility: "visible",
            color: "#000 !important",
            boxShadow: "none !important",
            textShadow: "none !important",
          },
          ".nt-app .nt-doc": {
            position: "static !important",
            width: "100%", maxWidth: "none !important",
            margin: "0 !important", padding: "0 !important",
            background: "#fff !important", minHeight: "0 !important",
            outline: "none !important",
          },
          ".nt-app .nt-doc h1, .nt-app .nt-doc h2, .nt-app .nt-doc h3, .nt-app .nt-doc h4": {
            breakAfter: "avoid", pageBreakAfter: "avoid",
          },
          ".nt-app .nt-doc pre, .nt-app .nt-doc blockquote, .nt-app .nt-doc tr, .nt-app .nt-doc img, .nt-app .nt-doc figure": {
            breakInside: "avoid", pageBreakInside: "avoid",
          },
          ".nt-app .nt-doc a": { textDecoration: "underline" },
          // The title's marker stroke is screen-only: print is black on white.
          ".nt-app .nt-doc > h1:first-child": { textDecoration: "none !important" },
          // The checkbox hangs in the left margin on screen; print has no margin.
          ".nt-app .nt-doc .todo-list": { paddingLeft: "28px !important" },
        },
      })
      const fg = "rgb(var(--nt-fg))"
      const border = "var(--nt-border)"
      addComponents({
        // Document prose — the note editor's rendered/edited HTML.
        ".nt-app .nt-doc": {
          maxWidth: "740px", margin: "0 auto",
          padding: "52px clamp(22px, 7%, 64px) 200px",
          background: "rgb(var(--nt-doc))", minHeight: "100%",
          borderLeft: `1px solid ${border}`, borderRight: `1px solid ${border}`,
          color: fg,
        },
        ".nt-app .nt-doc.wide": { maxWidth: "980px" },
        '.nt-app .nt-doc[contenteditable="true"]': { caretColor: "rgb(var(--nt-accent))" },
        ".nt-app .nt-doc:focus": { outline: "none" },
        ".nt-app .nt-doc h1": { fontFamily: "'Bricolage Grotesque', 'Instrument Sans', sans-serif", fontSize: "2rem", lineHeight: "1.18", fontWeight: "700", letterSpacing: "-.02em", margin: "0 0 .5em", color: fg },
        // The open note's title is drawn with its marker (`--nt-title-mk`, an rgb() set by NotePane); no colour = the
        // highlighter yellow, as the design draws titles. Editor only (`.ck-editor__editable`): the public viewer,
        // the version preview and the stored HTML stay plain. Dark paper takes the stroke at 32% (ink stays >= 4.5:1).
        ".nt-app .ck-editor__editable.nt-doc > h1:first-child": { textDecorationLine: "underline", textDecorationColor: "var(--nt-title-mk, rgb(var(--nt-mk)))", textDecorationThickness: "0.62em", textUnderlineOffset: "-0.24em", textDecorationSkipInk: "none" },
        '.nt-app[data-theme="dark"] .ck-editor__editable.nt-doc > h1:first-child': { textDecorationColor: "color-mix(in srgb, var(--nt-title-mk, rgb(var(--nt-mk))) 32%, transparent)" },
        ".nt-app .nt-doc h2": { fontFamily: "'Bricolage Grotesque', 'Instrument Sans', sans-serif", fontSize: "1.3125rem", lineHeight: "1.3", fontWeight: "650", letterSpacing: "-.01em", margin: "1.7em 0 .5em", color: fg },
        ".nt-app .nt-doc h3": { fontFamily: "'Bricolage Grotesque', 'Instrument Sans', sans-serif", fontSize: "1.0625rem", fontWeight: "650", margin: "1.4em 0 .4em", color: fg },
        ".nt-app .nt-doc p": { fontSize: "1rem", lineHeight: "1.72", margin: "0 0 1em", color: fg },
        ".nt-app .nt-doc p.lead": { fontSize: "1.125rem", lineHeight: "1.65", color: "rgb(var(--nt-fg-muted))", marginBottom: "1.4em" },
        ".nt-app .nt-doc strong": { fontWeight: "650", color: fg },
        ".nt-app .nt-doc ul, .nt-app .nt-doc ol": { paddingLeft: "1.4em", margin: "0 0 1.1em" },
        ".nt-app .nt-doc li": { fontSize: "1rem", lineHeight: "1.7", marginBottom: ".35em" },
        ".nt-app .nt-doc ul.todo": { listStyle: "none", paddingLeft: ".2em" },
        ".nt-app .nt-doc ul.todo li": { position: "relative", paddingLeft: "30px", cursor: "pointer" },
        ".nt-app .nt-doc ul.todo li::before": {
          content: '""', position: "absolute", left: "0", top: "4px",
          width: "18px", height: "18px", borderRadius: "5px",
          border: "1.5px solid var(--nt-border-2)", background: "rgb(var(--nt-panel))",
          transition: "all .15s cubic-bezier(.4,0,.2,1)",
        },
        '.nt-app .nt-doc ul.todo li[data-done="true"]::before': { background: "rgb(var(--nt-accent))", borderColor: "rgb(var(--nt-accent))" },
        '.nt-app .nt-doc ul.todo li[data-done="true"]::after': {
          content: '""', position: "absolute", left: "6px", top: "7px",
          width: "5px", height: "9px", border: "solid rgb(var(--nt-on-accent))",
          borderWidth: "0 2px 2px 0", transform: "rotate(45deg)",
        },
        '.nt-app .nt-doc ul.todo li[data-done="true"]': { color: "rgb(var(--nt-fg-subtle))", textDecoration: "line-through" },
        ".nt-app .nt-doc blockquote": { margin: "1.3em 0", padding: "4px 0 4px 18px", borderLeft: "3px solid rgb(var(--nt-accent))", color: "rgb(var(--nt-fg-muted))", fontStyle: "italic", fontSize: "1rem", lineHeight: "1.65" },
        ".nt-app .nt-doc code": { fontFamily: "'IBM Plex Mono', ui-monospace, monospace", fontSize: ".86em", background: "var(--nt-hover-strong)", padding: "2px 6px", borderRadius: "5px", color: "rgb(var(--nt-accent-fg))", border: `1px solid ${border}` },
        ".nt-app .nt-doc pre": { background: "rgb(var(--nt-bg))", border: `1px solid ${border}`, borderRadius: "9px", padding: "16px 18px", overflow: "auto", margin: "1.2em 0" },
        ".nt-app .nt-doc pre code": { background: "none", border: "none", padding: "0", color: fg },
        ".nt-app .nt-doc table": { width: "100%", borderCollapse: "collapse", margin: "1.3em 0", fontSize: "0.90625rem", border: `1px solid ${border}`, borderRadius: "9px", overflow: "hidden" },
        ".nt-app .nt-doc th, .nt-app .nt-doc td": { textAlign: "left", padding: "9px 14px", borderBottom: `1px solid ${border}` },
        ".nt-app .nt-doc th": { background: "rgb(var(--nt-panel))", fontWeight: "600", color: "rgb(var(--nt-fg-muted))", fontSize: "0.8125rem" },
        ".nt-app .nt-doc td": { borderRight: `1px solid ${border}` },
        ".nt-app .nt-doc tr:last-child td": { borderBottom: "none" },
        ".nt-app .nt-doc td:last-child, .nt-app .nt-doc th:last-child": { borderRight: "none" },
        ".nt-app .nt-doc tbody tr:hover": { background: "var(--nt-hover)" },
        ".nt-app .nt-doc hr": { border: "none", height: "1px", background: "var(--nt-border-2)", margin: "1.6em 0" },
        // Callouts speak the design's note-bar language: pen-soft / ok / warn / bad soft grounds, the hue as a left bar.
        ".nt-app .nt-doc .callout": { borderLeft: "3px solid rgb(var(--nt-pen))", background: "rgb(var(--nt-pen-soft))", borderRadius: "3px 10px 10px 3px", padding: "12px 16px", margin: "1.2em 0" },
        ".nt-app .nt-doc .callout > p": { marginBottom: ".5em" },
        ".nt-app .nt-doc .callout > p:last-child": { marginBottom: "0" },
        '.nt-app .nt-doc .callout[data-kind="success"]': { borderLeftColor: "rgb(var(--nt-ok))", background: "rgb(var(--nt-ok-soft))" },
        '.nt-app .nt-doc .callout[data-kind="warning"]': { borderLeftColor: "rgb(var(--nt-warn))", background: "rgb(var(--nt-warn-soft))" },
        '.nt-app .nt-doc .callout[data-kind="error"]': { borderLeftColor: "rgb(var(--nt-bad))", background: "rgb(var(--nt-bad-soft))" },
        // Cards inside a note (Pokémon, location stamp): read-only blocks, also on the public page, the version preview and print.
        ".nt-app .nt-doc .nt-card": { display: "flex", alignItems: "center", gap: "14px", margin: "1.2em 0", padding: "12px 14px", border: `1px solid ${border}`, borderRadius: "12px", background: "rgb(var(--nt-panel))", breakInside: "avoid" },
        ".nt-app .nt-doc .nt-card-art": { display: "flex", alignItems: "center", justifyContent: "center", flex: "none", width: "56px", height: "56px", borderRadius: "10px", background: "rgb(var(--nt-accent) / .18)", color: "rgb(var(--nt-accent-fg))", fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontSize: "12px", fontWeight: "700" },
        ".nt-app .nt-doc .nt-card-body": { display: "flex", flexDirection: "column", gap: "2px", minWidth: "0" },
        ".nt-app .nt-doc .nt-card-link": { color: fg, fontWeight: "650", textDecoration: "none" },
        ".nt-app .nt-doc .nt-card-link:hover": { textDecoration: "underline" },
        ".nt-app .nt-doc .nt-card-coords": { color: fg, fontFamily: "'JetBrains Mono', ui-monospace, monospace", fontWeight: "650" },
        ".nt-app .nt-doc .nt-card-sub": { color: "rgb(var(--nt-fg-muted))", fontSize: ".875rem", textTransform: "capitalize" },
        ".nt-app .nt-doc .nt-card-location": { borderLeft: "3px solid rgb(var(--nt-accent))" },
        ".nt-app .nt-doc .nt-card-location .nt-card-sub": { textTransform: "none" },
        // Rotulador: a wikilink is drawn with the highlighter (light) or lit in the marker colour (dark).
        ".nt-app .nt-doc .wikilink": { color: "rgb(var(--nt-ink))", fontWeight: "600", textDecoration: "none", cursor: "pointer", backgroundImage: "linear-gradient(transparent 62%, rgb(var(--nt-mk)) 62%)", padding: "0 2px", borderRadius: "2px", transition: "background .12s" },
        '.nt-app .nt-doc .wikilink::before': { content: '"[["', opacity: ".7", fontSize: ".85em" },
        '.nt-app .nt-doc .wikilink::after': { content: '"]]"', opacity: ".7", fontSize: ".85em" },
        ".nt-app .nt-doc .wikilink:hover": { backgroundImage: "none", backgroundColor: "rgb(var(--nt-mk))", color: "#141B2D" },
        '.nt-app[data-theme="dark"] .nt-doc .wikilink': { backgroundImage: "none", color: "rgb(var(--nt-mk))", textDecoration: "underline", textDecorationThickness: "2px", textUnderlineOffset: "3px" },
        '.nt-app[data-theme="dark"] .nt-doc .wikilink:hover': { backgroundColor: "rgb(var(--nt-mk))", color: "#141B2D", textDecoration: "none" },
        ".nt-app .nt-doc.serif p, .nt-app .nt-doc.serif li, .nt-app .nt-doc.serif blockquote": { fontFamily: "Georgia, Cambria, 'Times New Roman', serif", fontSize: "1.125rem" },
        ".nt-app .nt-doc.serif h1, .nt-app .nt-doc.serif h2, .nt-app .nt-doc.serif h3": { fontFamily: "Georgia, Cambria, 'Times New Roman', serif" },
        // Thin, theme-aware scrollbar (opt-in on scroll containers).
        ".nt-scroll": { scrollbarWidth: "thin", scrollbarColor: "var(--nt-border-2) transparent" },
        ".nt-scroll::-webkit-scrollbar": { width: "10px", height: "10px" },
        ".nt-scroll::-webkit-scrollbar-thumb": { background: "var(--nt-border-2)", borderRadius: "99px", border: "3px solid transparent", backgroundClip: "padding-box" },
        ".nt-scroll::-webkit-scrollbar-thumb:hover": { background: "rgb(var(--nt-fg-subtle))", backgroundClip: "padding-box" },
      })
      // ── CKEditor (the notas editor) — Lark chrome skinned with nt tokens ──
      // Every var references an nt var, so light/dark flip for free. Balloons
      // mount on <body>: NotesEditor stamps `.nt-app`+data-theme on CKEditor's.
      // ck-body-wrapper so these resolve there too.
      addBase({
        ".nt-app": {
          "--ck-border-radius": "8px",
          "--ck-font-size-base": "13px",
          "--ck-color-base-background": "rgb(var(--nt-doc))",
          "--ck-color-base-foreground": "rgb(var(--nt-paper))",
          "--ck-color-base-border": "var(--nt-line)",
          "--ck-color-base-action": "rgb(var(--nt-c-success))",
          "--ck-color-base-focus": "rgb(var(--nt-pen))",
          "--ck-color-base-text": "rgb(var(--nt-ink))",
          "--ck-color-base-active": "rgb(var(--nt-pen))",
          "--ck-color-base-active-focus": "rgb(var(--nt-pen))",
          "--ck-color-text": "rgb(var(--nt-ink))",
          "--ck-color-engine-placeholder-text": "rgb(var(--nt-fg-subtle))",
          "--ck-color-focus-border": "rgb(var(--nt-pen))",
          "--ck-color-focus-outer-shadow": "rgb(var(--nt-pen) / .25)",
          "--ck-color-shadow-drop": "rgb(0 0 0 / .3)",
          "--ck-color-shadow-inner": "transparent",
          "--ck-color-button-default-background": "transparent",
          "--ck-color-button-default-hover-background": "var(--nt-hover)",
          "--ck-color-button-default-active-background": "var(--nt-press)",
          "--ck-color-button-default-disabled-background": "transparent",
          "--ck-color-button-on-background": "linear-gradient(transparent var(--nt-band), rgb(var(--nt-mk)) var(--nt-band))",
          "--ck-color-button-on-hover-background": "linear-gradient(transparent var(--nt-band), rgb(var(--nt-mk)) var(--nt-band))",
          "--ck-color-button-on-active-background": "linear-gradient(transparent var(--nt-band), rgb(var(--nt-mk)) var(--nt-band))",
          "--ck-color-button-on-disabled-background": "transparent",
          "--ck-color-button-on-color": "rgb(var(--nt-ink))",
          "--ck-color-button-action-background": "rgb(var(--nt-btn))",
          "--ck-color-button-action-hover-background": "rgb(var(--nt-btn) / .85)",
          "--ck-color-button-action-active-background": "rgb(var(--nt-btn) / .85)",
          "--ck-color-button-action-text": "rgb(var(--nt-btn-ink))",
          "--ck-color-switch-button-off-background": "rgb(var(--nt-fg-subtle))",
          "--ck-color-switch-button-on-background": "rgb(var(--nt-accent))",
          "--ck-color-dropdown-panel-background": "rgb(var(--nt-raise))",
          "--ck-color-dropdown-panel-border": "var(--nt-line2)",
          "--ck-color-input-background": "rgb(var(--nt-paper))",
          "--ck-color-input-border": "var(--nt-line2)",
          "--ck-color-input-error-border": "rgb(var(--nt-c-error))",
          "--ck-color-input-text": "rgb(var(--nt-ink))",
          "--ck-color-input-disabled-background": "var(--nt-hover)",
          "--ck-color-input-disabled-border": "var(--nt-border)",
          "--ck-color-input-disabled-text": "rgb(var(--nt-fg-subtle))",
          "--ck-color-list-background": "rgb(var(--nt-raise))",
          "--ck-color-list-button-hover-background": "var(--nt-hover)",
          "--ck-color-list-button-on-background": "rgb(var(--nt-mk) / .4)",
          "--ck-color-list-button-on-background-focus": "rgb(var(--nt-mk) / .55)",
          "--ck-color-list-button-on-text": "rgb(var(--nt-ink))",
          "--ck-color-panel-background": "rgb(var(--nt-raise))",
          "--ck-color-panel-border": "var(--nt-line2)",
          "--ck-color-toolbar-background": "rgb(var(--nt-paper))",
          "--ck-color-toolbar-border": "var(--nt-line)",
          "--ck-color-tooltip-background": "rgb(var(--nt-raise))",
          "--ck-color-tooltip-text": "rgb(var(--nt-ink))",
          "--ck-color-widget-blurred-border": "var(--nt-border-2)",
          "--ck-color-widget-hover-border": "rgb(var(--nt-accent) / .5)",
          "--ck-color-widget-editable-focus-background": "rgb(var(--nt-doc))",
          "--ck-color-link-default": "rgb(var(--nt-pen))",
        },
        '.nt-app[data-theme="dark"]': {
          "--ck-color-list-button-on-background": "rgb(var(--nt-mk) / .24)",
          "--ck-color-list-button-on-background-focus": "rgb(var(--nt-mk) / .32)",
        },
      })
      addComponents({
        // The editor owns the pane's scrolling: toolbar fixed, content scrolls.
        ".nt-app .ck.ck-editor": { display: "flex", flexDirection: "column", height: "100%" },
        ".nt-app .ck.ck-editor__main": { flex: "1 1 0%", minHeight: "0", overflowY: "auto", background: "rgb(var(--nt-bg-1))" },
        ".nt-app .ck.ck-editor__main > .ck-editor__editable": { border: "none" },
        // Editor layout (outranks CKEditor's own `.ck.ck-editor__editable_inline`
        // padding): full pane width — the pane itself is the page.
        ".nt-app .ck.ck-editor__main > .ck-editor__editable.nt-doc": {
          maxWidth: "none",
          margin: "0",
          padding: "40px clamp(24px, 4%, 64px) 200px",
          minHeight: "100%",
          border: "none",
        },
        ".nt-app .ck.ck-editor__editable.ck-focused:not(.ck-editor__nested-editable)": { border: "none", boxShadow: "none" },
        ".nt-app .ck.ck-editor__top .ck-sticky-panel .ck-toolbar": { border: "none", borderBottom: "1px solid var(--nt-border)", padding: "4px 8px", background: "rgb(var(--nt-paper))" },
        ".nt-app .ck.ck-toolbar .ck.ck-toolbar__separator": { background: "var(--nt-line2)" },
        // Rotulador toolbar: 32px buttons (44 on the phone), the highlighter drawn behind an active glyph.
        ".nt-app .ck.ck-toolbar .ck-button:not(.ck-list-item-button)": { minWidth: "32px", minHeight: "32px", borderRadius: "8px", color: "rgb(var(--nt-ink2))" },
        ".nt-app .ck.ck-toolbar .ck-button.ck-on:not(.ck-list-item-button)": { color: "rgb(var(--nt-ink))", fontWeight: "700" },
        ".nt-app .ck.ck-toolbar .ck-button:not(.ck-disabled):hover": { color: "rgb(var(--nt-ink))" },
        ".nt-app .ck.ck-toolbar .ck-button.ck-disabled": { opacity: ".4" },
        ".nt-app .ck.ck-toolbar .ck-button:focus-visible, .nt-app .ck.ck-toolbar .ck-button.ck-on:focus-visible": { outline: "2px solid rgb(var(--nt-pen))", outlineOffset: "1px", boxShadow: "none" },
        ".nt-app .ck.ck-dropdown__panel, .nt-app .ck.ck-balloon-panel": { borderRadius: "10px", boxShadow: "var(--nt-shadow)", border: "1px solid var(--nt-line2)" },
        ".nt-app.m-phone .ck.ck-toolbar .ck-button:not(.ck-list-item-button)": { minWidth: "44px", minHeight: "44px" },
        ".nt-app .ck.ck-list__item .ck-button": { color: "rgb(var(--nt-ink))" },
        ".nt-app .ck.ck-list__item .ck-button.ck-on": { fontWeight: "700" },
        ".nt-app .ck.ck-toolbar .ck-toolbar__items > .ck-dropdown .ck-button.ck-dropdown__button": { minWidth: "32px" },
        ".nt-app .nt-mention-item": { fontSize: "0.8125rem" },
        ".nt-app .nt-mention-new": { fontStyle: "italic" },
        // Formatting bar: paper-coloured, sticks to the top of the note column.
        ".nt-app .ck.ck-editor__top": { position: "sticky", top: "0", zIndex: "5" },
        // Rotulador mark: GHS-allowed <mark class="nt-mk-m1..m6"> — a marker band under the text.
        ".nt-app .nt-doc mark[class*='nt-mk-']": { backgroundColor: "transparent", color: "inherit", padding: "0 .12em", margin: "0 -.12em" },
        ...Object.fromEntries(
          ["m1", "m2", "m3", "m4", "m5", "m6"].map((k) => [
            `.nt-app .nt-doc mark.nt-mk-${k}`,
            { backgroundImage: `linear-gradient(transparent var(--nt-band), rgb(var(--nt-${k})) var(--nt-band))` },
          ]),
        ),
        // CKEditor wraps tables in figure.table; its own `.ck-content .table table`
        // rules outrank the plain `.nt-doc table` look, so the nt table style is
        // re-stated at figure specificity.
        ".nt-app .nt-doc figure.table": { margin: "1.3em 0", width: "100%" },
        ".nt-app .nt-doc figure.table table": {
          margin: "0",
          width: "100%",
          borderCollapse: "collapse",
          border: "1px solid var(--nt-border)",
          fontSize: "14.5px",
        },
        ".nt-app .nt-doc figure.table table th, .nt-app .nt-doc figure.table table td": {
          textAlign: "left",
          padding: "9px 14px",
          border: "none",
          borderBottom: "1px solid var(--nt-border)",
          borderRight: "1px solid var(--nt-border)",
        },
        ".nt-app .nt-doc figure.table table th": {
          background: "rgb(var(--nt-panel))",
          fontWeight: "600",
          color: "rgb(var(--nt-fg-muted))",
          fontSize: "13px",
        },
        ".nt-app .nt-doc figure.table table tr:last-child td": { borderBottom: "none" },
        ".nt-app .nt-doc figure.table table td:last-child, .nt-app .nt-doc figure.table table th:last-child": {
          borderRight: "none",
        },
        // CKEditor's todo markup, restyled to the nt checkbox look. `.nt-app`
        // prefix outranks the bundle's own content styles (injected later).
        ".nt-app .nt-doc ul.todo-list": { listStyle: "none", paddingLeft: ".2em" },
        ".nt-app .nt-doc .todo-list .todo-list__label > input": {
          WebkitAppearance: "none",
          appearance: "none",
          width: "18px",
          height: "18px",
          borderRadius: "5px",
          border: "1.5px solid var(--nt-border-2)",
          background: "rgb(var(--nt-panel))",
          position: "relative",
          verticalAlign: "-4px",
          marginRight: "10px",
          cursor: "pointer",
          transition: "all .15s cubic-bezier(.4,0,.2,1)",
        },
        // The to-do box is 16px and sits 25px left of its 1px wrapper (CKEditor's own margin): an invisible 44px pad
        // centred on it makes the target 44px without moving anything
        // (NotesEditor forwards a click on the pad to the checkbox).
        ".nt-app .nt-doc .todo-list .todo-list__label > span[contenteditable='false']": { position: "relative" },
        ".nt-app .nt-doc .todo-list .todo-list__label > span[contenteditable='false']::after": { content: '""', position: "absolute", left: "-39px", top: "-10px", width: "44px", height: "44px" },
        ".nt-app .nt-doc .todo-list .todo-list__label > input::before": { display: "none" },
        ".nt-app .nt-doc .todo-list .todo-list__label > input::after": {
          content: '""',
          position: "absolute",
          left: "5.5px",
          top: "2.5px",
          width: "5px",
          height: "9px",
          border: "solid rgb(var(--nt-on-accent))",
          borderWidth: "0 2px 2px 0",
          transform: "rotate(45deg)",
          display: "none",
        },
        ".nt-app .nt-doc .todo-list .todo-list__label > input:checked": {
          background: "rgb(var(--nt-accent))",
          borderColor: "rgb(var(--nt-accent))",
        },
        ".nt-app .nt-doc .todo-list .todo-list__label > input:checked::after": { display: "block" },
        ".nt-app .nt-doc .todo-list .todo-list__label > input:checked ~ .todo-list__label__description": {
          color: "rgb(var(--nt-fg-subtle))",
          textDecoration: "line-through",
        },
      })
    }),
    // ── Taxi (SmartRotom) theme layer ──────────────────────────────────────
    // "Teras Transit": blue structure, yellow money. Scoped to `.tx-app`, real
    // light + dark (the mode comes from the platform picker).
    // The blue ramp is CONSTANT across themes: it encodes structure (pins, the
    // player, the route beam), so it must not shift when the canvas flips. What
    // flips is the canvas, the ink and the translucent surfaces — which are
    // alpha-composited, hence full colours rather than triplets.
    plugin(({ addBase }) => {
      // Structural blue + the ink on a yellow fill — identical in both themes.
      const constant = {
        "--tx-blue-300": "147 197 253", "--tx-blue-400": "96 165 250",
        "--tx-blue-500": "59 130 246", "--tx-blue-600": "37 99 235",
        "--tx-blue-700": "29 78 216", "--tx-blue-ink": "11 28 69",
        "--tx-on-accent": "26 18 5",
        // Money accent. A triplet so soft/glow can derive off it — swap this one
        // var and the whole amber layer follows.
        "--tx-accent": "251 191 36",
        // The far end of every accent fill's gradient: the accent burnt down toward
        // amber-600. Derived, so it tracks the accent instead of being a second hex.
        "--tx-accent-deep": "color-mix(in srgb, rgb(var(--tx-accent)) 72%, #d97706)",
      }
      const dark = {
        "--tx-bg-0": "7 13 32", "--tx-bg-1": "10 19 48", "--tx-field": "6 14 34",
        "--tx-surface": "rgb(150 185 255 / .045)",
        "--tx-surface-2": "rgb(150 185 255 / .08)",
        "--tx-surface-solid": "14 24 56", "--tx-surface-raise": "18 32 71",
        "--tx-line": "rgb(140 175 255 / .13)",
        "--tx-line-2": "rgb(140 175 255 / .26)",
        "--tx-txt": "238 243 255",
        "--tx-txt-2": "rgb(206 222 255 / .74)",
        // Raised from .5: clears 4.5 on every dark surface, still fainter than txt-2.
        "--tx-txt-3": "rgb(170 194 245 / .76)",
        "--tx-accent-soft": "rgb(var(--tx-accent) / .2)",
        "--tx-accent-glow": "rgb(var(--tx-accent) / .42)",
        "--tx-money": "251 191 36",
        "--tx-ok": "52 211 153", "--tx-ok-soft": "rgb(52 211 153 / .16)",
        "--tx-ok-ink": "52 211 153",
        "--tx-no": "251 113 133", "--tx-no-soft": "rgb(251 113 133 / .16)",
        "--tx-warn": "251 146 60", "--tx-warn-soft": "rgb(251 146 60 / .16)",
        "--tx-info": "147 197 253", "--tx-info-soft": "rgb(147 197 253 / .16)",
        "--tx-blue-text": "147 197 253",
        // Event-type inks (taxi deferred EventsPanel): text on the 16% tint of itself.
        "--tx-ev-gym": "196 181 253", "--tx-ev-market": "251 191 36",
        "--tx-ev-raid": "253 164 175", "--tx-ev-social": "103 232 249", "--tx-ev-boss": "249 168 212",
        "--tx-toast-ink": "7 13 32",
        "--tx-focus": "251 191 36",
        "--tx-pin-bg": "rgb(10 22 52 / .86)", "--tx-pin-ink": "255 255 255",
        "--tx-shadow-1": "0 10px 30px rgb(2 8 24 / .5)",
        "--tx-shadow-2": "0 24px 60px rgb(2 8 24 / .6)",
        "--tx-scrim": "rgb(3 8 22 / .62)",
        // The app canvas: a blue dawn top-left, a violet dusk bottom-right.
        "--tx-app-bg":
          "radial-gradient(1100px 640px at 14% -10%, rgb(37 99 235 / .34), transparent 60%)," +
          "radial-gradient(900px 560px at 100% 112%, rgb(168 85 247 / .10), transparent 55%)," +
          "linear-gradient(162deg, #0a1838 0%, #0a1330 48%, #060c1f 100%)",
        // The map field's graticule — a light blue on dark, a deep blue on light.
        "--tx-grid": "130 180 255",
      }
      const light = {
        "--tx-bg-0": "233 237 247", "--tx-bg-1": "255 255 255", "--tx-field": "230 236 248",
        "--tx-surface": "rgb(18 46 110 / .045)",
        "--tx-surface-2": "rgb(18 46 110 / .085)",
        "--tx-surface-solid": "255 255 255", "--tx-surface-raise": "255 255 255",
        "--tx-line": "rgb(20 52 120 / .13)",
        "--tx-line-2": "rgb(20 52 120 / .24)",
        "--tx-txt": "12 26 62",
        // Raised so txt-2 and txt-3 clear 4.5 on the tinted surfaces; txt-3 stays fainter.
        "--tx-txt-2": "rgb(20 42 92 / .86)",
        "--tx-txt-3": "rgb(40 64 118 / .8)",
        "--tx-accent-soft": "rgb(245 158 11 / .18)",
        "--tx-accent-glow": "rgb(245 158 11 / .3)",
        // Amber on white fails contrast, so money darkens to a burnt amber. The
        // accent itself stays bright — it only ever appears as a FILL in light.
        // Deepened again so money as TEXT clears 4.5 on bg-0.
        "--tx-money": "170 78 9",
        // Deepened so white ink on the ok fill clears 4.5 (the toast) and ok as text
        // clears 4.5 on white. Dark theme ok is unchanged.
        "--tx-ok": "4 120 84", "--tx-ok-soft": "rgb(4 120 84 / .12)",
        "--tx-ok-ink": "4 120 84",
        "--tx-no": "225 29 72", "--tx-no-soft": "rgb(225 29 72 / .12)",
        "--tx-warn": "187 63 12", "--tx-warn-soft": "rgb(187 63 12 / .12)",
        "--tx-info": "29 78 216", "--tx-info-soft": "rgb(29 78 216 / .12)",
        "--tx-blue-text": "29 78 216",
        // Event-type inks: deepened so each clears 4.5 on the surface and on its 16% tint.
        "--tx-ev-gym": "76 29 149", "--tx-ev-market": "124 45 6",
        "--tx-ev-raid": "148 16 52", "--tx-ev-social": "8 85 110", "--tx-ev-boss": "145 20 70",
        "--tx-toast-ink": "255 255 255",
        "--tx-focus": "170 78 9",
        "--tx-pin-bg": "rgb(255 255 255 / 1)", "--tx-pin-ink": "12 26 62",
        "--tx-shadow-1": "0 8px 24px rgb(20 40 90 / .1)",
        "--tx-shadow-2": "0 20px 50px rgb(20 40 90 / .16)",
        "--tx-scrim": "rgb(30 50 100 / .34)",
        "--tx-app-bg":
          "radial-gradient(1100px 640px at 12% -12%, rgb(59 130 246 / .16), transparent 60%)," +
          "radial-gradient(900px 560px at 100% 112%, rgb(168 85 247 / .07), transparent 55%)," +
          "linear-gradient(162deg, #eef2fb 0%, #e9edf7 52%, #e3e9f6 100%)",
        "--tx-grid": "40 90 180",
      }
      // The shared SmartRotom map (`smartrotom/_components/map`) paints itself with `--map-*`
      // only, so a host re-themes it by setting these. Taxi's defaults reference its own
      // tokens, which keeps them correct in both themes.
      const mapTheme = {
        "--map-field": "rgb(var(--tx-field))",
        "--map-glow": "radial-gradient(130% 100% at 50% 38%, rgb(var(--tx-blue-700) / 0.22), transparent 70%)",
        "--map-grid-major": "rgb(var(--tx-grid) / .10)",
        "--map-grid-minor": "rgb(var(--tx-grid) / .05)",
        "--map-region-fill": "rgb(var(--tx-blue-500) / 0.10)",
        "--map-region-line": "rgb(var(--tx-blue-400) / 0.28)",
        "--map-chip-bg": "rgb(var(--tx-bg-1) / 0.7)",
        "--map-chip-line": "var(--tx-line)",
        "--map-chip-ink": "var(--tx-txt-2)",
        "--map-chip-hover-bg": "var(--tx-surface-2)",
        "--map-chip-hover-ink": "rgb(var(--tx-txt))",
        "--map-accent": "rgb(var(--tx-accent))",
        "--map-fab-bg": "linear-gradient(140deg, rgb(var(--tx-blue-500)), rgb(var(--tx-blue-700)))",
        "--map-fab-line": "rgb(255 255 255 / .2)",
        "--map-fab-ink": "#fff",
        // The original arbitrary shadow never parsed, so the button has always had none;
        // kept as `none` so Taxi stays pixel-identical.
        "--map-fab-shadow": "none",
        "--map-r-md": "14px",
        "--map-r-sm": "11px",
        "--map-r-fab": "1rem",
        "--map-fs-north": "0.5625rem",
        "--map-fs-chip": "0.6875rem",
      }
      addBase({
        // Every figure in the app is a fare, a coordinate or a distance — they
        // must align in columns, so tabular numerals are on at the root.
        ".tx-app": { ...constant, ...dark, ...mapTheme, colorScheme: "dark", fontVariantNumeric: "tabular-nums" },
        '.tx-app[data-theme="light"]': { ...light, colorScheme: "light" },
        ".tx-app ::selection": { background: "rgb(var(--tx-accent) / .3)" },
        // Scope-root focus rule (amber on the dark canvas, deep amber on light).
        ".tx-app :focus-visible": {
          outline: "2px solid rgb(var(--tx-focus))",
          outlineOffset: "2px",
        },
        ".tx-scroll::-webkit-scrollbar": { width: "8px" },
        ".tx-scroll::-webkit-scrollbar-thumb": { background: "var(--tx-line-2)", borderRadius: "4px" },
        // Horizontal chip rails scroll but must not show a bar.
        ".tx-rail": { scrollbarWidth: "none" },
        ".tx-rail::-webkit-scrollbar": { display: "none" },
      })
    }),
    // ── Arcade (SmartRotom) theme layer ──────────────────────────────────────
    // ── PC (SmartRotom) ───────────────────────────────────────────────────────
    // Dark-only slate console, scoped to `.pc-app`. Four things live here that
    // genuinely cannot be utilities: the palette (the component classes below
    // read it back out of the vars), the frosted-glass panel, the storage slot
    // (a four-layer inset shadow plus six mutually-composable states), and the
    // ten box wallpapers — which MUST be literal classes, because the box theme
    // is data-driven and `theme-${t}` would never compile.
    plugin(({ addBase, addComponents, addVariant }) => {
      // Container variants, never `theme.screens`: a height or raw media entry there
      // kills every min-[]/max-[] variant in the app. `pc` is the .pc-app root, which
      // in game measures 1440 because of the zoom below, so the same rules apply.
      addVariant("pcq-1359", "@container pc (max-width: 1359px)")
      addVariant("pcq-1279", "@container pc (max-width: 1279px)")
      addVariant("pcq-999", "@container pc (max-width: 999px)")
      addVariant("pcq-699", "@container pc (max-width: 699px)")
      // Viewport phone width, for overlays portaled outside `.pc-app` (no container).
      addVariant("pc-phone", "@media (max-width: 699px)")
      // In game only; stack it on a container variant: `pcq-999:pcig:static`.
      addVariant("pcig", ".pc-app.pc-ig &")
      addVariant("pcw-1800", "@container pc (min-width: 1800px)")
      addVariant("pcw-2300", "@container pc (min-width: 2300px)")
      addBase({
        ".pc-app": {
          "--pc-zoom": "1",
          containerType: "inline-size",
          containerName: "pc",
          "--pc-bg": "7 11 22",
          "--pc-bg-1": "11 17 32",
          "--pc-bg-2": "15 23 42",
          "--pc-fg": "238 242 251",
          "--pc-fg-muted": "174 187 212",
          // >= 4.6 on every PC surface, panels included.
          "--pc-fg-subtle": "125 138 165",
          "--pc-accent": "79 155 255",
          "--pc-accent-strong": "47 123 240",
          "--pc-accent-deep": "28 111 239",
          "--pc-accent-deep-2": "21 95 214",
          "--pc-cyan": "56 211 224",
          "--pc-violet": "167 139 250",
          "--pc-green": "56 211 159",
          "--pc-amber": "245 183 64",
          "--pc-rose": "251 113 133",
          "--pc-gold": "252 211 77",
          "--pc-line": "rgb(120 140 175 / .16)",
          "--pc-line-strong": "rgb(130 155 195 / .30)",
          "--pc-panel": "rgb(20 29 48 / .72)",
          "--pc-panel-2": "rgb(30 41 59 / .55)",
          "--pc-panel-solid": "17 26 46",
          colorScheme: "dark",
        },
        // Game: zoom 1 unless the window is big enough that the zoomed box (1440x810 at 1.33)
        // stays >= 1279x700. Anything smaller lays out at 1:1, never as a phone.
        ".pc-app.pc-ig": { "--pc-zoom": "1", zoom: "var(--pc-zoom)" },
        "@media (min-width: 1279px) and (min-height: 700px)": {
          ".pc-app.pc-ig": { "--pc-zoom": "1.33334" },
        },
        ".pc-app ::selection": { background: "rgb(var(--pc-accent) / .35)" },
        ".pc-app :focus-visible": {
          outline: "2px solid rgb(var(--pc-accent))",
          outlineOffset: "2px",
          borderRadius: "4px",
        },
        ".pc-app ::-webkit-scrollbar": { width: "10px", height: "10px" },
        ".pc-app ::-webkit-scrollbar-track": { background: "transparent" },
        ".pc-app ::-webkit-scrollbar-thumb": {
          background: "rgb(120 140 175 / .22)",
          borderRadius: "99px",
          border: "2px solid transparent",
          backgroundClip: "content-box",
        },
        ".pc-app ::-webkit-scrollbar-thumb:hover": { background: "rgb(120 140 175 / .4)", backgroundClip: "content-box" },
      })
      addComponents({
        // The console void: an accent bloom top-right, a violet one bottom-left.
        ".pc-canvas": {
          background:
            "radial-gradient(1200px 700px at 78% -10%, rgb(var(--pc-accent) / .13), transparent 60%)," +
            "radial-gradient(900px 600px at 5% 110%, rgb(var(--pc-violet) / .12), transparent 55%)," +
            "linear-gradient(160deg, rgb(var(--pc-bg-1)), rgb(var(--pc-bg)) 70%)",
        },
        // Every panel in the app. Backdrop-filter is the whole point — the box
        // wallpaper has to bleed through the chrome sitting on top of it.
        ".pc-glass": {
          background: "var(--pc-panel)",
          backdropFilter: "blur(16px) saturate(120%)",
          WebkitBackdropFilter: "blur(16px) saturate(120%)",
          border: "1px solid var(--pc-line)",
        },
        // A storage slot. The states compose (a favourite can also be selected
        // and a drop target), so they are additive classes, not an enum.
        ".pc-slot": {
          position: "relative",
          width: "100%",
          aspectRatio: "1",
          borderRadius: "10px",
          border: "1px solid var(--pc-line)",
          background: "linear-gradient(180deg, rgb(13 20 36 / .5), rgb(9 14 26 / .65))",
          boxShadow: "inset 0 1px 0 rgb(255 255 255 / .04), inset 0 -8px 16px -10px rgb(0 0 0 / .6)",
          transition: "transform .12s cubic-bezier(.22,.61,.36,1), border-color .14s, box-shadow .14s, background .14s",
          cursor: "pointer",
          userSelect: "none",
        },
        ".pc-slot-empty": {
          background: "linear-gradient(180deg, rgb(255 255 255 / .015), rgb(0 0 0 / .12))",
          borderStyle: "dashed",
          borderColor: "rgb(120 140 175 / .18)",
          cursor: "default",
        },
        ".pc-slot:not(.pc-slot-empty):hover": {
          transform: "translateY(-3px)",
          borderColor: "var(--pc-line-strong)",
          boxShadow: "0 12px 22px -12px rgb(0 0 0 / .8), inset 0 1px 0 rgb(255 255 255 / .06)",
          zIndex: "2",
        },
        ".pc-slot-selected": {
          borderColor: "rgb(var(--pc-accent))",
          boxShadow: "0 0 0 1px rgb(var(--pc-accent) / .4), 0 0 24px -2px rgb(var(--pc-accent) / .35)",
        },
        ".pc-slot-multi": {
          borderColor: "rgb(var(--pc-cyan))",
          boxShadow: "0 0 0 1px rgb(var(--pc-cyan)), 0 0 18px -4px rgb(var(--pc-cyan) / .5)",
        },
        ".pc-slot-compare": {
          borderColor: "rgb(var(--pc-violet))",
          boxShadow: "0 0 0 1px rgb(var(--pc-violet))",
        },
        ".pc-slot-drop": {
          borderColor: "rgb(var(--pc-green))",
          borderStyle: "solid",
          boxShadow: "0 0 0 2px rgb(var(--pc-green)), 0 0 22px -2px rgb(var(--pc-green) / .6)",
          background: "rgb(var(--pc-green) / .12)",
        },
        ".pc-slot-dragging": { opacity: ".35" },
        // Pick-place: the Pokemon in hand, where it would land, and the rest of the
        // view stepping back. Flash is the only confirmation of a landed move.
        ".pc-slot-hand": { opacity: ".38", borderStyle: "dashed", borderColor: "rgb(var(--pc-accent))" },
        ".pc-slot-target": {
          cursor: "copy",
          "&:hover": {
            borderColor: "rgb(var(--pc-green))",
            boxShadow: "0 0 0 2px rgb(var(--pc-green) / .45), 0 0 18px -4px rgb(var(--pc-green))",
            transform: "none",
          },
        },
        ".pc-slot-dim": { opacity: ".2", filter: "saturate(.3)" },
        ".pc-slot-ko": { borderColor: "rgb(var(--pc-rose) / .5)" },
        ".pc-slot-ko img": { filter: "grayscale(1) opacity(.55)" },
        ".pc-slot-flash": {
          borderColor: "rgb(var(--pc-green))",
          animation: "pcSlotFlash 1.1s ease-out",
        },
        ".pc-slot-pending": {
          borderColor: "transparent",
          background:
            "linear-gradient(100deg, rgb(255 255 255 / .04) 30%, rgb(255 255 255 / .1) 50%, rgb(255 255 255 / .04) 70%)",
          backgroundSize: "300% 100%",
          animation: "pc-shimmer 1.4s linear infinite",
        },
        // The box's name plate between the arrows.
        ".pc-plate": {
          display: "flex",
          alignItems: "center",
          gap: "10px",
          minWidth: "0",
          padding: "5px 16px 5px 5px",
          borderRadius: "12px",
          background: "rgb(7 11 22 / .66)",
          border: "1px solid var(--pc-plate-edge, var(--pc-line-strong))",
          boxShadow: "inset 0 -2px 0 var(--pc-plate-edge, transparent), 0 8px 20px -12px rgb(0 0 0 / .8)",
        },
        // The favourite ring is a pseudo-element so it layers under the sprite
        // without a wrapper and without eating pointer events.
        ".pc-slot-fav::before": {
          content: '""',
          position: "absolute",
          inset: "-1px",
          borderRadius: "inherit",
          boxShadow: "inset 0 0 14px -2px rgb(var(--pc-gold) / .55)",
          pointerEvents: "none",
        },
        // ── Box wallpapers ────────────────────────────────────────────────────
        // Ten named gradients + a shared dot screen and vignette. Literal classes
        // on purpose: the theme is a data value, so it is mapped to a full class
        // name in `_utils/boxThemes.ts` — never interpolated.
        ".pc-wp": { position: "absolute", inset: "0", opacity: ".9" },
        ".pc-wp::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          background:
            "radial-gradient(120% 80% at 50% 0%, rgb(255 255 255 / .05), transparent 60%)," +
            "linear-gradient(180deg, transparent, rgb(var(--pc-bg) / .55))",
        },
        ".pc-wp-dots": {
          backgroundImage: "radial-gradient(rgb(255 255 255 / .06) 1px, transparent 1.4px)",
          backgroundSize: "18px 18px",
        },
        ".pc-wp-classic": { background: "linear-gradient(160deg,#1b2742,#0e1626)" },
        ".pc-wp-forest": { background: "linear-gradient(160deg,#143226,#0c1b16)" },
        ".pc-wp-ocean": { background: "linear-gradient(160deg,#10314a,#0a1a2c)" },
        ".pc-wp-volcano": { background: "linear-gradient(160deg,#3a1b1b,#1c0f12)" },
        ".pc-wp-space": { background: "linear-gradient(160deg,#241845,#0d0a1e)" },
        ".pc-wp-meadow": { background: "linear-gradient(160deg,#2a3318,#12180c)" },
        ".pc-wp-dusk": { background: "linear-gradient(160deg,#3a234a,#171026)" },
        ".pc-wp-cave": { background: "linear-gradient(160deg,#222733,#0e1118)" },
        ".pc-wp-rainbow": { background: "linear-gradient(125deg,#3a1d3f,#1c2748 45%,#123333)" },
        ".pc-wp-sakura": { background: "linear-gradient(160deg,#3d2336,#1d1320)" },
        // The boot screen's CRT sweep — a pseudo-element, so not a utility.
        ".pc-boot-scan": {
          position: "absolute",
          inset: "0",
          pointerEvents: "none",
          background: "repeating-linear-gradient(0deg, rgb(255 255 255 / .022) 0 1px, transparent 1px 3px)",
          opacity: ".55",
        },
        ".pc-boot-scan::after": {
          content: '""',
          position: "absolute",
          left: "0",
          right: "0",
          top: "-45%",
          height: "45%",
          background: "linear-gradient(180deg, transparent, rgb(var(--pc-accent) / .10), transparent)",
          animation: "pcBootSweep 2.6s cubic-bezier(.22,.61,.36,1) infinite",
        },
      })
    }),
    // POKÉDEX (SmartRotom) — scope root. Declares the band variables, the two
    // focus rings and every class that cannot be a utility: the eyes mark, the
    // radar stage, corner brackets, the Inicio tile and the colour-role classes.
    // Loops animate transform or opacity only; one reduced-motion block turns
    // them off, and .is-paused (set while the tab is hidden) stops them.
    plugin(({ addBase, addComponents, addVariant }) => {
      addVariant("pk-compact", "@media (max-width: 1179.98px), (max-height: 560px)")
      addVariant("pk-phone", "@media (max-width: 639.98px)")
      // Under 360 px the band's 9 buttons would not fit: they go from 32 to 28 px wide (WCAG 2.5.8 floor is 24).
      addVariant("pk-tiny", "@media (max-width: 359.98px)")
      addBase({
        ".pk-app": {
          "--pk-band": "249 115 22",
          "--pk-band-ink": "26 15 6",
          "--pk-band-ink2": "58 32 17",
          "--pk-key": "26 15 6",
          "--pk-key-ink": "253 186 116",
          "--pk-band-ring": "26 15 6",
          // Content accent (selection, links, primary, eyes glyph, focus ring): the Rotom orange scale.
          "--pk-p-50": "255 247 237",
          "--pk-p-100": "255 237 213",
          "--pk-p-200": "254 215 170",
          "--pk-p-300": "253 186 116",
          "--pk-p-400": "251 146 60",
          "--pk-p-500": "249 115 22",
          "--pk-p-600": "234 88 12",
          "--pk-p-700": "194 65 12",
          "--pk-p-800": "154 52 18",
          "--pk-p-900": "124 45 18",
          "--pk-p-ink": "26 15 6",
          "--pk-band-edge": "52 211 168",
          "--pk-band-edge-a": "0",
        },
        // Aspecto: one data attribute on the root swaps the band, the lit key and the band ring.
        // Pairs measured from the hex values (4.5:1 text, 3:1 marks): rojo = #c6164a band (hue 342, in the accent's rose family; white ink 5.81, band vs screen #0e0c0b 3.36, vs #161312 3.18),
        // #1a0505 key (3.39 against the band); grafito = #0c1219 band, mint ink, #13806a key.
        ".pk-app[data-look=rojo]": {
          "--pk-band": "198 22 74",
          "--pk-band-ink": "255 255 255",
          "--pk-band-ink2": "255 241 241",
          "--pk-key": "26 5 5",
          "--pk-key-ink": "254 202 202",
          "--pk-band-ring": "255 255 255",
          // The content accent is a rose (hue 344), not the Fire type's red (hue 0): a link or a
          // selection in this look must never read as a Fire chip. Measured on the lightest panel
          // (#292421): p300 text 7.96, p400 mark 5.78, p500 fill 4.24; ink #1a0505 on p500 5.43.
          "--pk-p-50": "255 241 244",
          "--pk-p-100": "255 224 232",
          "--pk-p-200": "254 197 211",
          "--pk-p-300": "253 160 184",
          "--pk-p-400": "251 113 150",
          "--pk-p-500": "244 63 114",
          "--pk-p-600": "225 29 90",
          "--pk-p-700": "190 18 72",
          "--pk-p-800": "157 18 64",
          "--pk-p-900": "127 18 56",
          "--pk-p-ink": "26 5 5",
          "--pk-accent": "#fb7196",
          "--pk-accent-2": "#fb7196",
          "--pk-accent-fill": "#f43f72",
          "--pk-accent-ui": "#fb7196",
          "--pk-accent-text": "#fda0b8",
          "--pk-on-accent": "#1a0505",
          "--pk-look-num": "#fda0b8",
        },
        ".pk-app[data-look=grafito]": {
          "--pk-band": "12 18 25",
          "--pk-band-ink": "95 240 200",
          "--pk-band-ink2": "159 217 199",
          // The lit key is a mint-tinted green (#13806a): ink 4.74, 3.87 against the band, eyes 4.58.
          "--pk-key": "19 128 106",
          "--pk-key-ink": "242 255 251",
          "--pk-band-ring": "95 240 200",
          "--pk-p-50": "240 253 250",
          "--pk-p-100": "204 251 241",
          "--pk-p-200": "167 243 208",
          "--pk-p-300": "95 240 200",
          "--pk-p-400": "52 211 168",
          "--pk-p-500": "45 212 191",
          "--pk-p-600": "20 184 166",
          "--pk-p-700": "15 118 110",
          "--pk-p-800": "17 94 89",
          "--pk-p-900": "19 78 74",
          "--pk-p-ink": "4 20 15",
          "--pk-accent": "#34d3a8",
          "--pk-accent-2": "#34d3a8",
          "--pk-accent-fill": "#2dd4bf",
          "--pk-accent-ui": "#34d3a8",
          "--pk-accent-text": "#5ff0c8",
          "--pk-on-accent": "#04140f",
          "--pk-look-num": "#5ff0c8",
          "--pk-band-edge-a": "1",
        },
        ".pk-app :focus-visible": {
          outline: "2px solid rgb(var(--pk-p-300))",
          outlineOffset: "2px",
        },
        ".pk-band :focus-visible": {
          outline: "2px solid rgb(var(--pk-band-ring))",
          outlineOffset: "2px",
        },
      })
      addComponents({
        "@keyframes pk-eyes-blink": {
          "0%, 100%": { transform: "scaleY(1)" },
          "50%": { transform: "scaleY(.12)" },
        },
        "@keyframes pk-nb-new": {
          "0%, 45%": { opacity: "1" },
          "100%": { opacity: "0" },
        },
        "@keyframes pk-nb-spin": { to: { transform: "rotate(360deg)" } },
        "@keyframes pk-radar-sweep": { to: { transform: "rotate(360deg)" } },

        // Eyes mark: a dark rounded square with two light eyes.
        ".pk-eyes": {
          position: "relative",
          flex: "none",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "3px",
          width: "24px",
          height: "24px",
          borderRadius: "7px",
          background: "rgb(var(--pk-key))",
        },
        ".pk-eyes i": {
          position: "relative",
          display: "block",
          width: "6px",
          height: "9px",
          borderRadius: "50%",
          background: "#fff7ee",
        },
        ".pk-eyes i::after": {
          content: '""',
          position: "absolute",
          left: "50%",
          top: "50%",
          width: "3px",
          height: "4px",
          margin: "-2px 0 0 -1.5px",
          borderRadius: "50%",
          background: "#1a0f06",
        },
        ".pk-eyes i:first-child": { rotate: "8deg" },
        ".pk-eyes i:last-child": { rotate: "-8deg" },
        ".pk-eyes.is-wide i": { width: "7px", height: "12px" },
        ".pk-eyes.is-shut i": { height: "2px", borderRadius: "1px", rotate: "none" },
        ".pk-eyes.is-shut i::after": { content: "none" },
        ".pk-eyes.is-blink i": { animation: "pk-eyes-blink 120ms linear 1" },
        // The same eyes, small, in the lighter accent (filled orange stays on the band and the primary action): the voice line, the banner, the following glyph.
        ".pk-eyes-sm": { width: "18px", height: "18px", borderRadius: "5px", gap: "2px", background: "rgb(var(--pk-p-300))" },
        ".pk-eyes-sm i": { width: "4px", height: "7px", background: "rgb(var(--pk-p-ink))" },
        ".pk-eyes-sm i::after": { content: "none" },
        ".pk-eyes-sm.is-wide i": { width: "5px", height: "9px" },
        ".pk-eyes-sm.is-shut i": { height: "2px" },

        // Radar stage behind the panel's sprite. --pk-ac is the type colour the panel sets.
        ".pk-radar": {
          position: "absolute",
          left: "50%",
          top: "50%",
          width: "560px",
          height: "560px",
          margin: "-280px 0 0 -280px",
          borderRadius: "50%",
          pointerEvents: "none",
          background:
            "repeating-radial-gradient(circle, transparent 0 45px, color-mix(in srgb, var(--pk-ac, #fb923c) 34%, transparent) 45px 46px)",
        },
        ".pk-radar::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          borderRadius: "50%",
          background:
            "conic-gradient(from 0deg, transparent 0 300deg, color-mix(in srgb, var(--pk-ac, #fb923c) 38%, transparent) 360deg)",
          animation: "pk-radar-sweep 5s linear infinite",
        },
        ".pk-radar::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          opacity: ".7",
          background:
            "linear-gradient(#433a33, #433a33) 50% 0 / 1px 100% no-repeat, linear-gradient(#433a33, #433a33) 0 50% / 100% 1px no-repeat",
        },
        // Four corner brackets on one pseudo layer.
        ".pk-brk": { position: "relative" },
        ".pk-brk::before": {
          content: '""',
          position: "absolute",
          inset: "8px",
          pointerEvents: "none",
          opacity: ".8",
          color: "var(--pk-ac-ui, rgb(var(--pk-p-300)))",
          background: [
            "linear-gradient(currentColor, currentColor) 0 0 / 14px 2px",
            "linear-gradient(currentColor, currentColor) 0 0 / 2px 14px",
            "linear-gradient(currentColor, currentColor) 100% 0 / 14px 2px",
            "linear-gradient(currentColor, currentColor) 100% 0 / 2px 14px",
            "linear-gradient(currentColor, currentColor) 0 100% / 14px 2px",
            "linear-gradient(currentColor, currentColor) 0 100% / 2px 14px",
            "linear-gradient(currentColor, currentColor) 100% 100% / 14px 2px",
            "linear-gradient(currentColor, currentColor) 100% 100% / 2px 14px",
          ].join(", "),
          backgroundRepeat: "no-repeat",
        },

        // Inicio tile. Selected = inset ring; new = dashed outline on its own layer;
        // following = the glyph slot. Shapes, not colours, tell the states apart.
        ".pk-nb-tile": {
          "--tf": "#161312",
          position: "relative",
          flex: "none",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
          width: "var(--ts)",
          height: "var(--th)",
          padding: "4px",
          border: "0",
          borderRadius: "6px",
          background: "var(--tf)",
        },
        ".pk-nb-tile:hover": { "--tf": "#1e1a18" },
        ".pk-nb-tile.is-sel": { "--tf": "#292421", boxShadow: "inset 0 0 0 3px rgb(var(--pk-p-400))" },
        ".pk-nb-tile.is-new::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          borderRadius: "6px",
          outline: "2px dashed rgb(var(--pk-p-300))",
          outlineOffset: "1px",
          pointerEvents: "none",
          animation: "pk-nb-new 2s ease-out 1 forwards",
        },
        ".pk-nb-tile.is-un .pk-nb-name": { fontFamily: '"IBM Plex Mono", ui-monospace, monospace', color: "#978b81" },
        ".pk-nb-tile .pk-nb-mk": {
          position: "absolute",
          left: "5px",
          top: "5px",
          zIndex: "2",
          width: "12px",
          height: "12px",
          boxSizing: "border-box",
          borderRadius: "50%",
          boxShadow: "0 0 0 2px var(--tf)",
        },
        ".pk-nb-tile.is-sel.is-un .pk-nb-mk": { borderColor: "#6a7f91" },
        ".pk-nb-tile.is-xs .pk-nb-mk": { left: "3px", top: "3px", width: "10px", height: "10px", boxShadow: "0 0 0 1px var(--tf)" },
        ".pk-nb-tile .pk-nb-fol": { position: "absolute", right: "3px", top: "3px", zIndex: "2", width: "14px", height: "14px" },
        ".pk-nb-tile.is-xs .pk-nb-fol": { width: "12px", height: "12px" },
        ".pk-nb-tile .pk-nb-newtag": {
          display: "none",
          position: "absolute",
          left: "2px",
          right: "2px",
          bottom: "2px",
          borderRadius: "3px",
          background: "rgb(var(--pk-p-300))",
          color: "rgb(var(--pk-p-ink))",
          textAlign: "center",
          fontSize: "12px",
          fontWeight: "600",
          lineHeight: "14px",
          fontStyle: "normal",
        },
        // An old reading: the art fades, the words and marks keep their contrast.
        // Static skeleton: no pulse, no sweep.
        ".pk-sk": { background: "#1e1a18", borderRadius: "6px" },
        // Refresh icon while a read is in flight.
        ".pk-spin": { animation: "pk-nb-spin .9s linear infinite" },

        // Colour roles (DD-24): one filled primary per screen, links underline on hover and focus.
        ".pk-primary": { background: "rgb(var(--pk-p-500))", color: "rgb(var(--pk-p-ink))" },
        ".pk-primary:hover": { background: "rgb(var(--pk-p-400))" },
        ".pk-link": { color: "rgb(var(--pk-p-300))", textUnderlineOffset: "3px" },
        // The band's bottom edge where the band is as dark as the screen (Grafito): a 1px inset line, no layout change.
        ".pk-screen": { boxShadow: "inset 0 1px 0 rgb(var(--pk-band-edge) / var(--pk-band-edge-a, 0))" },
        ".pk-link:hover, .pk-link:focus-visible": { textDecoration: "underline" },

        // Loops stop while the tab is hidden.
        ".pk-app.is-paused, .pk-app.is-paused *, .pk-app.is-paused *::before, .pk-app.is-paused *::after": {
          animationPlayState: "paused",
        },

        "@media (max-width: 1179.98px), (max-height: 560px)": {
          ".pk-eyes": { width: "20px", height: "20px", borderRadius: "6px", gap: "2px" },
          ".pk-eyes i": { width: "5px", height: "8px" },
          ".pk-eyes.is-wide i": { width: "6px", height: "10px" },
          ".pk-eyes.is-shut i": { height: "2px" },
          ".pk-eyes-sm": { width: "16px", height: "16px" },
          ".pk-eyes-sm i": { width: "3.5px", height: "6px" },
          ".pk-eyes-sm.is-wide i": { width: "4px", height: "8px" },
        },
        "@media (prefers-reduced-motion: reduce)": {
          ".pk-eyes.is-blink i": { animation: "none" },
          ".pk-radar::before": { animation: "none" },
          ".pk-spin": { animation: "none" },
          ".pk-nb-tile.is-new::after": { animation: "none", opacity: "1" },
          ".pk-nb-tile .pk-nb-newtag": { display: "block" },
        },
      })
    }),
    // Dark-only synthwave, scoped to `.ar-app`. Two things live here that cannot
    // be utilities: the palette (the effect classes below read it back out of the
    // vars) and the CRT layer — scanlines, vignette and the horizon grid are all
    // pseudo-elements with masks, which Tailwind cannot express.
    //
    // `data-scanlines` and `data-motion` on the `.ar-app` root are the two knobs
    // the in-app Ajustes screen writes; both degrade to the design's defaults
    // when absent. OS-level `prefers-reduced-motion` is handled separately, per
    // element, with `motion-reduce:animate-none`.
    plugin(({ addBase, addComponents }) => {
      addBase({
        ".ar-app": {
          "--ar-bg": "5 2 17",
          "--ar-void": "6 3 26",
          "--ar-void-2": "12 7 40",
          "--ar-void-3": "26 14 61",
          "--ar-ink": "238 240 255",
          "--ar-ink-dim": "188 185 220",
          "--ar-ink-muted": "139 133 173",
          "--ar-magenta": "255 46 147",
          "--ar-magenta-2": "255 109 191",
          "--ar-cyan": "0 229 255",
          "--ar-cyan-2": "121 242 255",
          "--ar-violet": "168 85 255",
          "--ar-violet-2": "199 155 255",
          "--ar-amber": "255 184 69",
          "--ar-lime": "122 248 202",
          "--ar-danger": "255 85 99",
          // Bottom stops of the filled-button gradients, lifted until the dark
          // ink (--ar-on-accent) reaches 4.5:1. Used by Button accent / bad.
          "--ar-magenta-3": "206 57 144",
          "--ar-danger-3": "195 80 90",
          "--ar-on-accent": "5 2 17",
          "--ar-line": "rgb(255 255 255 / .07)",
          "--ar-line-strong": "rgb(255 255 255 / .16)",
          "--ar-panel": "rgb(16 9 42 / .72)",
          "--ar-panel-2": "rgb(8 4 24 / .85)",
          // Scanline opacity — retuned by `data-scanlines`.
          "--ar-scan": ".045",
          colorScheme: "dark",
        },
        '.ar-app[data-scanlines="off"]': { "--ar-scan": "0" },
        '.ar-app[data-scanlines="strong"]': { "--ar-scan": ".1" },
        // The in-app "reducir motion" switch. Kills animation only — transitions
        // still run, so the loot reel still travels, it just does not shimmer.
        '.ar-app[data-motion="off"] *, .ar-app[data-motion="off"] *::before, .ar-app[data-motion="off"] *::after':
          { animation: "none !important" },
        ".ar-app ::selection": { background: "rgb(var(--ar-magenta) / .35)" },
        // Square focus ring: no border-radius, so rounded kit controls keep their shape.
        ".ar-app :focus-visible": {
          outline: "2px solid rgb(var(--ar-cyan))",
          outlineOffset: "2px",
        },
      })
      addComponents({
        // The workspace canvas: two neon bloom pools over a violet gradient.
        ".ar-canvas": {
          background:
            "radial-gradient(1200px 600px at 80% -10%, rgb(var(--ar-violet) / .18), transparent 60%)," +
            "radial-gradient(900px 500px at -10% 110%, rgb(var(--ar-magenta) / .16), transparent 60%)," +
            "linear-gradient(180deg, rgb(var(--ar-bg)) 0%, rgb(12 5 36) 100%)",
        },
        // CRT scanline overlay. The host must be positioned; every panel in the
        // system already is.
        ".ar-scanlines": { position: "relative" },
        ".ar-scanlines::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          // Follows the host's corners on its own, so the host does not need
          // `overflow-hidden` just to keep the overlay off its rounded edges —
          // which is what lets a panel opt out of clipping and let a dropdown
          // escape it (see `Panel`'s `clip` prop).
          borderRadius: "inherit",
          backgroundImage:
            "repeating-linear-gradient(to bottom, rgb(255 255 255 / var(--ar-scan)) 0 1px, transparent 1px 3px)",
          mixBlendMode: "overlay",
          pointerEvents: "none",
          zIndex: "5",
        },
        ".ar-vignette::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          pointerEvents: "none",
          background: "radial-gradient(120% 90% at 50% 40%, transparent 55%, rgb(0 0 0 / .55) 100%)",
          zIndex: "6",
        },
        // The synthwave road: a magenta→cyan sheet raked back in perspective and
        // masked into a grid. `mask-composite` intersects the three masks — the
        // fade, the horizontal rules and the vertical rules — so only the lines
        // that survive all three are painted.
        ".ar-horizon": {
          position: "absolute",
          inset: "0",
          overflow: "hidden",
          pointerEvents: "none",
        },
        ".ar-horizon::before": {
          content: '""',
          position: "absolute",
          left: "50%",
          top: "55%",
          width: "200%",
          height: "80%",
          background:
            "linear-gradient(to bottom, rgb(var(--ar-magenta) / 0) 0%, rgb(var(--ar-magenta) / .5) 50%, rgb(var(--ar-cyan) / .55) 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent 0%, black 35%)," +
            "repeating-linear-gradient(to bottom, black 0 1px, transparent 1px 28px)," +
            "repeating-linear-gradient(89deg, black 0 1px, transparent 1px 60px)",
          maskImage:
            "linear-gradient(to bottom, transparent 0%, black 35%)," +
            "repeating-linear-gradient(to bottom, black 0 1px, transparent 1px 28px)," +
            "repeating-linear-gradient(89deg, black 0 1px, transparent 1px 60px)",
          WebkitMaskComposite: "source-in",
          maskComposite: "intersect",
          transformOrigin: "50% 0%",
          transform: "translate(-50%, 0) perspective(600px) rotateX(62deg)",
          opacity: ".35",
        },
        // The horizon line itself.
        ".ar-horizon::after": {
          content: '""',
          position: "absolute",
          left: "0",
          right: "0",
          top: "53%",
          height: "1px",
          background: "linear-gradient(to right, transparent, rgb(var(--ar-cyan)), transparent)",
          opacity: ".55",
          boxShadow: "0 0 20px rgb(var(--ar-cyan)), 0 0 60px rgb(var(--ar-cyan) / .4)",
        },
        // Chromatic aberration — a badly-converged CRT gun.
        ".ar-chrom": {
          textShadow: "1px 0 0 rgb(var(--ar-magenta) / .55), -1px 0 0 rgb(var(--ar-cyan) / .55)",
        },
        ".ar-glow-cyan": {
          textShadow: "0 0 8px rgb(var(--ar-cyan) / .6), 0 0 22px rgb(var(--ar-cyan) / .25)",
        },
        ".ar-glow-magenta": {
          textShadow: "0 0 8px rgb(var(--ar-magenta) / .7), 0 0 22px rgb(var(--ar-magenta) / .3)",
        },
        ".ar-glow-amber": {
          textShadow: "0 0 6px rgb(var(--ar-amber) / .7), 0 0 18px rgb(var(--ar-amber) / .3)",
        },
        // Marquee wordmark: the gradient is clipped to the glyphs and swept.
        ".ar-marquee-text": {
          background:
            "linear-gradient(90deg, rgb(var(--ar-cyan)) 0%, rgb(var(--ar-magenta)) 25%, rgb(var(--ar-amber)) 50%, rgb(var(--ar-magenta)) 75%, rgb(var(--ar-cyan)) 100%)",
          backgroundSize: "200% auto",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          animation: "ar-marquee 6s linear infinite",
        },
        // The one OS-level reduced-motion rule for the arcade: every animation off,
        // every transition instant, pseudo-elements included.
        "@media (prefers-reduced-motion: reduce)": {
          ".ar-app *, .ar-app *::before, .ar-app *::after, .ar-marquee-text": {
            animation: "none !important",
            transitionDuration: "0s !important",
          },
        },
        // Cabinet-button press feel, shared by every control in the system.
        ".ar-lift": { transition: "transform .15s ease, box-shadow .2s ease, filter .2s ease" },
        ".ar-lift:hover": { transform: "translateY(-1px)" },
        ".ar-lift:active": { transform: "translateY(1px)" },
        ".ar-skeleton": {
          background:
            "linear-gradient(90deg, rgb(255 255 255 / .04) 25%, rgb(255 255 255 / .1) 37%, rgb(255 255 255 / .04) 63%)",
          backgroundSize: "200% 100%",
          animation: "ar-skeleton 1.4s ease-in-out infinite",
          borderRadius: "8px",
        },
        // Marquee bulbs: a row of amber lamps that chase (animation: ar-chase).
        ".ar-bulbs": {
          position: "relative",
          height: "14px",
          background: "radial-gradient(circle, rgb(var(--ar-amber)) 0 2.5px, transparent 3.5px) 0 50% / 22px 14px repeat-x",
          filter: "drop-shadow(0 0 4px rgb(var(--ar-amber)))",
          animation: "ar-chase 1s steps(2) infinite",
        },
        // CRT glass for a cabinet screen: tinted radial, dark bezel line, inner shadow
        // and scanlines. The host sets --ar-c (rgb triplet) for its accent.
        ".ar-crt": {
          position: "relative",
          overflow: "hidden",
          border: "2px solid #05020f",
          background:
            "radial-gradient(circle at 50% 40%, rgb(var(--ar-c, var(--ar-cyan)) / .24), #05020f 78%)",
          boxShadow: "inset 0 0 26px #000",
        },
        ".ar-crt::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          backgroundImage:
            "repeating-linear-gradient(to bottom, rgb(255 255 255 / var(--ar-scan)) 0 1px, transparent 1px 3px)",
          mixBlendMode: "overlay",
          pointerEvents: "none",
          zIndex: "2",
        },
        // The cabinet body around a screen.
        ".ar-bezel": {
          border: "2px solid #3a2380",
          background: "linear-gradient(180deg, #241353, #150a38)",
        },
        // The control panel under a game's screen: the deck the player's buttons sit on.
        ".ar-cpanel": {
          border: "2px solid #3a2380",
          background: "linear-gradient(180deg, #2d1868, #1a0d44)",
          boxShadow: "inset 0 1px 0 rgb(255 255 255 / .12), inset 0 -2px 0 rgb(0 0 0 / .35)",
        },
        // Nav rail and HUD backgrounds (opaque enough for text contrast).
        ".ar-rail-bg": {
          background: "linear-gradient(180deg, rgb(12 6 38 / .75), rgb(6 3 20 / .75))",
          borderColor: "var(--ar-line)",
        },
        ".ar-hud-bg": {
          background: "linear-gradient(180deg, rgb(20 10 52 / .94), rgb(8 4 24 / .94))",
          borderBottom: "1px solid var(--ar-line)",
          boxShadow: "0 6px 24px rgb(0 0 0 / .35)",
        },
        ".ar-scroll": {
          scrollbarWidth: "thin",
          scrollbarColor: "rgb(var(--ar-violet) / .35) transparent",
        },
        ".ar-scroll::-webkit-scrollbar": { width: "10px", height: "10px" },
        ".ar-scroll::-webkit-scrollbar-track": { background: "transparent" },
        ".ar-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--ar-violet) / .25)",
          borderRadius: "8px",
        },
        ".ar-scroll::-webkit-scrollbar-thumb:hover": { background: "rgb(var(--ar-violet) / .45)" },
      })
    }),
    // ══════════════════════════════════════════════════════════════════════
    // MISIONES (SmartRotom) — `.ms-app` base layer + the material classes.
    // Everything here is a texture Tailwind cannot express as utilities: the
    // cork board, the wooden frame, the parchment (stacked radial-gradients +
    // an SVG turbulence grain + burned corners), the desk and the wax stamp.
    // These are MATERIALS, not components — the components themselves are
    // Tailwind on JSX in misiones/_components.
    // ══════════════════════════════════════════════════════════════════════
    plugin(({ addBase, addComponents, theme }) => {
      // Misiones v2 textures: three self-hosted PNGs under /boffmedia/img/misiones.
      const TEX = "/boffmedia/img/misiones/textures"
      const PAP = `url('${TEX}/pergamino.png')`
      const CORK = `url('${TEX}/corcho.png')`
      const WOOD = `url('${TEX}/madera.png')`
      // Parchment layer shared by every paper body: a tint over the texture.
      const sheet = (tint: string) => `${tint}, #F3E6C4 ${PAP} 0 0/384px 384px`
      // A pin/nail head.
      const IRON = "radial-gradient(circle at 35% 30%, #EEEAE0, #8C867A 45%, #322E28)"

      addBase({
        // Pergamino — the one palette. The `ms.*` colour keys read these vars.
        ".ms-app": {
          "--ms-board-3": "56 32 12",
          "--ms-paper-1": "243 226 177",
          "--ms-paper-2": "231 208 148",
          "--ms-paper-3": "212 182 115",
          "--ms-paper-edge": "138 94 46",
          "--ms-ink-1": "42 26 10",
          "--ms-ink-2": "74 52 28",
          // ink-3 is text on paper-2/paper-3 (>= 4.5).
          "--ms-ink-3": "86 59 34",
          "--ms-gold-1": "245 215 133",
          "--ms-gold-2": "214 161 63",
          "--ms-gold-3": "162 108 26",
          "--ms-gold-4": "107 68 15",
          "--ms-seal-active": "200 144 38", // gold wax
          "--ms-seal-available": "179 65 26", // red wax
          "--ms-seal-completed": "107 20 16", // dark red wax
          "--ms-seal-failed": "42 42 42", // black wax
          "--ms-seal-locked": "90 70 50", // brown wax
          colorScheme: "dark",
          color: "rgb(var(--ms-ink-1))",
        },
      })

      addComponents({
        // Paper titles speak the board's own voice, not the shell's display font that globals.css
        // sets on every heading. First in the block and at equal specificity to `.ms-lab`,
        // `.ms-eti` and the rest, so any class that names a family later in this layer still wins,
        // and so do Tailwind utilities (`font-ms-sign`), which come after the components layer.
        ".ms-app :where(h1, h2, h3, h4, h5, h6)": { fontFamily: "inherit" },
        // ── Focus: one ring on every surface — 2px ink outline, 2px offset and a
        // gold halo, so it reads on parchment, cork and wood alike. Clip-path and
        // mask live on inner bodies, never on a focusable element.
        ".ms-app :focus-visible": {
          outline: "2px solid #24170C",
          outlineOffset: "2px",
          boxShadow: "0 0 0 5px #F5D785",
        },
        // ── Parchment (pergamino.png under a light tint) ───────────────────
        ".ms-paper": {
          position: "relative",
          background: sheet("linear-gradient(180deg, rgba(255,250,232,.28), rgba(214,186,128,.3))"),
          color: "rgb(var(--ms-ink-1))",
          borderRadius: "2px",
          boxShadow:
            "inset 0 0 0 1px rgba(120,82,38,.45), inset 0 0 26px rgba(150,104,48,.14)," +
            "0 1px 1px rgba(20,10,0,.5), 0 5px 8px -2px rgba(20,10,0,.45), 0 16px 22px -14px rgba(20,10,0,.6)",
        },
        // ── Cork board panel (holds the papers); ::after is the lantern light ─
        ".ms-cork": {
          position: "relative",
          backgroundColor: "#8E6034",
          backgroundImage: CORK,
          backgroundSize: "512px 512px",
        },
        ".ms-cork::after": {
          content: '""',
          position: "absolute",
          inset: "14px",
          pointerEvents: "none",
          background: "radial-gradient(ellipse 62% 78% at 10% -6%, rgba(255,196,104,.2), rgba(255,196,104,0) 70%)",
          animation: theme("animation.ms-luz"),
        },
        // ── Wooden plank frame (the side rail, the mobile bar) ─────────────
        ".ms-wood": {
          backgroundColor: "#3A2110",
          backgroundImage: WOOD,
          backgroundSize: "432px 768px",
          color: "rgb(var(--ms-gold-1))",
        },
        // ── Wooden frame around the cork board (wraps .ms-cork): madera.png as the
        // moulding, the shadows of the frame falling on the cork as ::after.
        ".ms-board-frame": {
          position: "relative",
          padding: "14px",
          backgroundColor: "#3B2211",
          backgroundImage: WOOD,
          backgroundSize: "432px 768px",
          boxShadow: "inset 1px 1px 0 rgba(255,220,170,.22), inset 0 0 0 1px #0C0603, inset 0 0 0 2px rgba(255,220,170,.14)",
        },
        ".ms-board-frame::after": {
          content: '""',
          position: "absolute",
          inset: "14px",
          pointerEvents: "none",
          boxShadow:
            "0 0 0 1px #0C0603, inset 0 30px 34px -20px rgba(0,0,0,.6), inset 26px 0 30px -22px rgba(0,0,0,.4)," +
            "inset -20px 0 30px -24px rgba(0,0,0,.3), inset 0 -22px 30px -24px rgba(0,0,0,.35)",
        },
        // ══ Misiones v2 · the board kit (SL1) ═══════════════════════════════
        // Ported from the approved boards. Rect papers lift with box-shadow;
        // drop-shadow is kept for cut shapes only (strip, envelope flap,
        // hanging tag, clip). Loops carry `.ms-loop` and pause off-screen.
        ".ms-loop[data-ms-off], .ms-loop[data-ms-off]::before, .ms-loop[data-ms-off]::after, .ms-app[data-ms-hidden] .ms-loop, .ms-app[data-ms-hidden] .ms-loop::before, .ms-app[data-ms-hidden] .ms-loop::after, .ms-app[data-ms-hidden] .ms-cork::after": {
          animationPlayState: "paused",
        },
        "@keyframes ms-luz": theme("keyframes.ms-luz"),
        "@keyframes ms-mece": theme("keyframes.ms-mece"),
        "@keyframes ms-cae": theme("keyframes.ms-cae"),
        "@keyframes ms-sello-cae": theme("keyframes.ms-sello-cae"),
        "@keyframes ms-tiembla": theme("keyframes.ms-tiembla"),
        // Papers fall onto the board once, staggered.
        ".ms-cae > *": { animation: theme("animation.ms-cae") },
        ".ms-cae > *:nth-child(2n)": { animationDelay: ".07s" },
        ".ms-cae > *:nth-child(3n)": { animationDelay: ".14s" },
        ".ms-cae > *:nth-child(5n)": { animationDelay: ".21s" },
        // ── Type ───────────────────────────────────────────────────────────
        ".ms-hand-note": {
          fontFamily: "Caveat, 'Segoe Print', cursive",
          fontWeight: "600",
          fontSize: "20px",
          lineHeight: "1.05",
          color: "#26264F",
        },
        ".ms-typed": {
          fontFamily: "'Special Elite', 'Courier New', monospace",
          fontSize: "13.5px",
          lineHeight: "1.32",
          color: "#24170C",
        },
        // Section heading inside a paper: printer's italic, not small caps.
        ".ms-eti": {
          fontStyle: "italic",
          fontSize: "15px",
          fontWeight: "600",
          lineHeight: "1.2",
          letterSpacing: "0",
          textTransform: "none",
          color: "#6F5638",
        },
        ".ms-lab": {
          fontFamily: "Cinzel, serif",
          fontSize: "12px",
          fontWeight: "700",
          letterSpacing: ".12em",
          textTransform: "uppercase",
        },
        ".ms-req": {
          display: "inline-block",
          border: "1px dashed currentColor",
          padding: "1px 6px",
          borderRadius: "2px",
          fontFamily: "Cinzel, serif",
          fontSize: "12px",
          fontWeight: "700",
          letterSpacing: ".08em",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        },
        ".ms-pp .ms-req": { background: "rgba(255,252,240,.5)" },
        // ── Buttons (>= 32px) ──────────────────────────────────────────────
        ".ms-btn": {
          height: "36px",
          boxSizing: "border-box",
          padding: "0 12px",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "6px",
          borderRadius: "2px",
          fontFamily: "Cinzel, serif",
          fontSize: "12px",
          fontWeight: "700",
          letterSpacing: ".08em",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
          cursor: "pointer",
        },
        ".ms-btn-ink": { background: "#24170C", color: "#F4E8C8", border: "1px solid #24170C" },
        // Hover only while live: a pending button stays under the pointer and must keep its disabled ink.
        ".ms-app .ms-btn-ink:hover:not([disabled]):not([aria-disabled='true'])": { color: "#F5D785" },
        ".ms-btn-line": { background: "none", color: "#24170C", border: "1px solid #8A6A32" },
        ".ms-btn-gold": { background: "none", color: "#F4E8C8", border: "1px solid #8A6A32" },
        ".ms-btn[disabled], .ms-btn[aria-disabled='true']": { cursor: "not-allowed", borderStyle: "dashed", background: "none", color: "#6F5638" },
        // ── Side rail: sign posts on a wooden post ─────────────────────────
        ".ms-rail": {
          width: "216px",
          flex: "none",
          boxSizing: "border-box",
          padding: "18px 12px 14px",
          color: "#F4E8C8",
          background:
            "linear-gradient(90deg, rgba(0,0,0,0) 40%, rgba(0,0,0,.34)), linear-gradient(180deg, rgba(0,0,0,.35), rgba(0,0,0,0) 60px)," +
            `#3A2110 ${WOOD} 0 0/432px 768px`,
          boxShadow: "inset -1px 0 0 #0B0603, inset -2px 0 0 rgba(255,214,150,.14)",
        },
        ".ms-navb": {
          width: "100%",
          height: "44px",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "0 12px",
          border: "0",
          borderRadius: "2px",
          background: "none",
          fontFamily: "Cinzel, serif",
          fontSize: "13px",
          fontWeight: "600",
          letterSpacing: ".06em",
          color: "#E6D3A3",
          textAlign: "left",
          textDecoration: "none",
          cursor: "pointer",
        },
        ".ms-navb:hover": { color: "#F5D785" },
        ".ms-navb[aria-current='page']": {
          background: "#F4E8C8",
          color: "#24170C",
          fontWeight: "700",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 3px 6px -2px rgba(0,0,0,.6)",
        },
        // D14: the gold halo survives the lit sign's own shadow.
        ".ms-app .ms-navb:focus-visible": { boxShadow: "0 0 0 5px #F5D785" },
        ".ms-app .ms-navb[aria-current='page']:focus-visible": {
          boxShadow: "0 0 0 5px #F5D785, inset 0 1px 0 rgba(255,255,255,.5), 0 3px 6px -2px rgba(0,0,0,.6)",
        },
        // ── Sign: a wooden board with nails; h1 of every screen ────────────
        ".ms-rotulo": {
          position: "relative",
          flex: "none",
          margin: "2px 0 0",
          padding: "5px 28px 6px",
          borderRadius: "3px",
          background:
            "linear-gradient(180deg, rgba(255,220,170,.2), rgba(255,220,170,0) 34%, rgba(0,0,0,.24))," +
            `#3A2110 ${WOOD} 0 0/432px 768px`,
          color: "#F6E3B0",
          fontSize: "27px",
          fontWeight: "600",
          lineHeight: "1.12",
          letterSpacing: ".012em",
          whiteSpace: "nowrap",
          textShadow: "0 -1px 0 rgba(0,0,0,.85), 0 1px 0 rgba(255,220,170,.22)",
          boxShadow:
            "inset 0 0 0 1px #0C0603, inset 0 0 0 2px rgba(255,220,170,.2), inset 0 0 0 5px rgba(0,0,0,.14)," +
            "0 2px 0 #170B04, 0 10px 10px -4px rgba(20,10,0,.75)",
          transform: "rotate(-.7deg)",
        },
        ".ms-rotulo::before, .ms-rotulo::after": {
          content: '""',
          position: "absolute",
          top: "50%",
          marginTop: "-4px",
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          background: IRON,
          boxShadow: "0 1px 1px rgba(0,0,0,.8)",
        },
        ".ms-rotulo::before": { left: "9px" },
        ".ms-rotulo::after": { right: "9px" },
        // Hanging tag on a twine (cut shape: drop-shadow on the outer, clip on -b)
        ".ms-etiq": {
          position: "relative",
          minWidth: "0",
          margin: "6px 0 0 24px",
          maxWidth: "560px",
          filter: "drop-shadow(0 1px 0 rgba(20,10,0,.5)) drop-shadow(0 4px 4px rgba(20,10,0,.45))",
          transform: "rotate(.9deg)",
          transformOrigin: "-20px 50%",
          animation: theme("animation.ms-mece"),
        },
        ".ms-etiq::before": {
          content: '""',
          position: "absolute",
          zIndex: "1",
          right: "calc(100% - 15px)",
          top: "50%",
          width: "44px",
          height: "2px",
          marginTop: "-1px",
          background: "repeating-linear-gradient(115deg, #D4B47C 0 3px, #8A6A32 3px 6px)",
          transform: "rotate(-7deg)",
          transformOrigin: "100% 50%",
        },
        ".ms-etiq-b": {
          position: "relative",
          display: "block",
          padding: "3px 13px 4px 27px",
          background: sheet("linear-gradient(rgba(255,250,232,.5), rgba(228,208,160,.42))"),
          clipPath: "polygon(13px 0, 100% 0, 100% 100%, 13px 100%, 0 50%)",
          fontSize: "15px",
          lineHeight: "1.25",
          color: "#24170C",
        },
        ".ms-etiq-b::before": {
          content: '""',
          position: "absolute",
          left: "12px",
          top: "50%",
          marginTop: "-3.5px",
          width: "7px",
          height: "7px",
          borderRadius: "50%",
          background: "#2A180B",
          boxShadow: "0 0 0 1.5px #B48A3A",
        },
        // ── Key card: the legend, pinned like one more paper ───────────────
        ".ms-clave": {
          position: "relative",
          minWidth: "0",
          marginTop: "5px",
          padding: "9px 13px 7px",
          background: sheet("linear-gradient(rgba(255,253,244,.74), rgba(240,232,206,.62))"),
          boxShadow:
            "inset 0 0 0 1px rgba(120,82,38,.42), inset 0 3px 0 -1px rgba(168,32,26,.5)," +
            "0 1px 0 rgba(20,10,0,.55), 0 6px 6px -2px rgba(20,10,0,.45)",
          transform: "rotate(.5deg)",
          fontSize: "14px",
          lineHeight: "1.3",
          color: "#24170C",
        },
        ".ms-clave ul": { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 14px" },
        ".ms-clave li": { display: "flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap" },
        ".ms-clave-t": {
          fontFamily: "Cinzel, serif",
          fontSize: "12px",
          fontWeight: "700",
          letterSpacing: ".12em",
          textTransform: "uppercase",
          color: "#6F5638",
        },
        ".ms-clave-n": { fontSize: "13px", lineHeight: "1.25", color: "#54402A", fontStyle: "italic" },
        // ── La Trama: strings between papers, their tags, loose ends ───────
        // One of .ms-hilo-des / -req / -rel sets the string's colours; .ms-hilo is
        // the line itself and .ms-hilo-tag the paper label that names it.
        ".ms-hilo-des": { "--hilo": "#B3261D", "--hilo-ink": "#8E1A12", "--hilo-edge": "#B3261D", "--hilo-style": "solid", "--hilo-halo": "0 0 0 2px #F6ECCF" },
        ".ms-hilo-req": { "--hilo": "#1F1B24", "--hilo-ink": "#1F1B24", "--hilo-edge": "#1F1B24", "--hilo-style": "solid" },
        ".ms-hilo-rel": { "--hilo": "#8A6A32", "--hilo-ink": "#54402A", "--hilo-edge": "#8A6A32", "--hilo-style": "dashed" },
        ".ms-hilo": {
          display: "block",
          flex: "1 1 auto",
          minWidth: "18px",
          height: "0",
          borderTop: "3px var(--hilo-style, solid) var(--hilo, #B3261D)",
          borderRadius: "2px",
          // A parchment underlay stroke: the red cord alone is ~1.4:1 on the cork, the light edge is >3:1.
          boxShadow: "var(--hilo-halo, 0 0 0 0 transparent), 0 3px 2px -1px rgba(20,10,0,.5)",
        },
        ".ms-hilo-tag": {
          display: "inline-block",
          padding: "0 6px 1px",
          background: "#F6ECCF",
          border: "1px var(--hilo-style, solid) var(--hilo-edge, #B3261D)",
          borderRadius: "2px",
          color: "var(--hilo-ink, #8E1A12)",
          fontStyle: "italic",
          fontWeight: "600",
          fontSize: "14px",
          lineHeight: "1.25",
          whiteSpace: "nowrap",
          transform: "rotate(-2deg)",
          boxShadow: "0 2px 3px rgba(20,10,0,.5)",
        },
        ".ms-cabo": {
          display: "block",
          width: "100%",
          minHeight: "26px",
          padding: "0",
          border: "0",
          background: "none",
          color: "#24170C",
          fontSize: "15px",
          lineHeight: "26px",
          textAlign: "left",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          textDecoration: "underline dashed #8A6A32",
          textUnderlineOffset: "3px",
          cursor: "pointer",
        },
        ".ms-cabo:hover": { color: "#A32B12" },
        // ── Memo: a notebook leaf under a brass clip (cut: mask on -b) ─────
        ".ms-parte": {
          position: "relative",
          filter: "drop-shadow(0 1px 0 rgba(20,10,0,.55)) drop-shadow(0 8px 7px rgba(20,10,0,.45))",
          transform: "rotate(-.3deg)",
        },
        ".ms-parte-b": {
          position: "relative",
          padding: "14px 16px 12px 42px",
          background:
            "linear-gradient(90deg, transparent 31px, rgba(194,55,27,.45) 31px 32px, transparent 32px)," +
            "repeating-linear-gradient(180deg, rgba(47,79,127,0) 0 23px, rgba(47,79,127,.13) 23px 24px)," +
            sheet("linear-gradient(rgba(255,253,244,.76), rgba(244,236,208,.66))"),
          WebkitMask: "radial-gradient(circle at 14px 12px, transparent 4.5px, #000 5.2px) 0 0/100% 24px",
          mask: "radial-gradient(circle at 14px 12px, transparent 4.5px, #000 5.2px) 0 0/100% 24px",
        },
        ".ms-pinza": {
          position: "absolute",
          zIndex: "3",
          top: "-9px",
          left: "50%",
          marginLeft: "-21px",
          width: "42px",
          height: "19px",
          borderRadius: "3px 3px 2px 2px",
          background: "linear-gradient(180deg, #F6E7B2, #CFA650 42%, #8A6420 52%, #BF9540 60%, #A67C2C)",
          boxShadow: "inset 0 0 0 1px #5E4210, 0 2px 3px rgba(20,10,0,.6)",
        },
        ".ms-pinza::after": {
          content: '""',
          position: "absolute",
          left: "50%",
          top: "4px",
          marginLeft: "-3.5px",
          width: "7px",
          height: "7px",
          borderRadius: "50%",
          background: IRON,
        },
        ".ms-parte-h": {
          fontFamily: "Caveat, 'Segoe Print', cursive",
          fontWeight: "700",
          fontSize: "21px",
          lineHeight: "1",
          color: "#26264F",
        },
        // ── Typed slip, hand note, nail head ───────────────────────────────
        ".ms-tira": {
          position: "relative",
          alignSelf: "flex-start",
          display: "inline-block",
          padding: "4px 11px 2px 20px",
          background: sheet("linear-gradient(rgba(255,253,244,.8), rgba(238,228,198,.72))"),
          boxShadow: "inset 0 0 0 1px rgba(120,82,38,.35), 0 1px 0 rgba(20,10,0,.5), 0 4px 5px -1px rgba(20,10,0,.5)",
          fontFamily: "'Special Elite', 'Courier New', monospace",
          fontSize: "13px",
          fontWeight: "400",
          lineHeight: "1.3",
          letterSpacing: ".07em",
          textTransform: "uppercase",
          color: "#24170C",
          transform: "rotate(-.8deg)",
        },
        ".ms-tira::before": {
          content: '""',
          position: "absolute",
          left: "6px",
          top: "50%",
          marginTop: "-4px",
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          background: IRON,
          boxShadow: "0 1px 2px rgba(0,0,0,.6)",
        },
        ".ms-tira small": { fontSize: "12px", letterSpacing: ".02em", textTransform: "none", color: "#54402A" },
        ".ms-nota-mano": {
          position: "relative",
          padding: "8px 12px 7px",
          background: sheet("linear-gradient(rgba(255,247,204,.74), rgba(250,236,170,.62))"),
          fontFamily: "Caveat, 'Segoe Print', cursive",
          fontWeight: "600",
          fontSize: "19px",
          lineHeight: "1.08",
          color: "#26264F",
        },
        ".ms-clavo": {
          position: "absolute",
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          background: IRON,
          boxShadow: "0 1px 1px rgba(0,0,0,.8)",
        },
        // ── Pins (gold, red, blue, iron; centre, left, right) ──────────────
        ".ms-pin-oro, .ms-pin-rojo, .ms-pin-azul, .ms-pin-hierro": {
          position: "absolute",
          zIndex: "3",
          width: "14px",
          height: "14px",
          borderRadius: "50%",
          boxShadow: "0 2px 3px rgba(20,10,0,.6)",
        },
        ".ms-pin-oro": { background: "radial-gradient(circle at 35% 30%, #FBE7A6, #D9A441 45%, #7A4E12)" },
        ".ms-pin-rojo": { background: "radial-gradient(circle at 35% 30%, #FFC2B0, #C2371B 45%, #5E1408)" },
        ".ms-pin-azul": { background: "radial-gradient(circle at 35% 30%, #BFD3F2, #2F4F7F 45%, #142440)" },
        ".ms-pin-hierro": { background: IRON },
        ".ms-pin-c": { top: "-6px", left: "50%", marginLeft: "-7px" },
        ".ms-pin-i": { top: "-5px", left: "12px" },
        ".ms-pin-d": { top: "-5px", right: "12px" },
        ".ms-celo": {
          position: "absolute",
          zIndex: "3",
          width: "54px",
          height: "18px",
          background: "rgba(246,232,176,.62)",
          boxShadow: "inset 0 0 0 1px rgba(160,130,60,.35), 0 1px 2px rgba(20,10,0,.3)",
        },
        ".ms-crease": {
          position: "absolute",
          left: "0",
          right: "0",
          height: "9px",
          pointerEvents: "none",
          background: "linear-gradient(rgba(84,64,42,0), rgba(84,64,42,.2) 46%, rgba(255,255,255,.55) 56%, rgba(255,255,255,0))",
        },
        // Stamp struck once on a finished or failed paper.
        ".ms-estampa": {
          position: "absolute",
          zIndex: "2",
          padding: "3px 10px 2px",
          border: "2.5px solid currentColor",
          borderRadius: "4px",
          outline: "1px solid currentColor",
          outlineOffset: "2px",
          fontFamily: "Cinzel, serif",
          fontWeight: "700",
          fontSize: "13px",
          letterSpacing: ".14em",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
          pointerEvents: "none",
          mixBlendMode: "multiply",
          opacity: ".86",
          background: "rgba(255,255,255,.12)",
          transform: "rotate(var(--r, -9deg))",
          animation: theme("animation.ms-sello-cae"),
        },
        // ── Hanging filter tags ────────────────────────────────────────────
        ".ms-colgs": { display: "flex", flexWrap: "wrap", gap: "4px 8px", paddingTop: "13px" },
        ".ms-colg": {
          position: "relative",
          height: "34px",
          boxSizing: "border-box",
          padding: "2px 11px 0",
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          border: "1px solid #6F5638",
          borderRadius: "2px",
          background: sheet("linear-gradient(rgba(196,174,122,.93), rgba(170,148,98,.95))"),
          color: "#2E2010",
          fontFamily: "Cinzel, serif",
          fontSize: "12px",
          fontWeight: "700",
          letterSpacing: ".06em",
          whiteSpace: "nowrap",
          cursor: "pointer",
          boxShadow: "0 3px 4px -1px rgba(20,10,0,.6)",
          transform: "rotate(var(--r, 0deg))",
          transformOrigin: "50% -10px",
          transition: "transform .2s ease",
        },
        ".ms-colg::before": {
          content: '""',
          position: "absolute",
          left: "50%",
          top: "-11px",
          marginLeft: "-1px",
          width: "2px",
          height: "15px",
          background: "repeating-linear-gradient(0deg, #D4B47C 0 3px, #8A6A32 3px 6px)",
        },
        ".ms-colg::after": {
          content: '""',
          position: "absolute",
          left: "50%",
          top: "-14px",
          marginLeft: "-4px",
          width: "8px",
          height: "8px",
          borderRadius: "50%",
          background: IRON,
          boxShadow: "0 1px 2px rgba(0,0,0,.7)",
        },
        ".ms-colg:nth-child(2n)": { "--r": "1.3deg" },
        ".ms-colg:nth-child(3n)": { "--r": "-1.1deg" },
        ".ms-colg:hover": { transform: "rotate(calc(var(--r, 0deg) + 2.5deg))" },
        ".ms-colg[aria-pressed='true']": {
          background: sheet("linear-gradient(rgba(255,252,238,.8), rgba(246,236,206,.7))"),
          color: "#24170C",
          borderColor: "#24170C",
          boxShadow: "0 0 0 2px #F5D785, 0 5px 6px -1px rgba(20,10,0,.65)",
        },
        ".ms-colg-n": { fontFamily: "'EB Garamond', serif", fontSize: "15px", fontWeight: "600", letterSpacing: "0" },
        // ── The paper shell: focusable outer, clipped inner body ───────────
        // Variant classes (ms-papel-*, ms-sobre-solapa, ms-oreja, ms-tabs-corte,
        // ms-ck) sit on the outer `.ms-pp` and paint its `.ms-pp-b`.
        ".ms-pp": {
          position: "relative",
          display: "block",
          transform: "rotate(var(--r, 0deg))",
          transition: "transform .18s ease, box-shadow .18s ease, filter .18s ease",
          boxShadow: "0 1px 0 rgba(20,10,0,.55), 0 7px 12px rgba(20,10,0,.42)",
        },
        "button.ms-pp, a.ms-pp": {
          width: "100%",
          padding: "0",
          border: "0",
          background: "none",
          font: "inherit",
          color: "inherit",
          textAlign: "left",
          textDecoration: "none",
          cursor: "pointer",
        },
        "button.ms-pp:hover, a.ms-pp:hover": {
          color: "inherit",
          zIndex: "4",
          transform: "translateY(-4px) rotate(var(--r, 0deg)) scale(1.012)",
          boxShadow: "0 1px 0 rgba(20,10,0,.55), 0 16px 22px rgba(20,10,0,.5)",
        },
        ".ms-pp-b": {
          position: "relative",
          display: "flex",
          flexDirection: "column",
          boxSizing: "border-box",
          height: "100%",
        },
        // ── Per-giver stationery (SL7-T5): the giver's own printed paper, laid over a paper type ──
        // The vars --mb-tint / --mb-ink / --mb-seal come from stationeryVars(). Four layers, each on a real
        // part of the paper: a multiplied wash (the stock is tinted, not overlaid), a letterhead set into
        // the head with a double rule in the giver's ink, and the giver's seal colour on the paper's own
        // element (dog-ear, wax at the flap or on the slip, margin rule, perforation: see the per-type block
        // below). The paper type and its shape never change (B-81).
        ".ms-mb-b": { isolation: "isolate" },
        ".ms-mb-t": {
          position: "absolute",
          inset: "0",
          zIndex: "-1",
          pointerEvents: "none",
          borderRadius: "inherit",
          background: "var(--mb-tint)",
          mixBlendMode: "multiply",
        },
        ".ms-mb": {
          display: "block",
          alignSelf: "stretch",
          minWidth: "0",
          maxWidth: "100%",
          margin: "0 0 3px",
          padding: "0 0 1px",
          borderBottom: "3px double color-mix(in srgb, var(--mb-ink) 62%, transparent)",
          color: "var(--mb-ink)",
          fontFamily: "'EB Garamond', serif",
          fontSize: "18px",
          fontStyle: "italic",
          fontWeight: "600",
          lineHeight: "1.2",
          letterSpacing: ".01em",
        },
        ".ms-mb-x": { display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
        // The wax: the giver's seal colour with a darker rim and an impressed ring.
        ".ms-mb-w": {
          display: "none",
          position: "absolute",
          zIndex: "3",
          width: "26px",
          height: "26px",
          boxSizing: "border-box",
          borderRadius: "50%",
          pointerEvents: "none",
          border: "2px solid color-mix(in srgb, var(--mb-seal) 36%, #000)",
          background: "radial-gradient(circle at 34% 28%, color-mix(in srgb, var(--mb-seal) 72%, #fff), var(--mb-seal) 58%)",
          boxShadow: "0 0 0 1px rgba(255,244,214,.45), 0 1px 3px rgba(20,10,0,.55), inset 0 1px 1px rgba(255,255,255,.28)",
        },
        ".ms-mb-w::after": {
          content: '""',
          position: "absolute",
          inset: "4px",
          borderRadius: "50%",
          border: "1.5px solid color-mix(in srgb, var(--mb-seal) 50%, #000)",
          opacity: ".7",
        },
        // The open letter's head: the line and the wax pressed on the end of its rule.
        ".ms-mb-lh": { display: "flex", alignItems: "flex-end", gap: "10px" },
        ".ms-mb-lh .ms-mb": { flex: "1", margin: "0" },
        ".ms-mb-lh .ms-mb-w": { display: "block", position: "relative", flex: "none", marginBottom: "-12px" },
        ".ms-rA": { "--r": "-.7deg" },
        ".ms-rB": { "--r": ".6deg" },
        ".ms-rC": { "--r": "-.3deg" },
        ".ms-rD": { "--r": ".9deg" },
        ".ms-sel-oro::before": {
          content: '""',
          position: "absolute",
          zIndex: "0",
          inset: "-7px",
          border: "2px solid #F5D785",
          borderRadius: "3px",
          boxShadow: "0 0 14px 2px rgba(245,215,133,.45)",
          pointerEvents: "none",
        },
        // Cut shapes get a drop-shadow on the outer instead of a box-shadow.
        ".ms-papel-sobre, .ms-papel-tira, .ms-papel-carta, .ms-papel-rosa, .ms-papel-bloc, .ms-papel-fallida": {
          boxShadow: "none",
          filter: "drop-shadow(0 1px 0 rgba(20,10,0,.55)) drop-shadow(0 7px 6px rgba(20,10,0,.42))",
        },
        "button.ms-papel-sobre:hover, button.ms-papel-tira:hover, button.ms-papel-carta:hover, button.ms-papel-rosa:hover, button.ms-papel-bloc:hover, button.ms-papel-fallida:hover, a.ms-papel-sobre:hover, a.ms-papel-tira:hover, a.ms-papel-carta:hover": {
          boxShadow: "none",
          filter: "drop-shadow(0 1px 0 rgba(20,10,0,.55)) drop-shadow(0 16px 11px rgba(20,10,0,.5))",
        },
        // Where each paper takes its pin (design: Tablon.html). Board papers only: the En ruta card keeps the centre.
        "button.ms-papel-tira > .ms-pin-c": { left: "10px", marginLeft: "0", top: "-4px" },
        "button.ms-papel-tira > .ms-pin-2": { right: "10px", top: "-4px" },
        "button.ms-papel-medalla > .ms-pin-c": { left: "14px", marginLeft: "0" },
        "button.ms-papel-medalla > .ms-pin-2": { right: "14px", top: "-5px" },
        "button.ms-papel-libro > .ms-pin-c": { left: "12px", marginLeft: "0", top: "-5px" },
        "button.ms-papel-libro > .ms-pin-2": { right: "12px", top: "-5px" },
        "button.ms-papel-sobre > .ms-pin-c": { left: "22px", marginLeft: "0", top: "-5px" },
        "button.ms-papel-rosa > .ms-pin-c": { left: "18px", marginLeft: "0", top: "3px" },
        "button.ms-papel-fallida > .ms-pin-c": { left: "18px", marginLeft: "0", top: "-5px" },
        "button.ms-papel-bloc > .ms-pin-c": { left: "auto", right: "14px", marginLeft: "0", top: "22px" },
        "button.ms-papel-oculto > .ms-pin-c, button.ms-papel-oculto > .ms-pin-2": { display: "none" },
        ".ms-pin-2": { top: "-5px", right: "12px" },
        // The brass paper clip of a notebook sheet.
        ".ms-clip": { position: "absolute", zIndex: "3", top: "-13px", left: "12px", pointerEvents: "none" },
        // The sheet peeking out above a sealed envelope: what it waits on (design .env-peek).
        // Anchored by its foot: the last 8px tuck under the flap, so a name that wraps grows upward into the
        // gap instead of sliding under the flap.
        ".ms-peek": {
          position: "absolute",
          left: "46px",
          right: "14px",
          bottom: "calc(100% - 8px)",
          padding: "5px 10px 8px",
          background: sheet("linear-gradient(rgba(243,230,196,0), rgba(243,230,196,0))"),
          boxShadow: "inset 0 0 0 1px rgba(120,82,38,.45)",
          fontSize: "15px",
          fontWeight: "600",
          lineHeight: "1.15",
          transform: "rotate(-1.5deg)",
        },
        // The event-style band across a strip's head (design .b-deli): here it says the quest repeats.
        ".ms-band": {
          margin: "-14px -14px 4px",
          padding: "8px 8px 6px",
          background: "#4B2E78",
          color: "#F6EEFF",
          textAlign: "center",
          letterSpacing: ".14em",
        },
        // ── Event missions (SL8): the purple of the design's event band (Tablon .b-deli, Sellos «Evento») ──
        // #F6EEFF on #4B2E78 is 9.5:1, past RF-14's 4.5:1, at 12px. The band lies across the head of a paper
        // and the body makes room for it (a strip keeps its in-flow `.ms-band`); the paper type underneath never changes.
        ".ms-evt-band": {
          position: "absolute",
          top: "0",
          left: "0",
          right: "0",
          zIndex: "2",
          boxSizing: "border-box",
          padding: "8px 8px 6px",
          background: "#4B2E78",
          // A thin cream rule under the band parts it from a giver's own purple (Acreedor); the same on every giver.
          borderBottom: "2px solid #EBD9A8",
          color: "#F6EEFF",
          textAlign: "center",
          letterSpacing: ".14em",
          lineHeight: "14px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          pointerEvents: "none",
        },
        // 28px of band plus a gap; an envelope's 66px head already clears it.
        ".ms-pp:not(.ms-papel-sobre) .ms-pp-b.ms-evt-b": { paddingTop: "36px" },
        // The pad's binding holes are a mask over the whole sheet: on an event pad the band's strip is kept whole,
        // so no hole is ever cut through its letters (the band lies over the rings).
        ".ms-papel-bloc .ms-pp-b.ms-evt-b": {
          WebkitMask: "linear-gradient(#000, #000) 0 0/100% 32px no-repeat, radial-gradient(circle at 12px 11px, transparent 4.5px, #000 5.2px) 0 0/24px 100%",
          mask: "linear-gradient(#000, #000) 0 0/100% 32px no-repeat, radial-gradient(circle at 12px 11px, transparent 4.5px, #000 5.2px) 0 0/24px 100%",
        },
        // An envelope's «Requiere» slip on an event paper sits on top of the paper's head instead of tucking under the band.
        ".ms-peek.ms-peek-ev": { bottom: "calc(100% - 1px)", paddingBottom: "5px" },
        // «Evento · 2 d 4 h»: tabular figures on a chip of its own, so a tick of the clock moves nothing around it.
        ".ms-evt-chip": {
          display: "inline-block",
          alignSelf: "flex-start",
          boxSizing: "border-box",
          minWidth: "9.75rem",
          maxWidth: "100%",
          padding: "1px 7px",
          borderRadius: "2px",
          background: "#4B2E78",
          color: "#F6EEFF",
          textAlign: "center",
          letterSpacing: ".08em",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          fontVariantNumeric: "tabular-nums",
        },
        // The event notice: a lilac sheet (design: .p-lila) with the band as its head.
        ".ms-papel-lila .ms-pp-b": {
          background: sheet("linear-gradient(rgba(246,244,253,.82), rgba(232,228,246,.8))"),
          boxShadow: "inset 0 0 0 1px rgba(75,46,120,.4)",
        },
        ".ms-evt-time": { fontVariantNumeric: "tabular-nums" },
        // The small paper slip stuck over an edge: what a sealed quest still lacks.
        ".ms-slip": {
          position: "absolute",
          zIndex: "3",
          right: "10px",
          bottom: "-12px",
          padding: "4px 9px",
          transform: "rotate(-3deg)",
          background: sheet("linear-gradient(rgba(255,252,240,0), rgba(255,252,240,0))"),
          boxShadow: "0 2px 3px rgba(20,10,0,.45)",
          fontSize: "15px",
          lineHeight: "1.15",
          color: "#24170C",
        },
        // Letter: plain sheet with a dog-ear (clip on -b) and two folds
        ".ms-papel-carta .ms-pp-b": {
          padding: "22px 16px 16px",
          background: sheet("linear-gradient(rgba(255,252,240,.55), rgba(240,228,196,.4))"),
        },
        // The folds show in the side margins only (the paper's own padding), so they never cross a line of text.
        ".ms-papel-carta .ms-pp-b::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          pointerEvents: "none",
          WebkitMask: "linear-gradient(90deg, #000 14px, transparent 16px calc(100% - 16px), #000 calc(100% - 14px))",
          mask: "linear-gradient(90deg, #000 14px, transparent 16px calc(100% - 16px), #000 calc(100% - 14px))",
          background:
            "linear-gradient(180deg, rgba(84,64,42,0) 36%, rgba(84,64,42,.2) calc(36% + 4px), rgba(255,255,255,.55) calc(36% + 5px), rgba(255,255,255,0) calc(36% + 9px), rgba(84,64,42,0) 70%, rgba(84,64,42,.2) calc(70% + 4px), rgba(255,255,255,.55) calc(70% + 5px), rgba(255,255,255,0) calc(70% + 9px))",
        },
        ".ms-oreja .ms-pp-b": { clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" },
        ".ms-oreja .ms-pp-b::after": {
          content: '""',
          position: "absolute",
          top: "0",
          right: "0",
          width: "24px",
          height: "24px",
          background: "linear-gradient(225deg, transparent 50%, #C9B27C 50%, #E6D5A8)",
          boxShadow: "-2px 2px 3px rgba(20,10,0,.3)",
        },
        // Checklist: ruled card with a red margin line and one box per objective, a paper clip on its corner
        ".ms-papel-ficha .ms-pp-b": {
          padding: "20px 14px 14px 40px",
          background:
            "linear-gradient(90deg, transparent 29px, rgba(194,55,27,.5) 29px 30px, transparent 30px)," +
            "repeating-linear-gradient(180deg, rgba(47,79,127,0) 0 25px, rgba(47,79,127,.16) 25px 26px)," +
            sheet("linear-gradient(rgba(252,250,240,.6), rgba(238,232,206,.5))"),
        },
        ".ms-ck [data-ck]": {
          position: "relative",
          display: "inline-block",
          flex: "none",
          width: "15px",
          height: "15px",
          boxSizing: "border-box",
          border: "1.5px solid #24170C",
          background: "rgba(255,252,240,.7)",
        },
        ".ms-ck [data-ck='on']::after": {
          content: '""',
          position: "absolute",
          left: "3px",
          top: "-1px",
          width: "5px",
          height: "10px",
          border: "solid #24170C",
          borderWidth: "0 2px 2px 0",
          transform: "rotate(40deg)",
        },
        // On a notebook sheet the box sits out in the margin, left of the red line.
        ".ms-ck [data-ck].ms-ck-m": { position: "absolute", left: "-29px", top: "3px" },
        ".ms-papel-libro .ms-ck [data-ck].ms-ck-m, .ms-papel-libro [data-ck].ms-ck-m": { left: "-40px" },
        // Ledger: two red rules down the margin and a shaded binding edge
        ".ms-papel-libro .ms-pp-b": {
          padding: "18px 20px 12px 70px",
          background:
            "linear-gradient(90deg, transparent 53px, rgba(168,32,26,.45) 53px 54px, transparent 54px 57px, rgba(168,32,26,.45) 57px 58px, transparent 58px)," +
            sheet("linear-gradient(rgba(250,246,230,.78), rgba(236,226,196,.7))"),
          boxShadow: "inset 0 0 0 1px rgba(120,82,38,.42), inset 10px 0 12px -8px rgba(60,36,14,.5)",
        },
        // Ring pad: ruled yellow stock, rings along the head, torn along the foot
        ".ms-papel-bloc .ms-pp-b": {
          padding: "28px 14px 22px",
          background:
            "repeating-linear-gradient(180deg, rgba(47,79,127,0) 0 23px, rgba(47,79,127,.2) 23px 24px)," +
            sheet("linear-gradient(rgba(255,247,204,.66), rgba(250,236,170,.55))"),
          WebkitMask: "radial-gradient(circle at 12px 11px, transparent 4.5px, #000 5.2px) 0 0/24px 100%",
          mask: "radial-gradient(circle at 12px 11px, transparent 4.5px, #000 5.2px) 0 0/24px 100%",
          clipPath:
            "polygon(0 0, 100% 0, 100% 94%, 93% 100%, 86% 95%, 78% 100%, 70% 94%, 61% 99%, 52% 94%, 43% 100%, 34% 95%, 25% 100%, 16% 94%, 8% 99%, 0 95%)",
        },
        // Ready note: pink stock torn along the head
        ".ms-papel-rosa .ms-pp-b": {
          padding: "24px 14px 14px",
          background: sheet("linear-gradient(rgba(255,228,218,.66), rgba(248,208,198,.6))"),
          clipPath:
            "polygon(0 6px, 5% 0, 11% 7px, 17% 1px, 24% 6px, 31% 0, 38% 7px, 45% 2px, 52% 6px, 60% 0, 67% 7px, 74% 1px, 81% 6px, 88% 0, 94% 6px, 100% 2px, 100% 100%, 0 100%)",
        },
        // Aged: finished one-off
        ".ms-papel-viejo .ms-pp-b": {
          padding: "18px 12px 14px",
          background: sheet("linear-gradient(rgba(206,192,152,.6), rgba(190,174,132,.6))"),
        },
        // Failed: scorched stock, a ring stain and a diagonal tear along the foot
        ".ms-papel-fallida .ms-pp-b": {
          padding: "20px 12px 26px",
          background:
            "radial-gradient(circle at 80% 44%, transparent 14px, rgba(110,70,30,.3) 15px 17px, transparent 18px)," +
            sheet("linear-gradient(rgba(222,206,164,.6), rgba(204,186,140,.6))"),
          clipPath:
            "polygon(0 0, 100% 0, 100% 60%, 93% 67%, 86% 63%, 77% 73%, 67% 70%, 58% 81%, 47% 78%, 37% 89%, 25% 86%, 15% 96%, 7% 93%, 0 100%)",
        },
        // Medal: grey stone stock bound with twine, an empty medal outline, its own seal
        ".ms-papel-medalla .ms-pp-b": {
          padding: "14px 14px 78px",
          background: sheet("linear-gradient(rgba(156,152,142,.86), rgba(130,126,116,.9))"),
          boxShadow: "inset 0 0 0 1px rgba(30,26,23,.55), inset 0 0 0 4px rgba(255,255,255,.1)",
        },
        ".ms-twine": {
          position: "absolute",
          zIndex: "2",
          left: "-3px",
          right: "-3px",
          height: "4px",
          background: "repeating-linear-gradient(115deg, #D4B47C 0 3px, #8A6A32 3px 6px)",
          boxShadow: "0 2px 2px rgba(20,10,0,.5)",
        },
        // Unknown: a folded sheet, not yet discovered
        ".ms-papel-oculto .ms-pp-b": {
          padding: "13px 10px 11px",
          background: sheet("linear-gradient(rgba(204,190,150,.66), rgba(184,168,126,.7))"),
          boxShadow: "inset 0 0 0 1px rgba(84,64,42,.5)",
        },
        ".ms-papel-oculto .ms-pp-b::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          pointerEvents: "none",
          background:
            "linear-gradient(180deg, rgba(84,64,42,0) 30%, rgba(84,64,42,.2) calc(30% + 4px), rgba(255,255,255,.55) calc(30% + 5px), rgba(255,255,255,0) calc(30% + 9px), rgba(84,64,42,0) 64%, rgba(84,64,42,.2) calc(64% + 4px), rgba(255,255,255,.55) calc(64% + 5px), rgba(255,255,255,0) calc(64% + 9px))",
        },
        // Strip: repeatable, with tear-off tabs along the foot; the torn-off ones are cut out of the sheet
        ".ms-papel-tira .ms-pp-b": {
          padding: "14px 14px 0",
          background: sheet("linear-gradient(rgba(246,244,253,.8), rgba(232,228,246,.8))"),
          clipPath:
            "polygon(0 0, 100% 0, 100% 100%, 87.5% 100%, 87.5% calc(100% - 26px), 75% calc(100% - 26px), 75% 100%, 37.5% 100%, 37.5% calc(100% - 26px), 25% calc(100% - 26px), 25% 100%, 0 100%)",
        },
        ".ms-tabs": { display: "flex", flex: "none", height: "26px", marginTop: "10px", marginInline: "-14px" },
        ".ms-tabs > span": {
          flex: "1",
          borderTop: "1.5px dashed rgba(84,64,42,.7)",
          borderLeft: "1px solid rgba(84,64,42,.5)",
          background: sheet("linear-gradient(rgba(246,244,253,.8), rgba(226,222,240,.8))"),
        },
        ".ms-tabs > span:first-child": { borderLeft: "0" },
        ".ms-tabs > .ms-tab-gone": { background: "none", borderTopColor: "transparent" },
        // Envelope: sealed quest, with a flap (cut shape drawn as two half triangles)
        ".ms-papel-sobre .ms-pp-b": {
          padding: "66px 16px 14px",
          background: sheet("linear-gradient(rgba(180,132,78,.8), rgba(152,106,58,.84))"),
          boxShadow: "inset 0 0 0 1px rgba(60,36,14,.5)",
        },
        ".ms-sobre-solapa .ms-pp-b::before": {
          content: '""',
          position: "absolute",
          zIndex: "2",
          left: "0",
          right: "0",
          top: "0",
          height: "60px",
          pointerEvents: "none",
          background: sheet("linear-gradient(rgba(150,104,58,.92), rgba(122,82,42,.94))"),
          WebkitMask:
            "linear-gradient(to bottom left, #000 50%, transparent 50%) 0 0/50% 100% no-repeat, linear-gradient(to bottom right, #000 50%, transparent 50%) 100% 0/50% 100% no-repeat",
          mask: "linear-gradient(to bottom left, #000 50%, transparent 50%) 0 0/50% 100% no-repeat, linear-gradient(to bottom right, #000 50%, transparent 50%) 100% 0/50% 100% no-repeat",
          filter: "drop-shadow(0 2px 2px rgba(20,10,0,.5))",
        },
        // Stationery per paper type: the seal colour sits on that paper's own part.
        ".ms-oreja .ms-mb-b::after": {
          background: "linear-gradient(225deg, transparent 50%, var(--mb-seal) 50%, color-mix(in srgb, var(--mb-seal) 68%, #fff))",
        },
        ".ms-papel-ficha .ms-mb-b": {
          background:
            "linear-gradient(90deg, transparent 28px, var(--mb-seal) 28px 30px, transparent 30px)," +
            "repeating-linear-gradient(180deg, rgba(47,79,127,0) 0 25px, rgba(47,79,127,.16) 25px 26px)," +
            sheet("linear-gradient(rgba(252,250,240,.6), rgba(238,232,206,.5))"),
        },
        ".ms-papel-libro .ms-mb-b": {
          background:
            "linear-gradient(90deg, transparent 52px, var(--mb-seal) 52px 54px, transparent 54px 57px, var(--mb-seal) 57px 59px, transparent 59px)," +
            sheet("linear-gradient(rgba(250,246,230,.78), rgba(236,226,196,.7))"),
        },
        ".ms-papel-bloc .ms-mb-b": {
          background:
            "repeating-linear-gradient(180deg, rgba(47,79,127,0) 0 23px, color-mix(in srgb, var(--mb-seal) 70%, transparent) 23px 24px)," +
            sheet("linear-gradient(rgba(255,247,204,.66), rgba(250,236,170,.55))"),
        },
        // The pad's head is a fixed 26px line so every giver's text starts at the same y and the ruling can be
        // laid below it (a fallback glyph made one letterhead taller than another).
        ".ms-papel-bloc .ms-mb-x": { height: "26px", lineHeight: "26px" },
        ".ms-tabs-corte .ms-mb-b .ms-tabs > span": { borderTopColor: "var(--mb-seal)", borderLeftColor: "var(--mb-seal)" },
        ".ms-tabs-corte .ms-mb-b .ms-tabs > .ms-tab-gone": { borderTopColor: "transparent" },
        // The envelope and the dark stocks are already dark: multiplying a tint in would sink the
        // text below 4.5:1, so there the tint is laid on at a third of its strength instead.
        ".ms-papel-sobre .ms-mb-t, .ms-papel-viejo .ms-mb-t, .ms-papel-fallida .ms-mb-t, .ms-papel-medalla .ms-mb-t": {
          mixBlendMode: "normal",
          opacity: ".4",
        },
        ".ms-sobre-solapa .ms-mb-w": { display: "block", top: "9px", right: "16px" },
        ".ms-sobre-solapa .ms-mb": { marginTop: "5px" },
        ".ms-papel-viejo .ms-mb-w, .ms-papel-fallida .ms-mb-w, .ms-papel-rosa .ms-mb-w, .ms-papel-medalla .ms-mb-w": {
          display: "block",
          top: "29px",
          right: "9px",
        },
        ".ms-papel-viejo .ms-mb-x, .ms-papel-fallida .ms-mb-x, .ms-papel-rosa .ms-mb-x, .ms-papel-medalla .ms-mb-x": { paddingRight: "30px" },
        // ── En ruta: the route plaque and the tracked card ─────────────────
        ".ms-plaque": {
          borderRadius: "3px",
          color: "#F4E8C8",
          background: `#3A2110 ${WOOD} 0 0/432px 768px`,
          boxShadow: "inset 0 0 0 1px #0C0603, inset 0 0 0 2px rgba(255,220,170,.16), 0 12px 18px -10px rgba(20,10,0,.7)",
        },
        ".ms-plaque .ms-req": { color: "#D2BC8C" },
        // ── La Mazmorra: a chalk slate in a wooden frame (layers on .ms-wood), a shelf with chalk and a cloth ──
        ".ms-marco-tiza": {
          position: "relative",
          padding: "11px 11px 0",
          borderRadius: "3px",
          boxShadow: "inset 0 0 0 1px #0C0603, inset 0 0 0 2px rgba(255,220,170,.18), 0 2px 0 #170B04, 0 14px 16px -8px rgba(20,10,0,.75)",
        },
        ".ms-pizarra": {
          position: "relative",
          padding: "12px 18px 8px",
          color: "#F1EEE4",
          background:
            "radial-gradient(ellipse 60% 40% at 24% 18%, rgba(241,238,228,.07), rgba(241,238,228,0) 70%)," +
            "radial-gradient(ellipse 50% 46% at 78% 70%, rgba(241,238,228,.06), rgba(241,238,228,0) 70%)," +
            "linear-gradient(168deg, #2F3533, #252A29 55%, #2B302E)",
          boxShadow: "inset 0 0 0 1px #0A0C0B, inset 0 0 26px rgba(0,0,0,.6)",
        },
        // The shelf under the slate; its ::after is the red cloth lying on it.
        ".ms-repisa": {
          position: "relative",
          height: "13px",
          margin: "0 -11px",
          background: `linear-gradient(180deg, rgba(255,220,170,.28), rgba(255,220,170,0) 30%, rgba(0,0,0,.3)), #3A2110 ${WOOD} 0 0/432px 768px`,
          boxShadow: "inset 0 0 0 1px #0C0603, 0 5px 6px -2px rgba(20,10,0,.7)",
          borderRadius: "0 0 3px 3px",
        },
        ".ms-repisa::after": {
          content: '""',
          position: "absolute",
          right: "54px",
          top: "-9px",
          width: "46px",
          height: "11px",
          borderRadius: "3px 4px 2px 3px",
          background: "linear-gradient(#8E3A2A, #6A2518)",
          boxShadow: "inset 0 2px 0 rgba(255,255,255,.14), 0 1px 2px rgba(0,0,0,.6)",
          transform: "rotate(-2deg)",
        },
        ".ms-tiza": {
          position: "absolute",
          left: "44px",
          top: "-6px",
          width: "30px",
          height: "7px",
          borderRadius: "2px",
          background: "#F1EEE4",
          boxShadow: "0 1px 1px rgba(0,0,0,.6)",
          transform: "rotate(4deg)",
        },
        ".ms-ru-card": { display: "flex", flexDirection: "column" },
        ".ms-ru-card .ms-pp-b": { flex: "1", gap: "8px" },
        ".ms-ru-rumbo": {
          marginTop: "auto",
          height: "36px",
          border: "1px solid #24170C",
          borderRadius: "2px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 10px",
          fontSize: "15px",
          fontWeight: "600",
        },
        // «Desclavar»: 32px square, the paper's own ink; red on hover as the pin comes out.
        ".ms-ru-soltar": {
          width: "32px",
          height: "32px",
          flex: "none",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(255,252,240,.4)",
          border: "1px solid #8A6A32",
          borderRadius: "2px",
          color: "#54402A",
          cursor: "pointer",
        },
        ".ms-app .ms-ru-soltar:hover": { color: "#A32B12", borderColor: "#A32B12" },
        // With several papers the strip is a button that points the plaque at its paper.
        ".ms-ru-rumbo-btn": { background: "rgba(255,252,240,.5)", color: "#24170C", cursor: "pointer", width: "100%", textAlign: "left" },
        ".ms-ru-rumbo-btn[aria-pressed='true']": { background: "#24170C", color: "#F4E8C8" },
        ".ms-ru-brujula": { position: "relative", padding: "14px 18px 16px", display: "flex", flexDirection: "column", gap: "11px" },
        ".ms-ru-tiembla": { transformOrigin: "48px 48px", animation: theme("animation.ms-tiembla") },
        // ── The letter: a sheet read in a dialog ───────────────────────────
        ".ms-carta": {
          position: "relative",
          isolation: "isolate",
          width: "min(780px, 100%)",
          boxSizing: "border-box",
          padding: "26px 30px 22px",
          borderRadius: "2px",
          background: sheet("linear-gradient(180deg, rgba(255,250,232,.3), rgba(214,186,128,.28))"),
          color: "#24170C",
          boxShadow:
            "inset 0 0 0 1px rgba(120,82,38,.45), 0 2px 2px rgba(20,10,0,.5), 0 24px 30px -8px rgba(20,10,0,.7)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
          scrollPaddingBlock: "12px",
        },
        // Focus-scrolling inside the letter leaves room for the D14 ring (2px + 2px offset + 5px halo).
        ".ms-carta .ms-btn": { scrollMarginBlock: "12px" },
        ".ms-carta-cols": { display: "flex", flexWrap: "wrap", gap: "16px 26px" },
        ".ms-carta-cols > div": { flex: "1 1 280px", minWidth: "0", display: "flex", flexDirection: "column", gap: "12px" },
        // ── Big windows: the paper screens grow whole ──────────────────────
        // --ms-zoom mirrors the zoom, so a height written in dvh inside it can be divided back (La Trama's wall cap).
        "@media (min-width: 1500px) and (min-height: 840px)": { ".ms-zoom": { zoom: "1.2", "--ms-zoom": "1.2" } },
        "@media (min-width: 1700px) and (min-height: 960px)": { ".ms-zoom": { zoom: "1.4", "--ms-zoom": "1.4" } },
        "@media (min-width: 1900px) and (min-height: 1060px)": { ".ms-zoom": { zoom: "1.6", "--ms-zoom": "1.6" } },
        "@media (min-width: 2500px) and (min-height: 1400px)": { ".ms-zoom": { zoom: "2.1", "--ms-zoom": "2.1" } },
        // ── Narrow and short windows (the game window is 854x432 and up) ───
        "@media (max-width: 1000px)": {
          ".ms-rail": { width: "164px", paddingLeft: "8px", paddingRight: "8px" },
          ".ms-rotulo": { fontSize: "23px", padding: "4px 24px 5px" },
          ".ms-etiq": { marginLeft: "20px" },
          ".ms-etiq-b": { fontSize: "14px" },
          ".ms-colg": { height: "32px", padding: "2px 8px 0", fontSize: "12px", letterSpacing: ".03em", gap: "5px" },
          ".ms-carta": { padding: "20px 20px 18px" },
        },
        "@media (max-height: 560px)": {
          ".ms-navb": { height: "32px" },
          ".ms-rotulo": { fontSize: "22px", padding: "3px 22px 4px" },
          ".ms-colgs": { paddingTop: "10px", gap: "2px 6px" },
          ".ms-colg": { height: "30px" },
          // Short windows (the in-game 854x432): the plaque rides above the papers as one compact row and
          // sticks to the top of the cork, so the distance a «En la brújula» strip points at stays on screen
          // while the player scrolls to the strips. !important beats the width utilities the page puts on
          // the plaque for the tall layouts.
          ".ms-ru-brujula": {
            order: "-1",
            position: "sticky",
            top: "0",
            zIndex: "30",
            width: "100% !important",
            maxWidth: "none !important",
            flex: "1 1 100% !important",
            flexDirection: "row !important",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            columnGap: "18px",
            rowGap: "0",
            padding: "6px 16px 8px",
          },
          ".ms-ru-brujula .ms-ru-rumbo-h": { width: "100% !important", lineHeight: "1.1" },
          ".ms-ru-brujula .ms-ru-fila": { minHeight: "64px" },
          ".ms-ru-brujula .ms-ru-dist": { fontSize: "26px !important" },
          ".ms-ru-compass": { width: "56px", height: "56px" },
        },
        // ── Reduced motion: no loop, no fall, no stamp, no transition ──────
        "@media (prefers-reduced-motion: reduce)": {
          ".ms-loop, .ms-loop::after, .ms-cork::after, .ms-etiq, .ms-ru-tiembla, .ms-cae > *, .ms-estampa": { animation: "none" },
          ".ms-pp, .ms-colg": { transition: "none" },
        },
        ".ms-scroll": { scrollbarWidth: "thin", scrollbarColor: "rgba(150,110,60,.35) transparent" },
        ".ms-scroll::-webkit-scrollbar": { width: "10px", height: "10px" },
        ".ms-scroll::-webkit-scrollbar-track": { background: "transparent" },
        ".ms-scroll::-webkit-scrollbar-thumb": {
          background: "rgba(150,110,60,.25)",
          borderRadius: "99px",
        },
        ".ms-scroll::-webkit-scrollbar-thumb:hover": { background: "rgba(150,110,60,.45)" },
        // A scroller the player must notice (La Trama's wall, rows and loose ends): a bright thumb on a dark track.
        ".ms-scroll-vivo": { scrollbarWidth: "auto", scrollbarColor: "#F5D785 rgba(20,10,0,.55)" },
        // Weathering on a backing layer: the paper greys, the ink above it does not (RF-14).
        ".ms-gasta-1, .ms-gasta-2, .ms-gasta-3": { isolation: "isolate" },
        ".ms-gasta-1::before, .ms-gasta-2::before, .ms-gasta-3::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          zIndex: "-1",
          pointerEvents: "none",
        },
        ".ms-gasta-1::before": { backdropFilter: "brightness(.95)" },
        ".ms-gasta-2::before": { backdropFilter: "grayscale(.3) brightness(.88)" },
        ".ms-gasta-3::before": { backdropFilter: "grayscale(.5) brightness(.84)" },
      })
    }),
    // Enhanced text shadow plugin
    plugin(({ theme, addUtilities }) => {
      const shadowUtilities: Record<string, { textShadow: string }> = {}
      const colors = theme("colors") as Record<string, Record<string, string>>

      for (const color in colors) {
        if (typeof colors[color] === "object") {
          const colorValue = colors[color]["900"]
          if (typeof colorValue === "string") {
            const borderColor = colorValue.replace("<alpha-value>", "0.8")

            shadowUtilities[`.text-shadow-${color}-border1`] = {
              textShadow: `${borderColor} 1px 0px 0px, ${borderColor} 0.540302px 0.841471px 0px, ${borderColor} -0.416147px 0.909297px 0px, ${borderColor} -0.989992px 0.14112px 0px, ${borderColor} -0.653644px -0.756802px 0px, ${borderColor} 0.283662px -0.958924px 0px, ${borderColor} 0.96017px -0.279415px 0px`,
            }
            shadowUtilities[`.text-shadow-${color}-border2`] = {
              textShadow: `${borderColor} 2px 0px 0px, ${borderColor} 1.75517px 0.958851px 0px, ${borderColor} 1.0806px 1.68294px 0px, ${borderColor} 0.141474px 1.99499px 0px, ${borderColor} -0.832294px 1.81859px 0px, ${borderColor} -1.60229px 1.19694px 0px, ${borderColor} -1.97998px 0.28224px 0px, ${borderColor} -1.87291px -0.701566px 0px, ${borderColor} -1.30729px -1.5136px 0px, ${borderColor} -0.421592px -1.95506px 0px, ${borderColor} 0.567324px -1.91785px 0px, ${borderColor} 1.41734px -1.41108px 0px, ${borderColor} 1.92034px -0.558831px 0px`,
            }
            shadowUtilities[`.text-shadow-${color}-border3`] = {
              textShadow: `${borderColor} 3px 0px 0px, ${borderColor} 2.83487px 0.981584px 0px, ${borderColor} 2.35766px 1.85511px 0px, ${borderColor} 1.62091px 2.52441px 0px, ${borderColor} 0.705713px 2.91581px 0px, ${borderColor} -0.287171px 2.98622px 0px, ${borderColor} -1.24844px 2.72789px 0px, ${borderColor} -2.07227px 2.16926px 0px, ${borderColor} -2.66798px 1.37182px 0px, ${borderColor} -2.96998px 0.42336px 0px, ${borderColor} -2.94502px -0.571704px 0px, ${borderColor} -2.59586px -1.50383px 0px, ${borderColor} -1.96093px -2.27041px 0px, ${borderColor} -1.11013px -2.78704px 0px, ${borderColor} -0.137119px -2.99686px 0px, ${borderColor} 0.850987px -2.87677px 0px, ${borderColor} 1.74541px -2.43999px 0px, ${borderColor} 2.44769px -1.73459px 0px, ${borderColor} 2.88051px -0.838247px 0px`,
            }
          }
        }
      }

      addUtilities(shadowUtilities)
    }),
    // Glass effect utilities
    plugin(({ addUtilities }) => {
      addUtilities({
        ".glass-effect": {
          background: "rgba(255, 255, 255, 0.05)",
          backdropFilter: "blur(10px)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
        },
        ".glass-effect-strong": {
          background: "rgba(255, 255, 255, 0.1)",
          backdropFilter: "blur(15px)",
          border: "1px solid rgba(255, 255, 255, 0.2)",
        },
        ".gradient-border": {
          borderImage: "linear-gradient(45deg, #f97316, #ea580c) 1",
        },
      })
    }),

    // ══════════════════════════════════════════════════════════════════════
    // FURRET TODAY (SmartRotom) — `.ft-app`
    // A pop-art printed magazine. Light-only by design: the warm newsprint
    // paper IS the product, so unlike Starbank/ChatApp/Notas there is no
    // `data-theme` axis here (SMARTROTOM_V3.md §2b — the app ignores the
    // picker's mode, like Pokédex, Arcade and Misiones). The dark cover is a
    // SECTION (`.ft-cover-ink`), not a theme.
    //
    // The palette is declared as raw `R G B` triplets so Tailwind's
    // `<alpha-value>` works on every token AND so the component classes below
    // can read it from inside plugin CSS.
    // ══════════════════════════════════════════════════════════════════════
    plugin(({ addBase, addComponents, addVariant }) => {
      // Container-query variants: the layout root is the `ft` container, so
      // the rules follow the width the app is given (the in-game iframe), not
      // the viewport. Declared here so no dependency is needed.
      addVariant("ftc-1000", "@container ft (max-width: 1000px)")
      addVariant("ftc-640", "@container ft (max-width: 640px)")
      addVariant("ftc-600", "@container ft (max-width: 600px)")
      // Big screens: min-width steps (a 4K at 150% is 2560 CSS px wide).
      addVariant("ftw-1700", "@container ft (min-width: 1700px)")
      addVariant("ftw-2300", "@container ft (min-width: 2300px)")
      addVariant("ftw-3200", "@container ft (min-width: 3200px)")

      addBase({
        ".ft-app": {
          "--ft-ink": "11 11 15",
          "--ft-paper": "253 246 227",
          "--ft-paper-2": "245 236 208",
          "--ft-paper-dark": "26 25 37",
          "--ft-body": "35 32 39",
          "--ft-deck": "58 54 69",
          "--ft-pink": "255 45 135",
          "--ft-pink-soft": "255 209 227",
          "--ft-yellow": "255 214 10",
          "--ft-yellow-soft": "255 243 168",
          "--ft-cyan": "0 196 212",
          "--ft-cyan-soft": "201 243 247",
          "--ft-orange": "255 122 26",
          "--ft-orange-soft": "255 216 184",
          "--ft-purple": "139 92 246",
          "--ft-purple-soft": "230 220 255",
          "--ft-lime": "179 230 59",
          "--ft-red": "237 28 36",
          // Text inks (>= 4.5 on paper-2 and white): the brand colours fail as text.
          "--ft-pink-ink": "194 0 90",
          "--ft-purple-ink": "121 80 214",
          "--ft-red-ink": "211 25 32",
          // Bad fill: white label 5.9:1 (the brand red #ed1c24 fails both inks).
          "--ft-bad": "200 16 46",
          // Placeholder text on white and paper (>= 4.5; was ink/45 at 3.1).
          "--ft-placeholder": "96 92 104",
          // The paper gradient: the press laid ink heavier at the foot.
          background:
            "linear-gradient(180deg, rgb(var(--ft-paper)) 0%, rgb(var(--ft-paper-2)) 100%)",
          color: "rgb(var(--ft-ink))",
          "-webkit-font-smoothing": "antialiased",
          textRendering: "optimizeLegibility",
        },
        // Focus: ink ring on paper and white (18:1), yellow where ink fills the surface.
        ".ft-app :focus-visible": {
          outline: "2px solid rgb(var(--ft-ink))",
          outlineOffset: "2px",
        },
        ".ft-app .ft-cover-ink :focus-visible, .ft-app .bg-ft-ink :focus-visible": {
          outlineColor: "rgb(var(--ft-yellow))",
        },
      })

      addComponents({
        // ── Ben-Day dots ───────────────────────────────────────────────────
        // The load-bearing texture of the whole system. `-color` tints the dots
        // with the current accent; `-mask` fades them out at the foot so a
        // section can dissolve into the paper instead of ending on a hard edge.
        ".ft-halftone": {
          backgroundImage:
            "radial-gradient(rgb(var(--ft-ink)) 1.2px, transparent 1.4px)",
          backgroundSize: "10px 10px",
        },
        ".ft-halftone-dense": {
          backgroundImage:
            "radial-gradient(rgb(var(--ft-ink)) 1.6px, transparent 1.8px)",
          backgroundSize: "8px 8px",
        },
        ".ft-halftone-light": {
          backgroundImage: "radial-gradient(#fff 1.6px, transparent 1.8px)",
          backgroundSize: "14px 14px",
        },
        ".ft-halftone-mask": {
          maskImage:
            "linear-gradient(180deg, #000 0%, #000 70%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(180deg, #000 0%, #000 70%, transparent 100%)",
        },
        // Faint ruled lines — the ghost of a newspaper's baseline grid.
        ".ft-newsprint": {
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0, transparent 27px, rgba(0,0,0,.04) 27px, rgba(0,0,0,.04) 28px)",
        },
        // Hazard stripes for the ticker rails.
        ".ft-stripes": {
          backgroundImage:
            "repeating-linear-gradient(45deg, rgb(var(--ft-yellow)) 0 16px, rgb(var(--ft-ink)) 16px 19px)",
        },

        // ── The dark cover ─────────────────────────────────────────────────
        ".ft-cover-ink": {
          background: "rgb(var(--ft-paper-dark))",
          color: "#fff",
        },

        // ── Long-form article body ─────────────────────────────────────────
        // The reader renders CKEditor-authored HTML, so every element has to be
        // styled by tag here — the editor emits no classes we control.
        ".ft-article": {
          fontFamily: "'Space Grotesk', Inter, ui-sans-serif, system-ui, sans-serif",
          fontSize: "18px",
          lineHeight: "1.75",
          color: "rgb(var(--ft-body))",
        },
        ".ft-article p": { margin: "0 0 22px" },
        ".ft-article h1": {
          fontFamily: "Bangers, Anton, ui-sans-serif, sans-serif",
          fontSize: "40px",
          lineHeight: "1.05",
          letterSpacing: ".02em",
          margin: "40px 0 16px",
        },
        ".ft-article h2": {
          fontFamily: "Bangers, Anton, ui-sans-serif, sans-serif",
          fontSize: "34px",
          lineHeight: "1.1",
          letterSpacing: ".02em",
          margin: "40px 0 16px",
        },
        ".ft-article h3": {
          fontFamily: "Bangers, Anton, ui-sans-serif, sans-serif",
          fontSize: "26px",
          margin: "32px 0 12px",
          letterSpacing: ".02em",
        },
        // A highlighter drawn straight onto the word.
        ".ft-article strong": {
          background: "rgb(var(--ft-yellow))",
          padding: "0 4px",
          fontWeight: "700",
        },
        ".ft-article a": {
          color: "rgb(var(--ft-pink))",
          textDecoration: "underline",
          textDecorationThickness: "2px",
          textUnderlineOffset: "3px",
        },
        ".ft-article ul, .ft-article ol": {
          margin: "0 0 22px",
          paddingLeft: "24px",
        },
        ".ft-article li": { margin: "0 0 8px" },
        ".ft-article img": {
          border: "2.5px solid rgb(var(--ft-ink))",
          borderRadius: "14px",
          boxShadow: "6px 6px 0 0 rgb(var(--ft-ink))",
          margin: "28px 0",
        },
        ".ft-article figcaption": {
          fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
          fontSize: "13px",
          textTransform: "uppercase",
          letterSpacing: ".04em",
          opacity: ".7",
          marginTop: "-16px",
          marginBottom: "28px",
        },
        ".ft-article blockquote": {
          fontFamily: "Fraunces, Georgia, serif",
          fontWeight: "700",
          fontStyle: "italic",
          fontSize: "30px",
          lineHeight: "1.2",
          color: "rgb(var(--ft-ink))",
          padding: "28px 0 28px 28px",
          borderLeft: "6px solid rgb(var(--ft-pink))",
          margin: "32px 0",
        },
        // The oversized comic initial that opens a story.
        ".ft-dropcap::first-letter": {
          fontFamily: "Bangers, Anton, ui-sans-serif, sans-serif",
          fontSize: "88px",
          lineHeight: ".85",
          float: "left",
          padding: "8px 12px 4px 0",
          color: "rgb(var(--ft-pink))",
          WebkitTextStroke: "2px rgb(var(--ft-ink))",
          paintOrder: "stroke fill",
        },

        // ── Ink-stroked display type ───────────────────────────────────────
        ".ft-ink-stroke": {
          WebkitTextStroke: "2.5px rgb(var(--ft-ink))",
          paintOrder: "stroke fill",
        },
        // The big pink section numeral.
        ".ft-stamp": {
          fontFamily: "Bangers, Anton, ui-sans-serif, sans-serif",
          fontSize: "64px",
          lineHeight: "1",
          color: "rgb(var(--ft-pink))",
          WebkitTextStroke: "2.5px rgb(var(--ft-ink))",
          paintOrder: "stroke fill",
        },

        // ── Pop-art scrollbar ──────────────────────────────────────────────
        ".ft-scroll::-webkit-scrollbar": { height: "10px", width: "10px" },
        ".ft-scroll::-webkit-scrollbar-track": {
          background: "rgb(var(--ft-paper-2))",
          borderRadius: "999px",
        },
        ".ft-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--ft-pink))",
          borderRadius: "999px",
          border: "2px solid rgb(var(--ft-ink))",
        },

        // ── Skeleton ───────────────────────────────────────────────────────
        // Static dashed placeholder: nothing pulses or shimmers.
        ".ft-skel": {
          background: "rgba(0,0,0,.04)",
          border: "2.5px dashed rgb(var(--ft-ink) / .45)",
          borderRadius: "14px",
        },

        // ── Pop 2 layout helpers ───────────────────────────────────────────
        // The container root (layout only; Modal/Toast portals reuse .ft-app
        // without it, so inline-size containment never collapses them).
        ".ft-cq": {
          containerType: "inline-size",
          containerName: "ft",
          fontWeight: "500",
        },
        // Content wrapper (replaces the undefined `ft-wrap-wide`).
        ".ft-wrap": {
          width: "100%",
          maxWidth: "1180px",
          marginLeft: "auto",
          marginRight: "auto",
          paddingLeft: "24px",
          paddingRight: "24px",
        },
        // Redacción is a work tool, so it fills the game window: no max width, only a gutter.
        ".ft-desk": {
          width: "100%",
          paddingLeft: "24px",
          paddingRight: "24px",
        },
        // Big-screen ladder: the wrap widens so every page follows.
        "@container ft (min-width: 1700px)": {
          ".ft-wrap": { maxWidth: "1560px" },
        },
        "@container ft (min-width: 2300px)": {
          ".ft-wrap": {
            maxWidth: "2160px",
            paddingLeft: "40px",
            paddingRight: "40px",
          },
          ".ft-desk": { paddingLeft: "40px", paddingRight: "40px" },
          ".ft-article": { fontSize: "20px" },
          ".ft-article p": { margin: "0 0 25px" },
          ".ft-article h1": { fontSize: "46px" },
          ".ft-article h2": { fontSize: "39px" },
          ".ft-article h3": { fontSize: "30px" },
          ".ft-article blockquote": { fontSize: "34px" },
        },
        // 4K at 100%: one more step so the page is not a band in the middle.
        "@container ft (min-width: 3200px)": {
          ".ft-wrap": { maxWidth: "2880px" },
        },
        // Hover lift: translate + tilt, never scale. Still under reduced motion.
        ".ft-lift": {
          transition: "transform .15s ease",
        },
        ".ft-lift:hover": {
          transform: "translate(-2px, -3px) rotate(-1deg)",
        },
        "@media (prefers-reduced-motion: reduce)": {
          ".ft-lift": { transition: "none" },
          ".ft-lift:hover": { transform: "none" },
        },
        // Small caps kicker: 12px floor, used only for datelines, kickers, chips.
        ".mi": {
          fontSize: "12px",
          lineHeight: "1.2",
          fontWeight: "700",
          letterSpacing: ".13em",
          textTransform: "uppercase",
        },
        // Form label: not caps.
        ".lt": {
          fontSize: "13px",
          lineHeight: "1.3",
          fontWeight: "700",
          letterSpacing: "0",
        },
      })
    }),

    // ════════════════════════════════════════════════════════════════════════
    // GOBIERNO DE TERAS (SmartRotom) — `.gt-app` scope root.
    //
    // Light-only: `colorScheme: light` is declared here and there is no
    // `[data-theme]` variant, because the warm paper IS the design. The app
    // therefore ignores the theme picker's mode.
    //
    // Two data-attributes on the root ARE honoured:
    //   data-accent="civic|navy|burgundy|gold"  — the institutional colour
    //   data-density="comfortable|compact"      — table/grid rhythm
    // ════════════════════════════════════════════════════════════════════════
    plugin(({ addBase, addComponents }) => {
      addBase({
        ".gt-app": {
          // paper surfaces (warm cream)
          "--gt-paper-bg": "236 229 214",
          "--gt-paper-0": "252 250 244",
          "--gt-paper-1": "246 241 230",
          "--gt-paper-2": "239 232 216",
          "--gt-paper-3": "230 221 201",
          "--gt-line": "220 211 189",
          "--gt-line-strong": "199 187 158",
          "--gt-line-soft": "231 223 205",
          // ink (warm near-black → faint)
          "--gt-ink-900": "42 37 23",
          "--gt-ink-800": "58 51 34",
          "--gt-ink-700": "76 68 48",
          "--gt-ink-600": "99 90 65",
          // 500 and 400 darkened to clear 4.5 on every paper (p3 included). The
          // ladder stays ordered: 600 darker than 500, 500 darker than 400.
          "--gt-ink-500": "100 92 64",
          "--gt-ink-400": "105 98 77",
          "--gt-ink-300": "184 174 142",
          // civic core
          "--gt-civic": "31 111 74",
          "--gt-civic-700": "24 90 60",
          "--gt-civic-600": "27 101 67",
          "--gt-civic-300": "111 174 143",
          "--gt-civic-tint": "228 238 231",
          "--gt-gold": "169 132 47",
          "--gt-gold-600": "146 112 38",
          // White-label fills: 700 is 4.71:1 with white at rest, 800 is 6.1:1 on hover.
          "--gt-gold-700": "142 111 40",
          "--gt-gold-800": "121 94 34",
          "--gt-gold-300": "216 185 110",
          "--gt-gold-tint": "241 233 211",
          // Gold as text (and the Gobierno department hue as text), >=4.5 on paper and tint.
          "--gt-gold-ink": "114 88 30",
          "--gt-gobierno-ink": "114 88 30",
          "--gt-urbanismo-ink": "136 74 44",
          // >=4.6 on paper-0..3 and on the hue's own 12-18% tint over them.
          "--gt-seguridad-ink": "42 80 141",
          "--gt-hacienda-ink": "26 92 61",
          "--gt-justicia-ink": "128 54 79",
          "--gt-poblacion-ink": "61 85 103",
          "--gt-ok-ink": "36 100 64",
          "--gt-warn-ink": "120 87 18",
          "--gt-info-ink": "50 92 138",
          // department hues — fixed identities, never themed
          "--gt-dep-urbanismo": "176 97 58",
          "--gt-dep-seguridad": "47 90 158",
          "--gt-dep-hacienda": "31 111 74",
          "--gt-dep-justicia": "138 58 85",
          "--gt-dep-poblacion": "77 107 130",
          "--gt-dep-gobierno": "169 132 47",
          // status — muted, so they sit on paper instead of shouting off it
          "--gt-ok": "46 125 82",
          "--gt-ok-tint": "227 239 230",
          "--gt-warn": "183 134 29",
          "--gt-warn-tint": "244 236 212",
          // Solid warn fill for white ink (the warn fill itself is 2.6:1 with white).
          "--gt-warn-strong": "151 110 24",
          "--gt-danger": "178 58 58",
          "--gt-danger-tint": "244 226 223",
          "--gt-info": "63 111 163",
          "--gt-info-tint": "227 234 242",
          // accent — defaults to civic green; data-accent swaps it below
          "--gt-accent": "31 111 74",
          "--gt-accent-strong": "24 90 60",
          "--gt-accent-tint": "228 238 231",
          // rhythm — data-density swaps these
          "--gt-gap": "16px",
          "--gt-row-py": "11px",
          colorScheme: "light",
        },
        '.gt-app[data-accent="navy"]': {
          "--gt-accent": "47 90 158",
          "--gt-accent-strong": "36 74 133",
          "--gt-accent-tint": "227 234 244",
        },
        '.gt-app[data-accent="burgundy"]': {
          "--gt-accent": "138 58 85",
          "--gt-accent-strong": "115 47 71",
          "--gt-accent-tint": "241 227 232",
        },
        // Gold accent: the fill for accent buttons takes white, so it uses the deep gold.
        // --gt-gold itself (seal ring, department colour) is unchanged.
        '.gt-app[data-accent="gold"]': {
          "--gt-accent": "142 111 40",
          "--gt-accent-strong": "121 94 34",
          "--gt-accent-tint": "243 236 214",
        },
        '.gt-app[data-density="compact"]': {
          "--gt-gap": "11px",
          "--gt-row-py": "7px",
        },
        ".gt-app ::selection": {
          background: "rgb(var(--gt-accent))",
          color: "#fff",
        },
        ".gt-app :focus-visible": {
          outline: "2px solid rgb(var(--gt-accent))",
          outlineOffset: "2px",
          borderRadius: "4px",
        },
      })

      addComponents({
        // The paper itself: a warm bloom from the top, a green wash at the
        // bottom, and a faint cross-hatched guilloché — the engraved security
        // pattern that makes the surface read as an official document rather
        // than a beige div. Fixed behind everything, never interactive.
        ".gt-paper": {
          position: "relative",
          isolation: "isolate",
          "&::before, &::after": {
            content: '""',
            position: "absolute",
            inset: "0",
            zIndex: "-1",
            pointerEvents: "none",
          },
          "&::before": {
            background:
              "radial-gradient(130% 80% at 50% -10%, rgba(169,132,47,.07), transparent 55%), radial-gradient(100% 70% at 100% 110%, rgba(31,111,74,.05), transparent 55%)",
          },
          "&::after": {
            opacity: ".5",
            backgroundImage:
              "repeating-linear-gradient(45deg, rgba(120,100,60,.025) 0 1px, transparent 1px 7px), repeating-linear-gradient(-45deg, rgba(120,100,60,.02) 0 1px, transparent 1px 9px)",
          },
        },

        // The engraved gold rule across the top of an official card.
        ".gt-edge-gold": {
          position: "relative",
          overflow: "hidden",
          "&::before": {
            content: '""',
            position: "absolute",
            left: "0",
            right: "0",
            top: "0",
            height: "3px",
            background:
              "linear-gradient(90deg, transparent, rgb(var(--gt-gold)), transparent)",
          },
        },

        // The department-coloured spine down a card's left edge. The colour
        // comes from `--gt-dep`, set inline by whatever knows the department.
        ".gt-spine": {
          position: "relative",
          "&::before": {
            content: '""',
            position: "absolute",
            left: "0",
            top: "0",
            bottom: "0",
            width: "3px",
            background: "var(--gt-dep, rgb(var(--gt-accent)))",
            borderTopLeftRadius: "inherit",
            borderBottomLeftRadius: "inherit",
          },
        },

        // The fine double rule that divides sections of a printed document.
        ".gt-rule": {
          border: "none",
          borderTop: "1px solid rgb(var(--gt-line-strong))",
          borderBottom: "1px solid rgb(var(--gt-line))",
          height: "3px",
          background: "transparent",
        },

        ".gt-scroll::-webkit-scrollbar": { width: "11px", height: "11px" },
        ".gt-scroll::-webkit-scrollbar-track": { background: "transparent" },
        ".gt-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--gt-line-strong))",
          borderRadius: "8px",
          border: "3px solid transparent",
          backgroundClip: "padding-box",
        },
        ".gt-scroll::-webkit-scrollbar-thumb:hover": {
          background: "rgb(var(--gt-ink-300))",
        },
      })
    }),
    // ── Rooker (SmartRotom) theme layer ────────────────────────────────────
    // "El nido social": a Twitter-faithful timeline. Scoped to `.rk-app`, with
    // THREE canvases where every other app has two — Claro, Tenue and Oscuro.
    // That is not an extra theme: the platform picker still decides light vs
    // dark, and when it says dark the reader picks *which* dark. Tenue is
    // the default (a desaturated navy — Twitter's "dim"); Oscuro is true black
    // for OLED. So `data-theme` carries the resolved canvas, never a preference
    // the app invented.
    //
    // `--rk-accent` is a runtime triplet the reader chooses from six. It is set
    // on the scope root by the Pantalla panel, and everything brand-coloured
    // derives from it through Tailwind's alpha channel — there is no second
    // place a brand colour is written down.
    plugin(({ addBase, addComponents }) => {
      // Constant across all three canvases. The five reaction hues and the two
      // action colours encode MEANING (a Retrino is green, a like is pink, live
      // is red), so they must not drift when the canvas or the accent changes.
      const constant = {
        "--rk-heart":    "249 24 128",
        "--rk-ball":     "244 33 46",
        "--rk-choque":   "255 212 0",
        "--rk-shiny":    "29 155 240",
        "--rk-fuego":    "255 122 0",
        "--rk-rt":       "0 186 124",
        "--rk-live":     "244 33 46",
        "--rk-verified": "29 155 240",
        // Defaults; the Pantalla panel overwrites both on the scope root.
        "--rk-accent":    "29 155 240",
        "--rk-accent-fg": "15 20 25",
        // The body face. Swapped to Hanken Grotesk when the reader picks Chirp.
        "--rk-font":
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif",
      }
      const dim = {
        "--rk-bg":          "21 32 43",
        "--rk-card":        "30 39 50",
        "--rk-elevated":    "40 51 64",
        "--rk-nav":         "rgb(21 32 43 / .85)",
        "--rk-hover":       "rgb(239 243 244 / .03)",
        "--rk-fg":          "247 249 249",
        // muted and subtle are one value on purpose: subtle is an alias of muted
        // (it was a duplicate before). Lifted so muted clears 4.5 on elevated.
        "--rk-fg-muted":    "143 156 168",
        "--rk-fg-subtle":   "143 156 168",
        "--rk-line":        "56 68 77",
        "--rk-line-strong": "84 99 110",
        // Accent AS TEXT, lightened toward white (accent weight 66%) to clear 4.5
        // on bg, card and elevated for all six accents.
        "--rk-accent-ink":  "color-mix(in srgb, rgb(var(--rk-accent)) 66%, white)",
        "--rk-ok-ink":      "0 186 124",
        "--rk-warn-ink":    "255 212 0",
        "--rk-bad-ink":     "248 108 117",
        "--rk-info-ink":    "39 160 241",
        "--rk-heart-ink":   "251 97 168",
        "--rk-fuego-ink":   "255 122 0",
      }
      const light = {
        "--rk-bg":          "255 255 255",
        "--rk-card":        "247 249 249",
        "--rk-elevated":    "239 243 244",
        "--rk-nav":         "rgb(255 255 255 / .85)",
        "--rk-hover":       "rgb(15 20 25 / .03)",
        "--rk-fg":          "15 20 25",
        "--rk-fg-muted":    "83 100 113",
        "--rk-fg-subtle":   "83 100 113",
        "--rk-line":        "239 243 244",
        "--rk-line-strong": "207 217 222",
        // Accent AS TEXT, darkened toward black (accent weight 50%).
        "--rk-accent-ink":  "color-mix(in srgb, rgb(var(--rk-accent)) 50%, black)",
        "--rk-ok-ink":      "0 127 85",
        "--rk-warn-ink":    "131 109 0",
        "--rk-bad-ink":     "217 29 41",
        "--rk-info-ink":    "22 115 179",
        "--rk-heart-ink":   "213 21 109",
        "--rk-fuego-ink":   "176 70 0",
      }
      const lightsout = {
        "--rk-bg":          "0 0 0",
        "--rk-card":        "22 24 28",
        "--rk-elevated":    "29 31 35",
        "--rk-nav":         "rgb(0 0 0 / .8)",
        "--rk-hover":       "rgb(231 233 234 / .03)",
        "--rk-fg":          "231 233 234",
        "--rk-fg-muted":    "132 136 141",
        "--rk-fg-subtle":   "132 136 141",
        "--rk-line":        "47 51 54",
        "--rk-line-strong": "62 65 68",
        // Accent AS TEXT, lightened toward white (accent weight 92%).
        "--rk-accent-ink":  "color-mix(in srgb, rgb(var(--rk-accent)) 92%, white)",
        "--rk-ok-ink":      "0 186 124",
        "--rk-warn-ink":    "255 212 0",
        "--rk-bad-ink":     "246 64 75",
        "--rk-info-ink":    "29 155 240",
        "--rk-heart-ink":   "249 43 138",
        "--rk-fuego-ink":   "255 122 0",
      }
      addBase({
        ".rk-app": { ...constant, ...dim, colorScheme: "dark" },
        '.rk-app[data-theme="light"]':     { ...light, colorScheme: "light" },
        '.rk-app[data-theme="lightsout"]': { ...lightsout, colorScheme: "dark" },
        ".rk-app ::selection": { background: "rgb(var(--rk-accent) / .3)" },
        // The accent is a runtime value set on the scope root, but a descendant can
        // also set its own --rk-accent. Derived vars resolve where they are DECLARED,
        // so each such descendant re-declares --rk-accent-ink for its canvas (the same
        // trick as the ChatApp scope above).
        '.rk-app [style*="--rk-accent"]': {
          "--rk-accent-ink": dim["--rk-accent-ink"],
        },
        '.rk-app[data-theme="light"] [style*="--rk-accent"]': {
          "--rk-accent-ink": light["--rk-accent-ink"],
        },
        '.rk-app[data-theme="lightsout"] [style*="--rk-accent"]': {
          "--rk-accent-ink": lightsout["--rk-accent-ink"],
        },
        // Focus: one scope-root rule. The outline uses the accent AS TEXT ink, which
        // clears 4.5 on every canvas, so it clears 3:1 on bg and card for all six accents.
        ".rk-app :focus-visible": {
          outline: "2px solid var(--rk-accent-ink)",
          outlineOffset: "2px",
        },
      })
      addComponents({
        ".rk-scroll": {
          scrollbarWidth: "thin",
          scrollbarColor: "rgb(var(--rk-line-strong)) transparent",
        },
        ".rk-scroll::-webkit-scrollbar": { width: "8px", height: "8px" },
        ".rk-scroll::-webkit-scrollbar-track": { background: "transparent" },
        ".rk-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--rk-line-strong))",
          borderRadius: "999px",
          border: "2px solid transparent",
          backgroundClip: "content-box",
        },
        ".rk-scroll::-webkit-scrollbar-thumb:hover": {
          background: "rgb(var(--rk-fg-subtle))",
        },
        // The horizontal event rail scrolls but must not show a bar.
        ".rk-rail": { scrollbarWidth: "none" },
        ".rk-rail::-webkit-scrollbar": { display: "none" },
      })
    }),

    // ══════════════════════════════════════════════════════════════════════
    // WIGGLYPOP (SmartRotom) — `.wp-app`
    // The bubbly marketplace. Light-only by design: the pink-cream page IS the
    // product, so there is no `data-theme` axis here (SMARTROTOM_V3.md §2b —
    // the app ignores the picker's mode, like Furret Today and Gobierno).
    //
    // The palette is declared as raw `R G B` triplets so Tailwind's
    // `<alpha-value>` works on every token (`border-wp-line/24`) AND so the
    // component classes below can read it from inside plugin CSS.
    // ══════════════════════════════════════════════════════════════════════
    plugin(({ addBase, addComponents }) => {
      addBase({
        ".wp-app": {
          "--wp-bg": "252 230 240",
          "--wp-bg-soft": "254 244 249",
          "--wp-panel": "255 255 255",
          "--wp-panel-2": "253 234 243",
          "--wp-cream": "255 242 230",
          "--wp-cream-deep": "255 226 204",
          "--wp-line": "214 142 178",
          "--wp-fg": "60 34 54",
          // Muted and subtle clear 4.5 on bg, bg-soft, panel-2, cream and white
          // (subtle stays lighter than muted).
          "--wp-fg-muted": "104 76 94",
          "--wp-fg-subtle": "124 94 112",
          "--wp-on-accent": "60 34 54",
          "--wp-accent": "242 99 160",
          "--wp-accent-strong": "223 63 137",
          "--wp-accent-light": "248 124 176",
          "--wp-teal": "18 192 176",
          "--wp-teal-deep": "10 156 142",
          "--wp-green": "17 179 154",
          "--wp-violet": "157 92 224",
          "--wp-violet-strong": "148 87 211",
          "--wp-amber": "245 166 35",
          "--wp-gold": "243 165 31",
          // Lightened a touch so the dark ink on the rose fill clears 4.5.
          "--wp-rose": "242 97 127",
          // Text inks (>=4.5 on white, bg, panel-2 and their tints).
          "--wp-teal-ink": "11 118 108",
          "--wp-violet-ink": "133 78 190",
          "--wp-gold-ink": "142 96 18",
          "--wp-comun-ink": "126 96 114",
          "--wp-accent-ink": "171 70 113",
          "--wp-rose-ink": "178 67 90",
          "--wp-green-ink": "11 119 103",
          "--wp-amber-ink": "142 96 20",
          "--wp-rarity-comun": "181 138 163",
          "--wp-rarity-raro": "18 192 176",
          "--wp-rarity-epico": "157 92 224",
          "--wp-rarity-legendario": "243 165 31",
          // Two corner glows over a vertical cream→pink wash. The glows are what
          // stop the page from reading as flat pink: warm pink top-right, the
          // money-teal bottom-left, so the page itself states the two accents.
          background:
            "radial-gradient(1100px 620px at 86% -10%, rgba(242,99,160,.12), transparent 60%), radial-gradient(900px 600px at -5% 108%, rgba(18,192,176,.10), transparent 55%), linear-gradient(180deg, rgb(var(--wp-bg-soft)), rgb(var(--wp-bg)) 82%)",
          backgroundAttachment: "fixed",
          color: "rgb(var(--wp-fg))",
          // 600 is the app's *resting* weight — not a heading trick. Nunito at
          // 400 looks anaemic on this page; the whole system is set semibold up.
          fontWeight: "600",
          "-webkit-font-smoothing": "antialiased",
        },
        // Accent-strong, not the accent: pink #f263a0 is 2.97:1 on white, strong is
        // 4.03 on white and 3.4+ on every page tint.
        ".wp-app :focus-visible": {
          outline: "3px solid rgb(var(--wp-accent-strong))",
          outlineOffset: "2px",
          borderRadius: "6px",
        },
      })

      addComponents({
        // ── The frosted panel ───────────────────────────────────────────────
        // White at 90% over the pink page + a saturation bump, so what shows
        // through stays candy-coloured instead of going grey.
        ".wp-glass": {
          background: "rgb(var(--wp-panel) / .9)",
          backdropFilter: "blur(8px) saturate(120%)",
          WebkitBackdropFilter: "blur(8px) saturate(120%)",
          border: "1px solid rgb(var(--wp-line) / .24)",
          boxShadow: "0 8px 22px -12px rgba(223,63,137,.22)",
        },
        // The top nav sits over scrolling cards and blurs harder than a panel.
        ".wp-chrome": {
          background: "rgb(var(--wp-panel) / .86)",
          backdropFilter: "blur(18px) saturate(140%)",
          WebkitBackdropFilter: "blur(18px) saturate(140%)",
        },
        // ── The primary gradient ────────────────────────────────────────────
        // One class, used by the primary button, the active nav/format tab and
        // the brand mark — they must always be the same pink or the chrome
        // stops reading as one object. Top-lit (light stop above), which is
        // what gives the pill its inflated look.
        // Both stops take the dark on-accent ink (accent-strong would not: 3.5).
        ".wp-grad-primary": {
          backgroundImage:
            "linear-gradient(180deg, rgb(var(--wp-accent-light)), rgb(var(--wp-accent)))",
        },
        ".wp-grad-mark": {
          backgroundImage:
            "linear-gradient(150deg, #fb8cc0, #ef4f97 62%, #e0418a)",
        },
        // ── Figures ─────────────────────────────────────────────────────────
        // Every price, balance, IV, level and count. Tabular numerals are what
        // keep a column of prices aligned; 800 is what makes them read as money
        // rather than as body copy. Non-negotiable on anything numeric.
        ".wp-num": {
          fontVariantNumeric: "tabular-nums",
          fontWeight: "800",
        },
        // ── Sprite backdrops ────────────────────────────────────────────────
        // The pastel wash behind every Pokémon sprite. Data-driven (the mon's
        // primary type picks one), so these are LITERAL classes selected through
        // the map in `_utils/spriteTheme.ts` — never `wp-bg-${type}`.
        ".wp-wall": { position: "relative", overflow: "hidden" },
        // The white bloom every wash carries at the top, so the sprite always
        // has light behind its head regardless of which wash it landed on.
        ".wp-wall::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          background:
            "radial-gradient(120% 80% at 50% 8%, rgba(255,255,255,.55), transparent 60%)",
        },
        ".wp-wall-classic": { backgroundImage: "linear-gradient(160deg,#fce7f1,#f8d9e8)" },
        ".wp-wall-forest":  { backgroundImage: "linear-gradient(160deg,#e5f3d9,#d7ecc9)" },
        ".wp-wall-ocean":   { backgroundImage: "linear-gradient(160deg,#dcf3f3,#cbeeee)" },
        ".wp-wall-volcano": { backgroundImage: "linear-gradient(160deg,#ffe6dc,#ffd5c5)" },
        ".wp-wall-space":   { backgroundImage: "linear-gradient(160deg,#e8e6fb,#dcd9f6)" },
        ".wp-wall-meadow":  { backgroundImage: "linear-gradient(160deg,#eaf4d8,#dcedc6)" },
        ".wp-wall-dusk":    { backgroundImage: "linear-gradient(160deg,#f0e2fb,#e7d3f6)" },
        ".wp-wall-cave":    { backgroundImage: "linear-gradient(160deg,#edecf2,#e1e0ea)" },
        ".wp-wall-rainbow": { backgroundImage: "linear-gradient(125deg,#fce0ee,#e7ecfb 50%,#dcf3ee)" },
        ".wp-wall-sakura":  { backgroundImage: "linear-gradient(160deg,#fde3ed,#fbd4e5)" },
        // The dot screen laid over a wash. Plum at 5% — any darker and it fights
        // the sprite it is supposed to sit behind.
        ".wp-dots": {
          backgroundImage:
            "radial-gradient(rgba(60,34,54,.05) 1px, transparent 1.6px)",
          backgroundSize: "18px 18px",
        },
        // The shiny / legendary bloom behind a sprite. Teal for shiny (it is the
        // same teal as money — a shiny IS value), gold for legendary.
        ".wp-burst-shiny": {
          background:
            "radial-gradient(60% 60% at 50% 42%, rgba(18,192,176,.26), transparent 70%)",
        },
        ".wp-burst-legend": {
          background:
            "radial-gradient(60% 60% at 50% 42%, rgba(243,165,31,.26), transparent 72%)",
        },
        // ── Sprites ─────────────────────────────────────────────────────────
        // Pixelated, with a warm-plum contact shadow so the sprite sits ON the
        // wash rather than floating over it.
        ".wp-sprite": {
          imageRendering: "pixelated",
          objectFit: "contain",
          filter: "drop-shadow(0 5px 6px rgba(180,110,150,.35))",
          pointerEvents: "none",
        },
        // The detail hero. The handoff drew smooth official artwork here, but the
        // only sprite source we actually have is the self-hosted Pixelmon manifest
        // (`utils/spriteUtils`) — there is no artwork endpoint. So the hero is the
        // same pixel sprite, upscaled and given a much deeper drop. Staying
        // pixelated is the honest call and reads as deliberate; smoothing it would
        // just be a blurry sprite pretending to be art.
        ".wp-sprite-hero": {
          imageRendering: "pixelated",
          objectFit: "contain",
          filter: "drop-shadow(0 24px 26px rgba(120,70,100,.35))",
        },
        // ── Scrollbars ──────────────────────────────────────────────────────
        ".wp-scroll::-webkit-scrollbar": { width: "11px", height: "11px" },
        ".wp-scroll::-webkit-scrollbar-track": { background: "transparent" },
        ".wp-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--wp-line) / .4)",
          borderRadius: "999px",
          border: "3px solid transparent",
          backgroundClip: "content-box",
        },
        ".wp-scroll::-webkit-scrollbar-thumb:hover": {
          background: "rgb(var(--wp-line) / .62)",
          backgroundClip: "content-box",
        },
        ".wp-noscroll": { scrollbarWidth: "none" },
        ".wp-noscroll::-webkit-scrollbar": { display: "none" },
      })
    }),

    // ══════════════════════════════════════════════════════════════════════
    // PASAPORTE (SmartRotom) — `.ps-app`
    // A state-issued travel document lying open on an immigration counter.
    //
    // FIXED CANVAS, and this is a design decision, not an omission: the desk is
    // always dark and the paper is always cream, in every platform theme. A
    // passport is a physical object — its pages do not turn dark because the OS
    // did. So the app never reads `useRotomMode()` (SMARTROTOM_V3.md §2b, same
    // stance as Furret Today's newsprint and Gobierno's warm paper).
    //
    // The `data-*` attributes on the root are DOCUMENT properties, not themes:
    //   data-motion    on | off — parks EVERY animation and transition inside the
    //                  app (the page turn, the loops, the peel) for readers who
    //                  want the book still. The layout sets it from
    //                  `useReducedMotion()` (stored choice, else the OS setting).
    //
    // Everything below that Tailwind cannot express — multi-layer security
    // print, the scalloped wax edge, buckram weave, holographic conic foil — is
    // a component class here rather than an inline style, so the pages stay
    // readable JSX. (Tailwind-only; the plugin IS the escape hatch.)
    // ══════════════════════════════════════════════════════════════════════
    plugin(({ addBase, addComponents }) => {
      addBase({
        ".ps-app": {
          // ── The desk ────────────────────────────────────────────────────
          // The desk is navy (2026-12 redesign), no longer walnut.
          "--ps-desk": "15 26 49",
          "--ps-desk-hi": "27 44 80",
          "--ps-desk-lo": "10 18 36",
          "--ps-chrome-fg": "246 244 240",
          "--ps-chrome-muted": "183 175 160",
          // Lifted to >= 4.5 on the lamp-lit desk top and on navy-deep/90 (stays
          // fainter than chrome-muted).
          "--ps-chrome-subtle": "172 167 156",
          "--ps-navy": "42 60 99",
          "--ps-navy-deep": "20 34 59",
          "--ps-navy-hi": "47 95 153",
          "--ps-gild": "200 162 75",
          "--ps-gild-hi": "244 227 161",
          "--ps-gild-lo": "138 106 35",
          "--ps-ribbon": "156 43 43",
          "--ps-ribbon-hi": "196 69 69",

          // ── The paper ───────────────────────────────────────────────────
          "--ps-paper": "239 230 214",
          "--ps-paper-2": "231 220 200",
          "--ps-paper-edge": "216 202 176",
          // The block of leaves seen edge-on. `leaf` is the lit top of a sheet, `leaf-shade`
          // the gap between two — alternating them is what reads as a *stack* rather than a
          // thick border, and `board` is the cover the stack sits on. See `.ps-leaves-*`.
          "--ps-leaf": "233 219 207",
          "--ps-leaf-shade": "170 158 148",
          "--ps-board": "8 41 84",
          "--ps-ink": "44 36 25",
          // ink-soft darkened and ink-faint lifted so faint stays lighter than soft
          // and reaches >= 4.5 on the paper, the Card and the foxed edge.
          "--ps-ink-soft": "72 63 51",
          "--ps-ink-faint": "91 82 69",
          // Gild as text (>= 4.5 on paper, Card, and the chip tint), and rarity inks.
          "--ps-gild-ink": "108 83 27",
          "--ps-tier-oro-ink": "118 88 22",
          "--ps-teal-ink": "43 100 114",
          // Modal scrim (was rgb(3 5 15 / .78) hard-coded).
          "--ps-scrim": "3 5 15",

          // ── Security inks (the chapter accents) ─────────────────────────
          "--ps-oxblood": "156 59 54",
          "--ps-oxblood-deep": "110 39 35",
          "--ps-teal": "47 111 126",
          "--ps-teal-deep": "36 75 86",
          "--ps-plum": "110 74 134",
          "--ps-plum-deep": "75 51 91",
          "--ps-olive": "106 120 56",
          "--ps-olive-deep": "68 75 39",
          "--ps-info": "43 74 114",
          "--ps-info-deep": "36 63 99",
          "--ps-rust": "160 85 34",
          "--ps-rust-deep": "122 63 22",
          "--ps-umber": "112 88 72",
          "--ps-umber-deep": "74 57 46",
          "--ps-ok": "63 125 84",
          "--ps-warn": "176 132 35",
          "--ps-bad": "162 58 50",

          // Default chapter accent. Every page overwrites this pair on its own
          // root — see `chapterVars()` in `_utils/chapters.ts`.
          "--ps-chapter": "156 59 54",
          "--ps-chapter-deep": "110 39 35",

          // ── Tiers ───────────────────────────────────────────────────────
          "--ps-tier-bronce": "196 126 58",
          "--ps-tier-plata": "159 176 189",
          "--ps-tier-oro": "227 169 43",
          "--ps-tier-platino": "111 202 214",
          "--ps-tier-diamante": "94 200 224",
          "--ps-tier-maestro": "154 106 214",

          // ── Print multipliers ───────────────────────────────────────────
          // `--ps-guilloche` scales the security line-work and `--ps-grain` the paper
          // fibre; both are fixed at the book's one look.
          "--ps-guilloche": ".5",
          "--ps-grain": ".07",

          // The fibre. One SVG turbulence, reused by the paper, the buckram and
          // the leather — the same noise at three scales and blend modes is what
          // makes them read as three materials rather than three gradients.
          "--ps-noise":
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",

          color: "rgb(var(--ps-chrome-fg))",
          // The desk: a navy cloth lit from above, with a fine woven grain (the
          // prototype's radial + warp/weft lines, folded into one background so
          // no pseudo-element is needed on the root).
          background:
            "repeating-linear-gradient(0deg, rgba(255,255,255,.011) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,.045) 0 1px, transparent 1px 3px), radial-gradient(120% 90% at 50% 0%, rgb(var(--ps-desk-hi)) 0%, rgb(var(--ps-desk)) 55%, rgb(var(--ps-desk-lo)) 100%)",
          "-webkit-font-smoothing": "antialiased",
        },

        // Motion off parks everything: the page turn, the loops, the peel, the
        // sheet entrances. A reader who asked for a still book gets one — state
        // changes are instant, nothing animates. (`.ps-app` is also the root of
        // anything re-themed through ThemedLayer, so portaled sheets obey too.)
        ".ps-app[data-motion='off'] *, .ps-app[data-motion='off'] *::before, .ps-app[data-motion='off'] *::after": {
          animation: "none !important",
          transition: "none !important",
        },
      })

      // Fewer leaves left on a side = a thinner stack. `.ps-leaves-l|r` is the full
      // twelve steps; these are the same stack at 3, 6 and 9 steps (class names are
      // literal at the call site — pick one from a literal map, never interpolate).
      const stackSteps = (side: 1 | -1, n: number) =>
        [
          ...Array.from({ length: n }, (_, i) => {
            const d = i + 1
            return `${side * d}px ${d}px 0 0 rgb(var(--ps-${d % 2 ? "leaf" : "leaf-shade"}))`
          }),
          `${side * (n + 4)}px ${n + 4}px 0 0 rgb(var(--ps-board))`,
        ].join(", ")
      const stacks: Record<string, { boxShadow: string }> = {}
      for (const n of [3, 6, 9]) {
        stacks[`.ps-leaves-r-${n}`] = { boxShadow: stackSteps(1, n) }
        stacks[`.ps-leaves-l-${n}`] = { boxShadow: stackSteps(-1, n) }
      }
      addComponents(stacks)

      addComponents({
        // ── The paper ─────────────────────────────────────────────────────
        // A soft page's surface: guilloché security print, the sheen off the top
        // edge, then the cream stock itself. The line-work is three repeating
        // gradients at different angles and centres — one alone reads as a
        // pattern, three reads as engraving.
        // Focus: gild ring on the desk (>= 4.5), ink ring on paper (>= 10:1).
        ".ps-app :focus-visible": {
          outline: "2px solid rgb(var(--ps-gild))",
          outlineOffset: "2px",
        },
        ".ps-app .ps-paper-surface :focus-visible": {
          outlineColor: "rgb(var(--ps-ink))",
        },
        ".ps-paper-surface": {
          background:
            "repeating-radial-gradient(circle at 20% 14%, transparent 0 7px, rgb(70 52 30 / calc(.05 * var(--ps-guilloche))) 7px 8px), repeating-radial-gradient(circle at 84% 90%, transparent 0 6px, rgb(40 58 80 / calc(.045 * var(--ps-guilloche))) 6px 7px), repeating-linear-gradient(68deg, transparent 0 13px, rgb(60 46 28 / calc(.03 * var(--ps-guilloche))) 13px 14px), radial-gradient(120% 90% at 50% 0%, rgba(255,255,255,.5), transparent 55%), linear-gradient(180deg, rgb(var(--ps-paper)), rgb(var(--ps-paper-2)))",
        },
        // Fibre, multiplied into the stock.
        ".ps-paper-surface::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          pointerEvents: "none",
          backgroundImage: "var(--ps-noise)",
          backgroundSize: "200px",
          mixBlendMode: "multiply",
          opacity: "var(--ps-grain)",
        },
        // Foxing at the edges — the faint browning of stored paper.
        ".ps-paper-surface::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          pointerEvents: "none",
          boxShadow:
            "inset 0 0 60px rgba(120,90,40,.18), inset 0 0 12px rgba(80,60,20,.25)",
        },
        // Gutter shade. A bound book is darker where it folds; without this the
        // spread reads as two flat rectangles instead of one open book.
        ".ps-gutter-l": {
          boxShadow: "inset -34px 0 46px -30px rgba(74,56,30,.6)",
        },
        ".ps-gutter-r": {
          boxShadow: "inset 34px 0 46px -30px rgba(74,56,30,.6)",
        },

        // ── Ruled paper ───────────────────────────────────────────────────
        // Forms and lists on the page are RULED like a printed document, not boxed:
        // a hairline between consecutive rows. The only boxes left are objects
        // (carné, photo, slips).
        ".ps-ruled > * + *": {
          borderTop: "1px solid rgb(var(--ps-ink) / .22)",
        },
        ".ps-rule-b": { borderBottom: "1px solid rgb(var(--ps-ink) / .22)" },
        ".ps-rule-t": { borderTop: "1px solid rgb(var(--ps-ink) / .22)" },

        // ── Corner peel ───────────────────────────────────────────────────
        // The turned-up corner on a spread. `--peel` is the size of the lifted
        // triangle: 0 at rest, 30px on hover/focus, and written straight onto the
        // element by the pointer handler while the corner is dragged (an inline
        // `--peel` beats the class value, so the drag needs no React state).
        // Put it on the 64px handle; `-next` sits at the right edge, `-prev` at the
        // left, `-cover` is the next-corner of the closed navy cover.
        ".ps-peel": {
          "--peel": "0px",
          touchAction: "none",
        },
        ".ps-peel:hover, .ps-peel:focus-visible": { "--peel": "30px" },
        ".ps-peel::after": {
          content: '""',
          position: "absolute",
          bottom: "0",
          width: "var(--peel)",
          height: "var(--peel)",
          transition: "width .16s, height .16s",
          boxShadow: "-3px -3px 9px rgba(40,25,5,.28)",
        },
        ".ps-peel-next::after": {
          right: "0",
          background:
            "linear-gradient(315deg, #d9ccb0 0 50%, #fbf5e6 51%, #e9dec7 100%)",
          borderRadius: "4px 0 0 0",
        },
        ".ps-peel-prev::after": {
          left: "0",
          background:
            "linear-gradient(45deg, #d9ccb0 0 50%, #fbf5e6 51%, #e9dec7 100%)",
          borderRadius: "0 4px 0 0",
          boxShadow: "3px -3px 9px rgba(40,25,5,.28)",
        },
        ".ps-peel-cover::after": {
          background:
            "linear-gradient(315deg, #efe6d6 0 50%, #22335a 51%, #1a2a4c 100%)",
        },

        // ── UV lamp ───────────────────────────────────────────────────────
        // Lamp on = `data-uv="on"` on the book root (React state, per visit). The
        // paper turns lilac, the security print glows teal and a watermark runs
        // along the top of every leaf that carries `.ps-uv-mark`. Off, none of
        // these selectors match, so the classes cost nothing.
        "[data-uv='on'] .ps-uv-desk": {
          background:
            "radial-gradient(120% 90% at 50% 0%, #1b1450 0%, #0b0828 55%, #05041a 100%)",
        },
        "[data-uv='on'] .ps-uv-paper": {
          background:
            "repeating-radial-gradient(circle at 18% 118%, transparent 0 7px, rgba(20,190,160,.16) 7px 8px), repeating-radial-gradient(circle at 86% -22%, transparent 0 6px, rgba(140,90,255,.14) 6px 7px), linear-gradient(180deg, #e9e2f2, #dcd3ea 60%, #d3c9e4)",
        },
        "[data-uv='on'] .ps-uv-mark::before": {
          content:
            '"GOBIERNO·DE·TERAS·CONTROL·DE·FRONTERAS·GOBIERNO·DE·TERAS·CONTROL·DE·FRONTERAS·GOBIERNO·DE·TERAS·CONTROL·DE·FRONTERAS·GOBIERNO·DE·TERAS"',
          position: "absolute",
          zIndex: "3",
          left: "0",
          right: "0",
          top: "4px",
          fontFamily: '"Spline Sans Mono", ui-monospace, monospace',
          fontSize: "7px",
          fontWeight: "600",
          letterSpacing: ".3em",
          whiteSpace: "nowrap",
          overflow: "hidden",
          color: "#0f8a74",
          textAlign: "center",
          pointerEvents: "none",
        },
        "[data-uv='on'] .ps-uv-glow": {
          filter: "drop-shadow(0 0 5px rgba(40,220,180,.85))",
        },
        // Only shown under the lamp (the `Verificado · fecha · GOB·TERAS` line).
        ".ps-uv-only": { display: "none" },
        "[data-uv='on'] .ps-uv-only": { display: "block" },

        // ── Thickness ─────────────────────────────────────────────────────
        // The passport is a BLOCK, not a sheet. A single shadow under a leaf reads as
        // paper; what reads as a bound book is the stack seen edge-on — so this is
        // twelve hard 1px shadow steps ALTERNATING lit-leaf / shade, each offset one
        // more pixel diagonally, and then a 16px slab of the cover board underneath.
        // Hard 0-blur steps are the whole trick: blur them and it collapses back into a
        // smudge. The steps run away from the spine, so the two sides mirror — a right
        // leaf stacks to the right, a left leaf to the left, and the gutter stays clean.
        ".ps-leaves-r": {
          boxShadow: [
            "1px 1px 0 0 rgb(var(--ps-leaf))",
            "2px 2px 0 0 rgb(var(--ps-leaf-shade))",
            "3px 3px 0 0 rgb(var(--ps-leaf))",
            "4px 4px 0 0 rgb(var(--ps-leaf-shade))",
            "5px 5px 0 0 rgb(var(--ps-leaf))",
            "6px 6px 0 0 rgb(var(--ps-leaf-shade))",
            "7px 7px 0 0 rgb(var(--ps-leaf))",
            "8px 8px 0 0 rgb(var(--ps-leaf-shade))",
            "9px 9px 0 0 rgb(var(--ps-leaf))",
            "10px 10px 0 0 rgb(var(--ps-leaf-shade))",
            "11px 11px 0 0 rgb(var(--ps-leaf))",
            "12px 12px 0 0 rgb(var(--ps-leaf-shade))",
            "16px 16px 0 0 rgb(var(--ps-board))",
          ].join(", "),
        },
        ".ps-leaves-l": {
          boxShadow: [
            "-1px 1px 0 0 rgb(var(--ps-leaf))",
            "-2px 2px 0 0 rgb(var(--ps-leaf-shade))",
            "-3px 3px 0 0 rgb(var(--ps-leaf))",
            "-4px 4px 0 0 rgb(var(--ps-leaf-shade))",
            "-5px 5px 0 0 rgb(var(--ps-leaf))",
            "-6px 6px 0 0 rgb(var(--ps-leaf-shade))",
            "-7px 7px 0 0 rgb(var(--ps-leaf))",
            "-8px 8px 0 0 rgb(var(--ps-leaf-shade))",
            "-9px 9px 0 0 rgb(var(--ps-leaf))",
            "-10px 10px 0 0 rgb(var(--ps-leaf-shade))",
            "-11px 11px 0 0 rgb(var(--ps-leaf))",
            "-12px 12px 0 0 rgb(var(--ps-leaf-shade))",
            "-16px 16px 0 0 rgb(var(--ps-board))",
          ].join(", "),
        },

        // ── The cover ─────────────────────────────────────────────────────
        // Navy buckram: a woven cloth, so the noise is crossed with a fine warp
        // and weft rather than used alone.
        ".ps-buckram::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          pointerEvents: "none",
          mixBlendMode: "overlay",
          opacity: ".55",
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(255,255,255,.05) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(0,0,0,.07) 0 1px, transparent 1px 3px), var(--ps-noise)",
          backgroundSize: "auto, auto, 240px",
        },
        // The embossed double gold rule stamped into the cloth.
        ".ps-emboss::before": {
          content: '""',
          position: "absolute",
          inset: "18px",
          borderRadius: "3px",
          border: "1px solid rgb(var(--ps-gild) / .5)",
          boxShadow:
            "inset 0 0 0 5px rgb(var(--ps-gild) / .22), inset 0 1px 0 rgba(255,255,255,.06), inset 0 0 38px rgba(0,0,0,.5)",
          pointerEvents: "none",
        },

        // ── Gold foil type ────────────────────────────────────────────────
        // Hot-stamped lettering. The gradient runs light→leaf→shadow→light so
        // the glyph has a lit top edge and a lit bottom edge, like real foil
        // catching the lamp twice.
        ".ps-foil": {
          background:
            "linear-gradient(180deg, rgb(var(--ps-gild-hi)), rgb(var(--ps-gild)) 45%, rgb(var(--ps-gild-lo)) 75%, rgb(var(--ps-gild-hi)))",
          "-webkit-background-clip": "text",
          backgroundClip: "text",
          "-webkit-text-fill-color": "transparent",
          filter:
            "drop-shadow(0 1px 0 rgba(0,0,0,.45)) drop-shadow(0 0 8px rgba(244,227,161,.25))",
        },

        // ── The wax seal ──────────────────────────────────────────────────
        // The scalloped edge of a struck seal. This clip-path is the shape of
        // the whole Medallas chapter, so it lives here once rather than being
        // pasted into each component.
        ".ps-wax": {
          clipPath:
            "polygon(50% 0,61% 6%,72% 3%,78% 14%,90% 16%,90% 28%,99% 36%,93% 47%,100% 57%,90% 64%,93% 76%,81% 80%,79% 92%,67% 90%,58% 99%,48% 91%,37% 97%,30% 86%,18% 86%,18% 74%,8% 67%,15% 57%,7% 46%,16% 38%,12% 26%,24% 23%,27% 11%,39% 14%,46% 4%)",
          background:
            "radial-gradient(circle at 38% 32%, rgba(255,255,255,.35), transparent 45%), radial-gradient(circle at 50% 50%, color-mix(in srgb, rgb(var(--ps-seal)) 88%, #fff), rgb(var(--ps-seal)) 60%, color-mix(in srgb, rgb(var(--ps-seal)) 70%, #000))",
          boxShadow:
            "0 2px 4px rgba(0,0,0,.35), inset 0 0 0 2px rgba(255,255,255,.25), inset 0 -4px 10px rgba(0,0,0,.35)",
        },
        // An unstruck seal: a blind-embossed depression in the paper, not a
        // greyed-out disc. It is pressed IN (light from below, shadow above),
        // which is the opposite of every other lit surface here.
        ".ps-wax-blank": {
          clipPath: "circle(46%)",
          background:
            "radial-gradient(circle at 50% 38%, rgba(255,255,255,.4), rgba(120,104,78,.16))",
          boxShadow:
            "inset 0 2px 5px rgba(80,62,30,.4), inset 0 -2px 4px rgba(255,255,255,.5)",
        },

        // ── Metal ─────────────────────────────────────────────────────────
        // A struck coin, for logro medals and ladder pips. Reads `--ps-metal`.
        ".ps-coin": {
          background:
            "radial-gradient(circle at 38% 30%, rgba(255,255,255,.55), transparent 46%), radial-gradient(circle at 50% 52%, color-mix(in srgb, rgb(var(--ps-metal)) 82%, #fff), rgb(var(--ps-metal)) 58%, color-mix(in srgb, rgb(var(--ps-metal)) 68%, #000))",
          boxShadow:
            "0 2px 4px rgba(0,0,0,.32), inset 0 0 0 2px rgba(255,255,255,.28), inset 0 -3px 7px rgba(0,0,0,.34)",
        },
        ".ps-coin-blank": {
          background:
            "radial-gradient(circle at 50% 38%, rgba(255,255,255,.45), rgba(150,135,105,.18))",
          boxShadow:
            "inset 0 2px 5px rgba(80,62,30,.38), inset 0 -2px 4px rgba(255,255,255,.55)",
        },

        // ── Holography ────────────────────────────────────────────────────
        // The one place the document is allowed a saturated rainbow: a hologram
        // is *supposed* to look out of place on paper. That is what makes it
        // read as a security feature and not as decoration.
        ".ps-holo": {
          background:
            "conic-gradient(from 0deg, #06b6d4, #a855f7, #84cc16, #f97316, #06b6d4)",
        },
        // The season seal's foil: the same trick in gold, so it reads as struck
        // metal rather than as a hologram.
        ".ps-holo-gold": {
          background:
            "conic-gradient(from 0deg, rgb(var(--ps-gild)), #fff6d8, rgb(var(--ps-gild-lo)), rgb(var(--ps-gild)), #fff6d8, rgb(var(--ps-gild-lo)), rgb(var(--ps-gild)))",
        },
        // A holographic border with a transparent core — used for the overprint
        // that appears on the pages during inspection.
        ".ps-holo-ring": {
          background:
            "linear-gradient(#0000,#0000) padding-box, conic-gradient(from 0deg, #06b6d4, #a855f7, #84cc16, #06b6d4) border-box",
          border: "3px solid transparent",
          mixBlendMode: "multiply",
        },

        // ── Inspection ────────────────────────────────────────────────────
        ".ps-grid-glow": {
          backgroundImage:
            "linear-gradient(rgb(var(--ps-teal) / .06) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--ps-teal) / .06) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        },
        ".ps-beam": {
          background:
            "linear-gradient(180deg, transparent, rgb(var(--ps-teal) / .22), transparent)",
          mixBlendMode: "screen",
        },

        // ── Figures ───────────────────────────────────────────────────────
        // Every number on the document is tabular. A passport whose digits
        // shift width between two rows is not a passport.
        ".ps-num": { fontVariantNumeric: "tabular-nums" },

        // ── Loading ───────────────────────────────────────────────────────
        ".ps-skeleton": {
          background:
            "linear-gradient(90deg, rgb(var(--ps-ink) / .1), rgb(var(--ps-ink) / .18), rgb(var(--ps-ink) / .1))",
          backgroundSize: "200% 100%",
        },

        // ── Scrollbars ────────────────────────────────────────────────────
        ".ps-scroll::-webkit-scrollbar": { width: "10px", height: "10px" },
        ".ps-scroll::-webkit-scrollbar-track": { background: "transparent" },
        ".ps-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--ps-ink) / .22)",
          borderRadius: "999px",
          border: "3px solid transparent",
          backgroundClip: "content-box",
        },
        ".ps-scroll::-webkit-scrollbar-thumb:hover": {
          background: "rgb(var(--ps-ink) / .4)",
          backgroundClip: "content-box",
        },
      })
    }),
    // ── MewTube + MewTwitch redesign (plan D-02, D-30) ─────────────────────
    // One scope root per app: dark colour scheme, page background, body font,
    // the single focus ring, selection colour and a thin scrollbar.
    plugin(({ addBase }) => {
      addBase({
        ".mtb-app": {
          colorScheme: "dark",
          backgroundColor: "#0f080d",
          color: "#faf5f8",
          fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(255,220,240,.3) transparent",
        },
        ".mtb-app :focus-visible": {
          outline: "2px solid #f9a8d4",
          outlineOffset: "2px",
        },
        ".mtb-app ::selection": { backgroundColor: "rgba(236,72,153,.3)" },
        ".mtw-app": {
          colorScheme: "dark",
          backgroundColor: "#03050f",
          color: "#f8fafc",
          fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
          fontVariantNumeric: "tabular-nums",
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(255,255,255,.22) transparent",
        },
        ".mtw-app :focus-visible": {
          outline: "2px solid #d8b4fe",
          outlineOffset: "2px",
        },
        ".mtw-app ::selection": { backgroundColor: "rgba(168,85,247,.3)" },
      })
    }),
    // GOBIERNO — «Boletín oficial» (SmartRotom). Scope root `.gb-app`: an official gazette on warm
    // paper. The kit's vars and component classes live here, ported from the approved design kit
    // (.sdd/staging-gobierno/design/src/kit.css) and scoped under `.gb-app`; nothing global. `.gb-app` is a
    // size container named `gb`, so the three window variants are container queries on it, never
    // `theme.screens` (a raw height/media screen kills every min-[]/max-[] variant in the app). Container
    // queries cannot restyle their own container, so the per-size `--pad`/`--rowy`/font-size overrides
    // target `.gb-app > *`. Text floor is 11 px. The shell gives the root its height (h-[100dvh]).
    plugin(
      ({ addBase, addComponents, addVariant }) => {
        addVariant("gbq-narrow", "@container gb (max-width: 1180px)")
        addVariant("gbq-short", "@container gb (max-height: 560px)")
        addVariant("gbq-phone", "@container gb (max-width: 720px)")
        addBase([
        { "@keyframes gb-thud": { "from": { transform: "rotate(-9deg) scale(1.7)", opacity: "0" }, "to": { transform: "rotate(-5deg) scale(1)", opacity: "1" } } },
        { "@keyframes gb-spin": { "to": { transform: "rotate(1turn)" } } },
        { "@keyframes gb-pulse": { "50%": { opacity: ".45" } } },
        { "@keyframes gb-pop": { "from": { transform: "translateY(8px)", opacity: "0" } } },
        ])
        addComponents([
        { ".gb-app": { "--g": "#F3F0E6", "--p": "#FFFDF7", "--i": "#1A1814", "--m": "#57523F", "--h": "#CFC8B4", "--h2": "#E4DECB", "--hv": "#E9E4D4", "--ok": "#1D6B47", "--bad": "#A8322E", "--pend": "#855608", "--live": "#2B5599", "--gold": "#7D6220", "--neu": "#57523F", "--serif": "'Newsreader',Georgia,serif", "--sans": "'Public Sans',system-ui,sans-serif", "--mono": "'IBM Plex Mono',ui-monospace,monospace", "--pad": "28px", "--rowy": "13px", containerType: "size", containerName: "gb", height: "100vh", minHeight: "400px", display: "flex", flexDirection: "column", background: "var(--g)", color: "var(--i)", font: "14px/1.4 var(--sans)", overflow: "hidden", position: "relative" } },
        { ".gb-app *": { boxSizing: "border-box" } },
        { ":where(.gb-app) button": { font: "inherit", color: "inherit", cursor: "pointer", background: "none", border: "0", padding: "0", textAlign: "left" } },
        { ".gb-app button:focus-visible, .gb-app a:focus-visible, .gb-app input:focus-visible, .gb-app select:focus-visible, .gb-app textarea:focus-visible": { outline: "2px solid var(--ok)", outlineOffset: "2px" } },
        { ":where(.gb-app) a": { color: "var(--ok)", textUnderlineOffset: "2px" } },
        { ":where(.gb-app) a:hover": { color: "#124A31" } },
        { ":where(.gb-app) :is(h1,h2,h3,p)": { margin: "0" } },
        { ".gb-app .scroll": { overflowY: "auto", scrollbarWidth: "thin", scrollbarColor: "#B9B29C transparent", minHeight: "0" } },
        { ".gb-app .ic": { width: "18px", height: "18px", flex: "none", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" } },
        { ".gb-app .mono": { fontFamily: "var(--mono)" } },
        { ".gb-app .serif": { fontFamily: "var(--serif)" } },
        { ".gb-app .mut": { color: "var(--m)" } },
        { ".gb-app .gb-b": { fontWeight: "700" } },
        { ".gb-app .nowrap": { whiteSpace: "nowrap" } },
        { ".gb-app .gb-grow": { flex: "1", minWidth: "0" } },
        { ".gb-app .right": { marginLeft: "auto" } },
        { ".gb-app .kick": { font: "500 11px/1.3 var(--mono)", letterSpacing: ".12em", textTransform: "uppercase", color: "var(--m)" } },
        { ".gb-app .h1": { font: "600 36px/1 var(--serif)", letterSpacing: "-.015em" } },
        { ".gb-app .h2": { font: "600 30px/1.12 var(--serif)", letterSpacing: "-.015em", textWrap: "balance" } },
        { ".gb-app .h3": { font: "600 20px/1.2 var(--serif)" } },
        { ".gb-app .lead": { font: "400 18px/1.45 var(--serif)", textWrap: "pretty" } },
        { ".gb-app .sub": { color: "var(--m)", marginTop: "6px" } },
        { ".gb-app .ell": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
        { ".gb-app .hstack": { display: "flex", alignItems: "center", gap: "10px" } },
        { ".gb-app .vstack": { display: "flex", flexDirection: "column", gap: "10px" } },
        { ".gb-app .gb-wrap": { flexWrap: "wrap" } },
        { ".gb-app .mast": { display: "flex", alignItems: "center", gap: "20px", padding: "12px var(--pad) 10px", flex: "none" } },
        { ".gb-app .mast .ttl": { font: "600 23px/1.1 var(--serif)", letterSpacing: "-.01em", whiteSpace: "nowrap" } },
        { ".gb-app .mast .ed": { font: "400 11px/1.3 var(--mono)", letterSpacing: ".08em", textTransform: "uppercase", color: "var(--m)", whiteSpace: "nowrap" } },
        { ".gb-app .mast>div, .gb-app .mast .seal": { flex: "none" } },
        { ".gb-app .srch": { minWidth: "180px" } },
        { ".gb-app .areas": { marginLeft: "auto", display: "flex", gap: "22px", font: "400 18px/1 var(--serif)" } },
        { ".gb-app .areas button": { padding: "9px 2px", borderBottom: "3px solid transparent", color: "var(--m)" } },
        { ".gb-app .areas button:hover": { color: "var(--i)" } },
        { ".gb-app .areas button[aria-current]": { borderColor: "var(--ok)", fontWeight: "700", color: "var(--i)" } },
        { ".gb-app .srch": { display: "flex", alignItems: "center", gap: "10px", width: "300px", height: "40px", padding: "0 12px!important", background: "var(--p)!important", border: "1px solid var(--i)!important", borderRadius: "2px", color: "var(--m)!important" } },
        { ".gb-app .srch:hover": { background: "#fff!important" } },
        { ".gb-app .me": { display: "flex", alignItems: "center", gap: "10px", padding: "4px!important", borderRadius: "2px", flex: "none" } },
        { ".gb-app .me .who2": { display: "flex", flexDirection: "column", lineHeight: "1.25" } },
        { ".gb-app .srch .tx": { overflow: "hidden", textOverflow: "ellipsis" } },
        { ".gb-app .me:hover": { background: "var(--hv)" } },
        { ".gb-app .bell": { position: "relative", display: "grid", placeItems: "center", width: "40px", height: "40px", flex: "none", borderRadius: "2px" } },
        { ".gb-app .bell:hover": { background: "var(--hv)" } },
        { ".gb-app .bell .n": { position: "absolute", top: "2px", right: "0", minWidth: "17px", height: "17px", padding: "0 4px", display: "grid", placeItems: "center", background: "var(--bad)", color: "#fff", font: "600 11px var(--mono)", borderRadius: "9px" } },
        { ".gb-app .notif-x": { position: "absolute", inset: "0", zIndex: "14", cursor: "default" } },
        { ".gb-app .notif": { position: "absolute", top: "62px", right: "var(--pad)", zIndex: "15", width: "380px", maxWidth: "calc(100% - 2*var(--pad))", maxHeight: "calc(100% - 80px)", overflowY: "auto", background: "var(--p)", border: "1px solid var(--i)", boxShadow: "5px 5px 0 rgba(26,24,20,.18)" } },
        { ".gb-app .notif .nh": { display: "flex", alignItems: "center", gap: "12px", padding: "12px 16px", borderBottom: "2px solid var(--i)" } },
        { ".gb-app .notif .ni": { display: "flex", alignItems: "flex-start", gap: "10px", width: "100%", padding: "11px 16px", textAlign: "left", borderBottom: "1px solid var(--h2)" } },
        { ".gb-app .notif .ni:last-child": { borderBottom: "0" } },
        { ".gb-app .notif .ni:hover": { background: "var(--hv)" } },
        { ".gb-app .notif .ni .dot": { marginTop: "7px", flex: "none" } },
        { ".gb-app .notif .ni .t": { display: "block", fontWeight: "600", lineHeight: "1.3" } },
        { ".gb-app .notif .ni .s": { display: "block", fontSize: "12.5px", color: "var(--m)", marginTop: "2px" } },
        { ".gb-app .notif .ne": { padding: "18px 16px" } },
        { ".gb-app .rule2": { height: "3px", borderTop: "3px solid var(--i)", borderBottom: "1px solid var(--i)", boxSizing: "content-box", flex: "none" } },
        { ".gb-app .offline": { display: "flex", alignItems: "center", gap: "12px", padding: "8px var(--pad)", background: "var(--i)", color: "var(--p)", fontSize: "13.5px", flex: "none" } },
        { ".gb-app .offline .btn": { borderColor: "var(--p)", color: "var(--p)" } },
        { ".gb-app .body": { flex: "1", minHeight: "0", display: "flex" } },
        { ".gb-app .sum": { width: "212px", flex: "none", display: "flex", flexDirection: "column", gap: "2px", padding: "20px 14px 16px", borderRight: "1px solid var(--h)" } },
        { ".gb-app .sum .kick": { padding: "0 8px 8px" } },
        { ".gb-app .nv": { display: "flex", alignItems: "center", gap: "10px", height: "40px", padding: "0 8px!important", borderRadius: "2px", fontSize: "15px", width: "100%" } },
        { ".gb-app .nv:hover": { background: "var(--hv)" } },
        { ".gb-app .nv[aria-current]": { background: "var(--i)", color: "var(--p)", fontWeight: "700" } },
        { ".gb-app .nv .n": { font: "400 12px var(--mono)", marginLeft: "auto" } },
        { ".gb-app .nv .ic": { opacity: ".85" } },
        { ".gb-app .sum .foot": { marginTop: "auto", padding: "12px 8px 0", borderTop: "1px solid var(--h)" } },
        { ".gb-app .sum .clock": { font: "500 26px/1.1 var(--serif)", fontVariantNumeric: "tabular-nums" } },
        { ".gb-app .view": { flex: "1", minWidth: "0", display: "flex", flexDirection: "column", minHeight: "0" } },
        { ".gb-app .split": { flex: "1", minHeight: "0", display: "flex" } },
        { ".gb-app .lst": { width: "452px", flex: "none", display: "flex", flexDirection: "column", borderRight: "1px solid var(--h)", minHeight: "0" } },
        { ".gb-app .lst .hd": { padding: "22px 24px 0" } },
        { ".gb-app .lst .rows": { flex: "1", marginTop: "10px", borderTop: "1px solid var(--i)" } },
        { ".gb-app .det": { flex: "1", minWidth: "0", display: "flex", flexDirection: "column", background: "var(--p)", minHeight: "0", position: "relative" } },
        { ".gb-app .bar .more, .gb-app .menu": { display: "none" } },
        { ".gb-app .menu": { position: "absolute", left: "18px", bottom: "56px", zIndex: "5", flexDirection: "column", minWidth: "230px", background: "var(--p)", border: "1px solid var(--i)", boxShadow: "4px 4px 0 rgba(26,24,20,.18)" } },
        { ".gb-app .menu button": { height: "38px", padding: "0 14px", fontWeight: "600", borderBottom: "1px solid var(--h2)" } },
        { ".gb-app .menu button:hover": { background: "var(--hv)" } },
        { ".gb-app .menu button:disabled": { color: "#8F8973", cursor: "not-allowed", background: "none" } },
        { ".gb-app .det .bd": { flex: "1", padding: "26px 40px 22px", position: "relative" } },
        { ".gb-app .det .bar": { display: "flex", alignItems: "center", gap: "10px", minHeight: "72px", padding: "14px 40px", borderTop: "2px solid var(--i)", flex: "none", flexWrap: "wrap" } },
        { ".gb-app .back": { display: "none!important" } },
        { ".gb-app .page": { flex: "1", padding: "24px var(--pad) 32px" } },
        { ".gb-app .page>.in": { maxWidth: "1180px" } },
        { ".gb-app .pghd": { display: "flex", alignItems: "flex-end", gap: "16px", flexWrap: "wrap", paddingBottom: "14px", borderBottom: "1px solid var(--i)", marginBottom: "0" } },
        { ".gb-app .row": { display: "grid", gridTemplateColumns: "84px minmax(0,1fr) auto", gap: "12px", width: "100%", padding: "var(--rowy) 24px!important", borderBottom: "1px solid var(--h)!important" } },
        { ".gb-app .row:hover": { background: "#FBF8EE" } },
        { ".gb-app .row[aria-current]": { background: "var(--p)" } },
        { ".gb-app .row .id": { font: "600 13px var(--mono)" } },
        { ".gb-app .row .k": { font: "400 11px var(--mono)", letterSpacing: ".04em", textTransform: "uppercase", color: "var(--m)", marginTop: "3px" } },
        { ".gb-app .row .t": { font: "600 18px/1.2 var(--serif)" } },
        { ".gb-app .row .s": { fontSize: "13px", color: "var(--m)", marginTop: "3px" } },
        { ".gb-app .row .t, .gb-app .row .s, .gb-app .row .id, .gb-app .row .k": { display: "block" } },
        { ".gb-app .row br": { display: "none" } },
        { ".gb-app .row .r": { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" } },
        { ".gb-app .row .w": { font: "400 12px var(--mono)", color: "var(--m)" } },
        { ".gb-app .line": { display: "grid", gap: "12px", alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--h2)" } },
        { ".gb-app .tag": { display: "inline-block", font: "500 11px/1.3 var(--mono)", letterSpacing: ".08em", textTransform: "uppercase", padding: "2px 6px", border: "1px solid currentColor", whiteSpace: "nowrap" } },
        { ".gb-app .t-pend": { color: "var(--pend)" } },
        { ".gb-app .t-live": { color: "var(--live)" } },
        { ".gb-app .t-bad": { color: "var(--bad)" } },
        { ".gb-app .t-ok": { color: "var(--ok)" } },
        { ".gb-app .t-neu": { color: "var(--neu)" } },
        { ".gb-app .t-gold": { color: "var(--gold)" } },
        { ".gb-app .stamp": { display: "inline-block", transform: "rotate(-5deg)", padding: "6px 14px", border: "2px solid currentColor", outline: "1px solid currentColor", outlineOffset: "2px", font: "600 15px var(--mono)", letterSpacing: ".14em", textTransform: "uppercase", animation: "gb-thud .22s cubic-bezier(.2,.9,.3,1.2)" } },
        { ".gb-app .det .bd>.stamp": { position: "absolute", top: "28px", right: "40px" } },
        { "@media (prefers-reduced-motion:reduce)": { ".gb-app .stamp, .gb-app .flash, .gb-app .dlg": { animation: "none!important" } } },
        { ".gb-app .chips": { display: "flex", flexWrap: "wrap", gap: "2px 14px" } },
        { ".gb-app .chip": { display: "flex", alignItems: "baseline", gap: "5px", height: "32px", borderBottom: "2px solid transparent!important", color: "var(--m)!important", fontWeight: "600", fontSize: "13.5px" } },
        { ".gb-app .chip:hover": { color: "var(--i)!important" } },
        { ".gb-app .chip[aria-pressed=true]": { borderColor: "var(--i)!important", color: "var(--i)!important" } },
        { ".gb-app .chip .n": { font: "400 11px var(--mono)" } },
        { ".gb-app .tabs": { display: "flex", gap: "22px", borderBottom: "1px solid var(--i)", flex: "none", padding: "0 var(--pad)" } },
        { ".gb-app .tab": { height: "44px", font: "400 17px var(--serif)", color: "var(--m)!important", borderBottom: "3px solid transparent!important", marginBottom: "-1px" } },
        { ".gb-app .tab:hover": { color: "var(--i)!important" } },
        { ".gb-app .tab[aria-selected=true]": { color: "var(--i)!important", fontWeight: "700", borderColor: "var(--ok)!important" } },
        { ".gb-app .btn": { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "40px", padding: "0 16px!important", border: "1.5px solid var(--i)!important", borderRadius: "2px", fontWeight: "600", fontSize: "14.5px", whiteSpace: "nowrap", textDecoration: "none", color: "var(--i)" } },
        { ".gb-app .btn:hover": { background: "var(--hv)" } },
        { ".gb-app .btn.pri": { background: "var(--i)", color: "var(--p)" } },
        { ".gb-app .btn.pri:hover": { background: "#3A372F" } },
        { ".gb-app .btn.civ": { background: "var(--ok)", borderColor: "var(--ok)!important", color: "#fff" } },
        { ".gb-app .btn.civ:hover": { background: "#124A31" } },
        { ".gb-app .btn.qui": { borderColor: "transparent!important", color: "var(--m)" } },
        { ".gb-app .btn.qui:hover": { color: "var(--i)" } },
        { ".gb-app .btn.dan": { borderColor: "var(--bad)!important", color: "var(--bad)" } },
        { ".gb-app .btn.dan:hover": { background: "#F6E4E0" } },
        { ".gb-app .btn.sm": { height: "32px", padding: "0 10px!important", fontSize: "13px" } },
        { ".gb-app .btn.lg": { height: "48px", padding: "0 20px!important", fontSize: "16px" } },
        { ".gb-app .btn:disabled": { background: "none!important", borderColor: "var(--h)!important", color: "#8F8973!important", cursor: "not-allowed" } },
        { ".gb-app .btn .spin": { width: "14px", height: "14px", border: "2px solid currentColor", borderRightColor: "transparent", borderRadius: "50%", animation: "gb-spin .7s linear infinite" } },
        { ".gb-app .why": { fontSize: "13px", color: "var(--m)", display: "flex", alignItems: "center", gap: "6px" } },
        { ".gb-app .why .ic": { width: "14px", height: "14px" } },
        { ".gb-app .fld": { display: "flex", flexDirection: "column", gap: "6px" } },
        { ".gb-app .fld label, .gb-app .lbl": { font: "500 11px var(--mono)", letterSpacing: ".12em", textTransform: "uppercase", color: "var(--m)" } },
        { ".gb-app .inp, .gb-app .sel, .gb-app .ta": { width: "100%", height: "40px", padding: "0 10px", background: "var(--p)", border: "1px solid var(--i)", borderRadius: "2px", font: "inherit", color: "var(--i)" } },
        { ".gb-app .ta": { height: "auto", minHeight: "96px", padding: "10px", resize: "vertical", lineHeight: "1.45" } },
        { ".gb-app .inp::placeholder, .gb-app .ta::placeholder": { color: "#7A745F" } },
        { ".gb-app .inp[aria-invalid=true], .gb-app .ta[aria-invalid=true], .gb-app .sel[aria-invalid=true]": { borderColor: "var(--bad)", boxShadow: "inset 0 0 0 1px var(--bad)" } },
        { ".gb-app .err": { color: "var(--bad)", fontSize: "13px", fontWeight: "600" } },
        { ".gb-app .hint": { color: "var(--m)", fontSize: "13px" } },
        { ".gb-app .seg": { display: "flex", flexWrap: "wrap", gap: "6px" } },
        { ".gb-app .seg button": { height: "36px", padding: "0 12px", border: "1px solid var(--h)", borderRadius: "2px", fontWeight: "600", fontSize: "13.5px" } },
        { ".gb-app .seg button:hover": { borderColor: "var(--i)" } },
        { ".gb-app .seg button[aria-pressed=true]": { background: "var(--i)", borderColor: "var(--i)", color: "var(--p)" } },
        { ".gb-app .chk": { display: "flex", alignItems: "flex-start", gap: "10px", padding: "8px 0", width: "100%" } },
        { ".gb-app .chk .bx": { width: "18px", height: "18px", flex: "none", border: "1.5px solid var(--i)", borderRadius: "2px", display: "grid", placeItems: "center", marginTop: "1px" } },
        { ".gb-app .chk[aria-pressed=true] .bx": { background: "var(--i)", color: "var(--p)" } },
        { ".gb-app .chk .bx .ic": { width: "12px", height: "12px", strokeWidth: "2.4", visibility: "hidden" } },
        { ".gb-app .chk[aria-pressed=true] .bx .ic": { visibility: "visible" } },
        { ".gb-app .chk:disabled": { color: "#8F8973", cursor: "not-allowed" } },
        { ".gb-app .chk:disabled .bx": { borderColor: "var(--h)" } },
        { ".gb-app .head": { flex: "none", imageRendering: "pixelated", outline: "1px solid var(--i)", display: "inline-block" } },
        { ".gb-app .h24": { width: "24px", height: "24px" } },
        { ".gb-app .h32": { width: "32px", height: "32px" } },
        { ".gb-app .h40": { width: "40px", height: "40px" } },
        { ".gb-app .h64": { width: "64px", height: "64px" } },
        { ".gb-app .h96": { width: "96px", height: "96px" } },
        { ".gb-app .nohead": { flex: "none", border: "1px dashed var(--m)" } },
        { ".gb-app .facts": { display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: "14px 20px", padding: "14px 0", borderBottom: "1px solid var(--h)" } },
        { ".gb-app .facts .v, .gb-app .fv": { fontSize: "15px", fontWeight: "600", marginTop: "4px" } },
        { ".gb-app .sec": { padding: "16px 0", borderBottom: "1px solid var(--h)" } },
        { ".gb-app .sec:last-child": { borderBottom: "0" } },
        { ".gb-app .sec>.kick": { marginBottom: "6px" } },
        { ".gb-app .inkrule": { borderTop: "2px solid var(--i)" } },
        { ".gb-app .parties": { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "24px", padding: "14px 0", borderTop: "2px solid var(--i)", borderBottom: "1px solid var(--i)" } },
        { ".gb-app .who": { display: "flex", alignItems: "center", gap: "12px", marginTop: "8px" } },
        { ".gb-app .who .nm": { fontSize: "17px", fontWeight: "700" } },
        { ".gb-app .who .nt": { fontSize: "13px", color: "var(--m)" } },
        { ".gb-app .plink": { fontWeight: "700", textDecoration: "underline", textDecorationColor: "var(--h)", textUnderlineOffset: "3px" } },
        { ".gb-app .plink:hover": { textDecorationColor: "var(--i)" } },
        { ".gb-app .log": { display: "grid", gridTemplateColumns: "128px 132px minmax(0,1fr)", gap: "12px", padding: "9px 0", borderBottom: "1px solid var(--h2)" } },
        { ".gb-app .log .wn": { font: "400 12px var(--mono)", color: "var(--m)" } },
        { ".gb-app .kpis": { display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", borderBottom: "1px solid var(--i)" } },
        { ".gb-app .kpi": { padding: "16px 20px 16px 0", borderRight: "1px solid var(--h)", marginRight: "20px" } },
        { ".gb-app .kpi:last-child": { borderRight: "0", marginRight: "0" } },
        { ".gb-app .kpi .num": { font: "600 32px/1.1 var(--serif)", fontVariantNumeric: "tabular-nums", marginTop: "4px" } },
        { ".gb-app .kpi .d": { fontSize: "13px", color: "var(--m)", marginTop: "2px" } },
        { ".gb-app .cols": { display: "grid", gap: "0 28px" } },
        { ".gb-app .cols>*": { minWidth: "0" } },
        { ".gb-app .c2": { gridTemplateColumns: "repeat(2,minmax(0,1fr))" } },
        { ".gb-app .c3": { gridTemplateColumns: "repeat(3,minmax(0,1fr))" } },
        { ".gb-app .c4": { gridTemplateColumns: "repeat(4,minmax(0,1fr))" } },
        { ".gb-app .c21": { gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)" } },
        { ".gb-app .colr": { borderLeft: "1px solid var(--h)", paddingLeft: "28px" } },
        { ".gb-app .thead": { display: "grid", gap: "12px", padding: "8px 0", borderBottom: "1px solid var(--i)", font: "500 11px var(--mono)", letterSpacing: ".1em", textTransform: "uppercase", color: "var(--m)" } },
        { ".gb-app .num": { fontVariantNumeric: "tabular-nums" } },
        { ".gb-app .skel": { display: "flex", flexDirection: "column", gap: "14px", padding: "26px var(--pad)" } },
        { ".gb-app .skel i": { display: "block", height: "14px", background: "var(--h2)", borderRadius: "2px", animation: "gb-pulse 1.2s ease-in-out infinite" } },
        { ".gb-app .skel i.big": { height: "34px", width: "38%" } },
        { ".gb-app .skel i.w60": { width: "60%" } },
        { ".gb-app .skel i.w80": { width: "80%" } },
        { ".gb-app .skel i.w40": { width: "40%" } },
        { ".gb-app .skel hr": { border: "0", borderTop: "1px solid var(--h)", margin: "6px 0" } },
        { ".gb-app .empty": { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "6px", padding: "28px 24px", maxWidth: "46ch" } },
        { ".gb-app .empty .h3": { fontSize: "22px" } },
        { ".gb-app .errb": { margin: "26px var(--pad)", padding: "18px 20px", border: "2px solid var(--bad)", maxWidth: "560px" } },
        { ".gb-app .errb .h3": { color: "var(--bad)" } },
        { ".gb-app .scrim": { position: "absolute", inset: "0", background: "rgba(26,24,20,.45)", display: "grid", placeItems: "center", zIndex: "20", padding: "20px" } },
        { ".gb-app .dlg": { width: "min(560px,100%)", maxHeight: "100%", display: "flex", flexDirection: "column", background: "var(--p)", border: "1px solid var(--i)", boxShadow: "8px 8px 0 rgba(26,24,20,.18)", animation: "gb-pop .16s ease-out" } },
        { ".gb-app .dlg.wide": { width: "min(760px,100%)" } },
        { ".gb-app .dlg .dh": { padding: "18px 24px 14px", borderBottom: "2px solid var(--i)", display: "flex", alignItems: "flex-start", gap: "12px" } },
        { ".gb-app .dlg .db": { padding: "18px 24px", display: "flex", flexDirection: "column", gap: "16px" } },
        { ".gb-app .dlg .df": { padding: "14px 24px", borderTop: "1px solid var(--i)", display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
        { ".gb-app .x": { width: "36px", height: "36px", display: "grid!important", placeItems: "center", borderRadius: "2px", flex: "none" } },
        { ".gb-app .x:hover": { background: "var(--hv)" } },
        { ".gb-app .flash": { position: "absolute", left: "50%", bottom: "18px", transform: "translateX(-50%)", zIndex: "30", display: "flex", alignItems: "center", gap: "14px", maxWidth: "calc(100% - 32px)", padding: "10px 12px 10px 16px", background: "var(--i)", color: "var(--p)", fontSize: "14px", animation: "gb-pop .16s ease-out", boxShadow: "6px 6px 0 rgba(26,24,20,.18)" } },
        { ".gb-app .flash .btn": { borderColor: "var(--p)!important", color: "var(--p)" } },
        { ".gb-app .flash .btn:hover, .gb-app .flash .x:hover": { background: "#3A372F" } },
        { ".gb-app .res": { display: "flex", alignItems: "center", gap: "12px", width: "100%", padding: "9px 10px!important", borderBottom: "1px solid var(--h2)!important" } },
        { ".gb-app .res:hover": { background: "var(--hv)" } },
        { ".gb-app .poster": { display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 14px 14px!important", background: "var(--p)", border: "1px solid var(--i)!important", textAlign: "center!important", position: "relative" } },
        { ".gb-app .poster:hover": { boxShadow: "4px 4px 0 var(--h)" } },
        { ".gb-app .poster[aria-current]": { boxShadow: "5px 5px 0 var(--i)" } },
        { ".gb-app .poster .sb": { font: "700 26px/1 var(--serif)", letterSpacing: ".14em" } },
        { ".gb-app .poster .bty": { font: "600 22px/1 var(--serif)", fontVariantNumeric: "tabular-nums" } },
        { ".gb-app .bars": { display: "flex", alignItems: "flex-end", gap: "10px", height: "150px", borderBottom: "1px solid var(--i)", paddingTop: "8px" } },
        { ".gb-app .bars .wk": { flex: "1", display: "flex", alignItems: "flex-end", gap: "3px", height: "100%" } },
        { ".gb-app .bars .wk span": { flex: "1", minHeight: "2px" } },
        { ".gb-app .meter": { height: "10px", background: "var(--h2)", position: "relative" } },
        { ".gb-app .meter>span": { position: "absolute", inset: "0 auto 0 0", background: "var(--i)" } },
        { ".gb-app .map": { position: "relative", background: "#E9E5D6", border: "1px solid var(--i)", overflow: "hidden", aspectRatio: "16/10", width: "100%" } },
        { ".gb-app .map .zn": { position: "absolute", border: "1.5px dashed", display: "flex", alignItems: "flex-start", padding: "3px 5px", font: "500 11px var(--mono)", letterSpacing: ".06em", textTransform: "uppercase", pointerEvents: "none" } },
        { ".gb-app .map .rd": { position: "absolute", background: "#D2CBB6" } },
        { ".gb-app .map .tw": { position: "absolute", font: "600 15px var(--serif)", pointerEvents: "none" } },
        { ".gb-app .plot": { position: "absolute", display: "grid!important", placeItems: "center", border: "1px solid var(--i)!important", font: "500 11px var(--mono)", background: "var(--p)!important" } },
        { ".gb-app .plot:hover": { zIndex: "2", outline: "2px solid var(--i)" } },
        { ".gb-app .plot[aria-current]": { zIndex: "3", outline: "3px solid var(--ok)" } },
        { ".gb-app .plot.ocu": { background: "#CFE0D4!important" } },
        { ".gb-app .plot.vac": { background: "var(--p)!important", borderStyle: "dashed!important" } },
        { ".gb-app .plot.sub": { background: "#F1DDA8!important" } },
        { ".gb-app .plot.emb": { background: "#E9C9C2!important" } },
        { ".gb-app .lgd": { display: "flex", gap: "16px", flexWrap: "wrap", fontSize: "13px", color: "var(--m)" } },
        { ".gb-app .lgd i": { display: "inline-block", width: "12px", height: "12px", border: "1px solid var(--i)", marginRight: "6px", verticalAlign: "-1px" } },
        { ".gb-app .top": { display: "flex", alignItems: "flex-end", gap: "16px", flexWrap: "wrap", padding: "22px var(--pad) 12px", flex: "none" } },
        { ".gb-app .tscroll": { overflowX: "auto", scrollbarWidth: "thin" } },
        { ".gb-app .tb": { width: "100%", borderCollapse: "separate", borderSpacing: "0", overflow: "clip", fontSize: "14px" } },
        { ".gb-app .tb th": { font: "500 11px var(--mono)", letterSpacing: ".14em", textTransform: "uppercase", color: "var(--m)", textAlign: "left", padding: "8px 12px 8px 0", borderBottom: "1px solid var(--i)" } },
        { ".gb-app .tb td": { padding: "10px 12px 10px 0", borderBottom: "1px solid var(--h)", verticalAlign: "top" } },
        { ".gb-app .tb tbody tr:last-child td": { borderBottom: "0" } },
        { ".gb-app .tb .r": { textAlign: "right" } },
        { ".gb-app .tb th:last-child, .gb-app .tb td:last-child": { paddingRight: "0" } },
        { ".gb-app .tb .wn": { font: "400 12px var(--mono)", color: "var(--m)", whiteSpace: "nowrap" } },
        { ".gb-app .sw": { width: "40px", height: "22px", flex: "none", border: "1.5px solid var(--i)!important", borderRadius: "11px", position: "relative" } },
        { ".gb-app .sw::after": { content: "''", position: "absolute", top: "2px", left: "2px", width: "15px", height: "15px", borderRadius: "50%", background: "var(--i)" } },
        { ".gb-app .sw[aria-pressed=true]": { background: "var(--ok)", borderColor: "var(--ok)!important" } },
        { ".gb-app .sw[aria-pressed=true]::after": { left: "20px", background: "#fff" } },
        { ".gb-app .sw:disabled": { borderColor: "var(--h)!important", cursor: "not-allowed", background: "none" } },
        { ".gb-app .sw:disabled::after": { background: "#8F8973" } },
        { ".gb-app .dot": { display: "inline-block", width: "8px", height: "8px", borderRadius: "50%", background: "var(--ok)", flex: "none" } },
        { ".gb-app .dot.off": { background: "none", border: "1.5px solid var(--m)" } },
        { "@container gb (max-width:1180px)": { ".gb-app > *": { "--pad": "22px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .sum": { width: "60px", padding: "14px 8px", alignItems: "center" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .sum .kick, .gb-app .sum .foot, .gb-app .nv .lb, .gb-app .nv .n": { display: "none" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .nv": { justifyContent: "center", padding: "0!important", width: "44px", height: "44px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .nv .ic": { width: "20px", height: "20px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .lst": { width: "372px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .lst .hd": { padding: "18px 18px 0" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .row": { padding: "var(--rowy) 18px!important", gridTemplateColumns: "76px minmax(0,1fr) auto" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .det .bd": { padding: "22px 26px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .det .bar": { padding: "12px 26px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .det .bd>.stamp": { right: "26px", top: "22px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .srch": { width: "220px", minWidth: "140px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .mast": { gap: "16px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .areas": { gap: "16px" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .mast .ed": { display: "none" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .c4": { gridTemplateColumns: "repeat(2,minmax(0,1fr))" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .c4>.colr:nth-child(odd)": { borderLeft: "0", paddingLeft: "0" } } },
        { "@container gb (max-width:1180px)": { ".gb-app .facts": { gridTemplateColumns: "repeat(2,minmax(0,1fr))" } } },
        { "@container gb (max-height:560px)": { ".gb-app > *": { "--pad": "16px", "--rowy": "8px", fontSize: "13px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .mast": { padding: "6px var(--pad) 5px", gap: "14px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .mast .ttl": { fontSize: "18px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .mast .ed, .gb-app .me .who2": { display: "none" } } },
        { "@container gb (max-height:560px)": { ".gb-app .mast .seal": { width: "30px", height: "30px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .areas": { fontSize: "15px", gap: "14px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .areas button": { padding: "6px 2px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .srch": { height: "32px", width: "190px", fontSize: "12.5px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .srch .kb": { display: "none" } } },
        { "@container gb (max-height:560px)": { ".gb-app .bell": { width: "32px", height: "32px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .notif": { top: "44px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .rule2": { borderTopWidth: "2px", height: "2px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .sum": { width: "48px", padding: "8px 4px", gap: "1px", alignItems: "center" } } },
        { "@container gb (max-height:560px)": { ".gb-app .sum .kick, .gb-app .sum .foot, .gb-app .nv .lb, .gb-app .nv .n": { display: "none" } } },
        { "@container gb (max-height:560px)": { ".gb-app .nv": { justifyContent: "center", padding: "0!important", width: "40px", height: "34px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .lst": { width: "320px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .lst .hd": { padding: "10px 12px 0" } } },
        { "@container gb (max-height:560px)": { ".gb-app .lst .rows": { marginTop: "6px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .chips": { gap: "0 10px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .row .t": { display: "-webkit-box", WebkitLineClamp: "2", WebkitBoxOrient: "vertical", overflow: "hidden" } } },
        { "@container gb (max-height:560px)": { ".gb-app .row .s": { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } } },
        { "@container gb (max-height:560px)": { ".gb-app .bar .x2": { display: "none" } } },
        { "@container gb (max-height:560px)": { ".gb-app .bar .more": { display: "inline-flex" } } },
        { "@container gb (max-height:560px)": { ".gb-app .menu": { display: "flex" } } },
        { "@container gb (max-height:560px)": { ".gb-app .det .bar": { gap: "8px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .det .bar .btn": { padding: "0 10px!important" } } },
        { "@container gb (max-height:560px)": { ".gb-app .det .bd>.h2": { paddingRight: "124px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .h1": { fontSize: "24px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .h2": { fontSize: "21px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .h3": { fontSize: "17px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .lead": { fontSize: "15px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .sub": { marginTop: "2px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .row": { padding: "var(--rowy) 12px!important", gridTemplateColumns: "54px minmax(0,1fr) auto", gap: "8px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .row .t": { fontSize: "14.5px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .row .s": { fontSize: "12px", marginTop: "1px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .row .id": { fontSize: "11.5px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .row .k": { display: "none" } } },
        { "@container gb (max-height:560px)": { ".gb-app .det .bd": { padding: "12px 18px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .det .bar": { padding: "8px 18px", minHeight: "52px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .det .bd>.stamp": { right: "18px", top: "12px", fontSize: "12px", padding: "4px 9px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .btn": { height: "34px", padding: "0 12px!important", fontSize: "13px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .btn.lg": { height: "40px", fontSize: "14px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .btn.sm": { height: "30px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .chip": { height: "28px", fontSize: "12.5px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .tab": { height: "36px", fontSize: "15px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .parties": { padding: "9px 0", gap: "14px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .who": { marginTop: "4px", gap: "8px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .who .nm": { fontSize: "14.5px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .who .h40": { width: "30px", height: "30px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .facts": { padding: "9px 0", gap: "8px 14px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .facts .v, .gb-app .fv": { fontSize: "13.5px", marginTop: "2px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .sec": { padding: "10px 0" } } },
        { "@container gb (max-height:560px)": { ".gb-app .log": { padding: "6px 0", gridTemplateColumns: "104px 104px minmax(0,1fr)", gap: "8px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .page": { padding: "12px var(--pad) 18px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .pghd": { paddingBottom: "8px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .top": { padding: "10px var(--pad) 6px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .kpi": { padding: "9px 14px 9px 0", marginRight: "14px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .kpi .num": { fontSize: "22px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .dlg .dh": { padding: "10px 18px 8px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .dlg .db": { padding: "12px 18px", gap: "10px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .dlg .df": { padding: "9px 18px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .ta": { minHeight: "60px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .inp, .gb-app .sel": { height: "34px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .scrim": { padding: "10px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .bars": { height: "96px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .flash": { bottom: "10px", padding: "6px 8px 6px 12px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .poster .sb": { fontSize: "19px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .poster .h96": { width: "64px", height: "64px" } } },
        { "@container gb (max-height:560px)": { ".gb-app .offline": { padding: "5px var(--pad)", fontSize: "12.5px" } } },
        { "@container gb (max-width:720px)": { ".gb-app > *": { "--pad": "16px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .mast": { padding: "10px var(--pad) 8px", gap: "10px", flexWrap: "wrap" } } },
        { "@container gb (max-width:720px)": { ".gb-app .mast .ed, .gb-app .me .who2, .gb-app .srch .tx, .gb-app .srch .kb": { display: "none" } } },
        { "@container gb (max-width:720px)": { ".gb-app .mast .ttl": { fontSize: "19px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .mast .seal": { width: "32px", height: "32px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .mast>div": { flex: "0 1 auto", minWidth: "0" } } },
        { "@container gb (max-width:720px)": { ".gb-app .srch": { width: "44px", minWidth: "0", height: "44px", justifyContent: "center", padding: "0!important", marginLeft: "auto" } } },
        { "@container gb (max-width:720px)": { ".gb-app .areas": { order: "9", width: "100%", margin: "0", gap: "20px", fontSize: "16px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .areas button": { padding: "6px 2px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .areas+.srch": { marginLeft: "auto" } } },
        { "@container gb (max-width:720px)": { ".gb-app .bell": { width: "44px", height: "44px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .notif": { top: "60px", left: "0", right: "0", width: "auto", maxWidth: "none", borderWidth: "1px 0" } } },
        { "@container gb (max-width:720px)": { ".gb-app .body": { flexDirection: "column-reverse" } } },
        { "@container gb (max-width:720px)": { ".gb-app .sum": { width: "auto", flexDirection: "row", alignItems: "stretch", padding: "4px 6px", gap: "2px", borderRight: "0", borderTop: "1px solid var(--i)", overflowX: "auto", scrollbarWidth: "none", background: "var(--g)" } } },
        { "@container gb (max-width:720px)": { ".gb-app .sum .kick, .gb-app .sum .foot, .gb-app .nv .n": { display: "none" } } },
        { "@container gb (max-width:720px)": { ".gb-app .nv": { flexDirection: "column", justifyContent: "center", gap: "2px", width: "auto", minWidth: "64px", height: "52px", padding: "0 6px!important", fontSize: "11px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .nv .lb": { display: "block", whiteSpace: "nowrap" } } },
        { "@container gb (max-width:720px)": { ".gb-app .split": { position: "relative" } } },
        { "@container gb (max-width:720px)": { ".gb-app .lst": { width: "100%", borderRight: "0" } } },
        { "@container gb (max-width:720px)": { ".gb-app .det": { position: "absolute", inset: "0", zIndex: "2" } } },
        { "@container gb (max-width:720px)": { ".gb-app .split:not(.open) .det": { display: "none" } } },
        { "@container gb (max-width:720px)": { ".gb-app .split.open .lst": { display: "none" } } },
        { "@container gb (max-width:720px)": { ".gb-app .back": { display: "inline-flex!important", marginBottom: "10px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .lst .hd": { padding: "16px 16px 0" } } },
        { "@container gb (max-width:720px)": { ".gb-app .row": { padding: "12px 16px!important", gridTemplateColumns: "76px minmax(0,1fr) auto" } } },
        { "@container gb (max-width:720px)": { ".gb-app .det .bd": { padding: "16px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .det .bar": { padding: "10px 16px", minHeight: "64px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .det .bd>.stamp": { position: "static", margin: "0 0 10px", fontSize: "12px", padding: "4px 10px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .h1": { fontSize: "28px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .h2": { fontSize: "24px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .btn": { height: "44px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .btn.sm": { height: "40px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .facts, .gb-app .parties, .gb-app .c2, .gb-app .c3, .gb-app .c4, .gb-app .c21, .gb-app .kpis": { gridTemplateColumns: "minmax(0,1fr)" } } },
        { "@container gb (max-width:720px)": { ".gb-app .facts": { gridTemplateColumns: "repeat(2,minmax(0,1fr))" } } },
        { "@container gb (max-width:720px)": { ".gb-app .colr": { borderLeft: "0", paddingLeft: "0", borderTop: "1px solid var(--h)", paddingTop: "16px", marginTop: "16px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .kpi": { borderRight: "0", borderBottom: "1px solid var(--h)", marginRight: "0", padding: "12px 0" } } },
        { "@container gb (max-width:720px)": { ".gb-app .log": { gridTemplateColumns: "minmax(0,1fr)", gap: "2px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .tabs": { overflowX: "auto", scrollbarWidth: "none", gap: "18px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .tab": { whiteSpace: "nowrap" } } },
        { "@container gb (max-width:720px)": { ".gb-app .scrim": { placeItems: "end center", padding: "0" } } },
        { "@container gb (max-width:720px)": { ".gb-app .dlg, .gb-app .dlg.wide": { width: "100%", maxHeight: "92%", borderWidth: "2px 0 0", boxShadow: "none" } } },
        { "@container gb (max-width:720px)": { ".gb-app .flash": { left: "12px", right: "12px", transform: "none", bottom: "72px", maxWidth: "none" } } },
        ])
      },
      {
        theme: {
          extend: {
            fontFamily: {
              "gb-serif": ["Newsreader", "Georgia", "serif"],
              "gb-sans": ["Public Sans", "system-ui", "sans-serif"],
              "gb-mono": ["IBM Plex Mono", "ui-monospace", "monospace"],
            },
          },
        },
      },
    ),
  ],
}

export default config