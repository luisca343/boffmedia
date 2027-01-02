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

// Wigglypop «Chicle» component classes: ported 1:1 from the approved design stylesheet
// (class names prefixed wp-, scoped with :where(.wp-app)). Registered by the .wp-app plugin below.
const WP_COMPONENTS: Array<Record<string, any>> = [
  { ":where(.wp-app) button:disabled,\n:where(.wp-app) .wp-is-disabled": { "opacity": ".5", "cursor": "not-allowed" } },
  { ":where(.wp-app) .wp-hd": { "font-family": "Fredoka,Figtree,\"Segoe UI\",sans-serif", "font-weight": "600", "letter-spacing": "-.005em", "line-height": "1.15" } },
  { ":where(.wp-app) .wp-muted": { "color": "rgb(var(--wp-ink-2))" } },
  { ":where(.wp-app) .wp-faint": { "color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-grow": { "flex": "1", "min-width": "0" } },
  { ":where(.wp-app) .wp-nowrap": { "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-trunc": { "overflow": "hidden", "text-overflow": "ellipsis", "white-space": "nowrap", "min-width": "0" } },
  { ":where(.wp-app) .wp-row": { "display": "flex", "align-items": "center", "gap": "8px" } },
  { ":where(.wp-app) .wp-row.wp-wrap": { "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-row.wp-top": { "align-items": "flex-start" } },
  { ":where(.wp-app) .wp-row.wp-between": { "justify-content": "space-between" } },
  { ":where(.wp-app) .wp-col": { "display": "flex", "flex-direction": "column", "gap": "8px", "min-width": "0" } },
  { ":where(.wp-app) .wp-rub": { "color": "rgb(var(--wp-money))", "font-weight": "700", "margin-right": "1px" } },
  { ":where(.wp-app) .wp-price": { "font-weight": "800", "font-size": "17px", "letter-spacing": "-.01em", "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-price.wp-lg": { "font-size": "30px", "font-family": "Fredoka,Figtree,sans-serif", "font-weight": "600" } },
  { ":where(.wp-app) .wp-price.wp-md": { "font-size": "20px" } },
  { ":where(.wp-app) .wp-kick": { "font-size": "11.5px", "font-weight": "700", "letter-spacing": ".06em", "text-transform": "uppercase", "color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-btn": { "display": "inline-flex", "align-items": "center", "justify-content": "center", "gap": "8px", "height": "40px", "padding": "0 16px", "border-radius": "12px", "font-weight": "700", "white-space": "nowrap", "border": "1px solid rgb(var(--wp-line-2))", "background": "rgb(var(--wp-surface))", "color": "rgb(var(--wp-ink))", "transition": "background .12s,border-color .12s,transform .08s,box-shadow .12s" } },
  { ":where(.wp-app) .wp-btn:hover:not(:disabled)": { "border-color": "rgb(var(--wp-ink-3))", "background": "rgb(var(--wp-sunken))" } },
  { ":where(.wp-app) .wp-btn:active:not(:disabled)": { "transform": "scale(.98)" } },
  { ":where(.wp-app) .wp-btn.wp-primary": { "background": "rgb(var(--wp-accent))", "border-color": "rgb(var(--wp-accent))", "color": "rgb(var(--wp-on-accent))" } },
  { ":where(.wp-app) .wp-btn.wp-primary:hover:not(:disabled)": { "background": "rgb(var(--wp-accent-h))", "border-color": "rgb(var(--wp-accent-h))" } },
  { ":where(.wp-app) .wp-btn.wp-soft": { "background": "rgb(var(--wp-accent-soft))", "border-color": "transparent", "color": "rgb(var(--wp-accent-ink))" } },
  { ":where(.wp-app) .wp-btn.wp-soft:hover:not(:disabled)": { "background": "rgb(var(--wp-accent-soft))", "border-color": "rgb(var(--wp-accent-ink))" } },
  { ":where(.wp-app) .wp-btn.wp-ghost": { "background": "transparent", "border-color": "transparent", "color": "rgb(var(--wp-ink-2))" } },
  { ":where(.wp-app) .wp-btn.wp-ghost:hover:not(:disabled)": { "background": "rgb(var(--wp-sunken))", "border-color": "transparent", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-btn.wp-danger": { "color": "rgb(var(--wp-bad))" } },
  { ":where(.wp-app) .wp-btn.wp-danger:hover:not(:disabled)": { "background": "rgb(var(--wp-bad-soft))", "border-color": "rgb(var(--wp-bad))" } },
  { ":where(.wp-app) .wp-btn.wp-sm": { "height": "32px", "padding": "0 12px", "border-radius": "10px", "font-size": "13px" } },
  { ":where(.wp-app) .wp-btn.wp-lg": { "height": "48px", "padding": "0 22px", "border-radius": "14px", "font-size": "15.5px" } },
  { ":where(.wp-app) .wp-btn.wp-block": { "width": "100%" } },
  { ":where(.wp-app) .wp-ibtn": { "position": "relative", "display": "inline-flex", "align-items": "center", "justify-content": "center", "width": "40px", "height": "40px", "border-radius": "12px", "color": "rgb(var(--wp-ink-2))", "flex": "none", "transition": "background .12s,color .12s" } },
  { ":where(.wp-app) .wp-ibtn:hover": { "background": "rgb(var(--wp-sunken))", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-ibtn.wp-sm": { "width": "32px", "height": "32px", "border-radius": "10px" } },
  { ":where(.wp-app) .wp-ibtn.wp-line": { "border": "1px solid rgb(var(--wp-line-2))", "background": "rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-ibtn.wp-on": { "color": "rgb(var(--wp-accent))" } },
  { ":where(.wp-app) .wp-ibtn .wp-cnt": { "position": "absolute", "top": "2px", "right": "0", "min-width": "17px", "height": "17px", "padding": "0 4px", "border-radius": "9px", "background": "rgb(var(--wp-accent))", "color": "rgb(var(--wp-on-accent))", "font-size": "11px", "font-weight": "800", "line-height": "17px", "text-align": "center" } },
  { ":where(.wp-app) .wp-field": { "display": "flex", "flex-direction": "column", "gap": "6px", "min-width": "0" } },
  { ":where(.wp-app) .wp-field .wp-lab": { "font-size": "12.5px", "font-weight": "700", "color": "rgb(var(--wp-ink-2))" } },
  { ":where(.wp-app) .wp-inp": { "height": "40px", "width": "100%", "padding": "0 12px", "border-radius": "12px", "border": "1px solid rgb(var(--wp-line-2))", "background": "rgb(var(--wp-surface))", "outline-offset": "0" } },
  { ":where(.wp-app) .wp-inp:hover": { "border-color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) textarea.wp-inp": { "height": "auto", "min-height": "72px", "padding": "10px 12px", "resize": "vertical", "line-height": "1.4" } },
  { ":where(.wp-app) .wp-money-inp": { "display": "flex", "align-items": "center", "height": "44px", "padding": "0 12px", "border-radius": "12px", "border": "1px solid rgb(var(--wp-line-2))", "background": "rgb(var(--wp-surface))", "gap": "4px" } },
  { ":where(.wp-app) .wp-money-inp:focus-within": { "outline": "3px solid rgb(var(--wp-accent))", "outline-offset": "0" } },
  { ":where(.wp-app) .wp-money-inp input": { "border": "0", "background": "none", "outline": "none", "width": "100%", "min-width": "0", "font-weight": "800", "font-size": "18px", "padding": "0" } },
  { ":where(.wp-app) .wp-money-inp .wp-rub": { "font-size": "18px" } },
  { ":where(.wp-app) .wp-seg": { "display": "inline-flex", "padding": "3px", "border-radius": "13px", "background": "rgb(var(--wp-sunken))", "gap": "2px", "max-width": "100%" } },
  { ":where(.wp-app) .wp-seg button": { "display": "inline-flex", "align-items": "center", "gap": "6px", "height": "34px", "padding": "0 13px", "border-radius": "10px", "font-weight": "700", "color": "rgb(var(--wp-ink-2))", "white-space": "nowrap", "font-size": "13.5px" } },
  { ":where(.wp-app) .wp-seg button:hover": { "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-seg button.wp-on": { "background": "rgb(var(--wp-surface))", "color": "rgb(var(--wp-ink))", "box-shadow": "0 1px 2px rgba(42,21,38,.14)" } },
  { ":where(.wp-app) .wp-seg .wp-n": { "font-weight": "600", "color": "rgb(var(--wp-ink-3))", "font-size": "12px" } },
  { ":where(.wp-app) .wp-chk": { "display": "flex", "align-items": "center", "gap": "10px", "min-height": "34px", "width": "100%", "font-weight": "600", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-chk .wp-box": { "width": "20px", "height": "20px", "border-radius": "6px", "border": "1.5px solid rgb(var(--wp-line-2))", "background": "rgb(var(--wp-surface))", "display": "grid", "place-items": "center", "flex": "none", "color": "transparent" } },
  { ":where(.wp-app) .wp-chk:hover .wp-box": { "border-color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-chk.wp-on .wp-box": { "background": "rgb(var(--wp-accent))", "border-color": "rgb(var(--wp-accent))", "color": "rgb(var(--wp-on-accent))" } },
  { ":where(.wp-app) .wp-chk .wp-n": { "margin-left": "auto", "color": "rgb(var(--wp-ink-3))", "font-weight": "600", "font-size": "12.5px" } },
  { ":where(.wp-app) .wp-sw": { "display": "flex", "align-items": "center", "gap": "10px", "min-height": "34px", "width": "100%", "font-weight": "600" } },
  { ":where(.wp-app) .wp-sw .wp-track": { "margin-left": "auto", "width": "38px", "height": "22px", "border-radius": "11px", "background": "rgb(var(--wp-line-2))", "position": "relative", "flex": "none", "transition": "background .15s" } },
  { ":where(.wp-app) .wp-sw .wp-track::after": { "content": "\"\"", "position": "absolute", "top": "2px", "left": "2px", "width": "18px", "height": "18px", "border-radius": "9px", "background": "#fff", "transition": "transform .15s", "box-shadow": "0 1px 2px rgba(0,0,0,.25)" } },
  { ":where(.wp-app) .wp-sw.wp-on .wp-track": { "background": "rgb(var(--wp-accent))" } },
  { ":where(.wp-app) .wp-sw.wp-on .wp-track::after": { "transform": "translateX(16px)" } },
  { ":where(.wp-app) .wp-chip": { "display": "inline-flex", "align-items": "center", "gap": "5px", "height": "24px", "padding": "0 9px", "border-radius": "999px", "background": "rgb(var(--wp-sunken))", "color": "rgb(var(--wp-ink-2))", "font-size": "12px", "font-weight": "700", "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-chip.wp-ok": { "background": "rgb(var(--wp-money-soft))", "color": "rgb(var(--wp-money))" } },
  { ":where(.wp-app) .wp-chip.wp-warn": { "background": "rgb(var(--wp-warn-soft))", "color": "rgb(var(--wp-warn))" } },
  { ":where(.wp-app) .wp-chip.wp-bad": { "background": "rgb(var(--wp-bad-soft))", "color": "rgb(var(--wp-bad))" } },
  { ":where(.wp-app) .wp-chip.wp-info": { "background": "rgb(var(--wp-info-soft))", "color": "rgb(var(--wp-info))" } },
  { ":where(.wp-app) .wp-chip.wp-acc": { "background": "rgb(var(--wp-accent-soft))", "color": "rgb(var(--wp-accent-ink))" } },
  { ":where(.wp-app) .wp-chip.wp-line": { "background": "transparent", "border": "1px solid rgb(var(--wp-line-2))" } },
  { ":where(.wp-app) .wp-chip.wp-gold": { "background": "rgb(var(--wp-warn-soft))", "color": "rgb(var(--wp-legend))" } },
  { ":where(.wp-app) button.wp-chip": { "cursor": "pointer" } },
  { ":where(.wp-app) button.wp-chip:hover": { "color": "rgb(var(--wp-ink))", "box-shadow": "inset 0 0 0 1px rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-tchip": { "display": "inline-flex", "align-items": "center", "gap": "5px", "font-size": "12px", "font-weight": "600", "color": "rgb(var(--wp-ink-2))", "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-tdot": { "width": "9px", "height": "9px", "border-radius": "5px", "background": "var(--wp-tc,#999)", "flex": "none" } },
  { ":where(.wp-app) .wp-dot": { "width": "9px", "height": "9px", "border-radius": "5px", "background": "rgb(var(--wp-line-2))", "flex": "none", "box-shadow": "0 0 0 2px rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-dot.wp-juego": { "background": "rgb(var(--wp-money))" } },
  { ":where(.wp-app) .wp-dot.wp-web": { "background": "rgb(var(--wp-gold))" } },
  { ":where(.wp-app) .wp-ava": { "width": "36px", "height": "36px", "border-radius": "11px", "display": "grid", "place-items": "center", "font-weight": "800", "font-size": "13px", "color": "#fff", "background": "hsl(var(--wp-h,320) 42% 42%)", "flex": "none", "position": "relative" } },
  { ":where(.wp-app) .wp-ava.wp-sm": { "width": "22px", "height": "22px", "border-radius": "7px", "font-size": "10px" } },
  { ":where(.wp-app) .wp-ava.wp-lg": { "width": "64px", "height": "64px", "border-radius": "18px", "font-size": "22px" } },
  { ":where(.wp-app) .wp-ava .wp-dot": { "position": "absolute", "right": "-3px", "bottom": "-3px" } },
  { ":where(.wp-app) .wp-stars": { "display": "inline-flex", "align-items": "center", "gap": "4px", "font-weight": "700", "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-stars .wp-i": { "color": "rgb(var(--wp-gold))", "fill": "rgb(var(--wp-gold))", "width": "14px", "height": "14px" } },
  { ":where(.wp-app) .wp-t-normal": { "--tc": "#9FA19F" } },
  { ":where(.wp-app) .wp-t-fire": { "--tc": "#E62829" } },
  { ":where(.wp-app) .wp-t-water": { "--tc": "#2980EF" } },
  { ":where(.wp-app) .wp-t-electric": { "--tc": "#E0A800" } },
  { ":where(.wp-app) .wp-t-grass": { "--tc": "#3FA129" } },
  { ":where(.wp-app) .wp-t-ice": { "--tc": "#2BB8DD" } },
  { ":where(.wp-app) .wp-t-fighting": { "--tc": "#F07A00" } },
  { ":where(.wp-app) .wp-t-poison": { "--tc": "#9141CB" } },
  { ":where(.wp-app) .wp-t-ground": { "--tc": "#915121" } },
  { ":where(.wp-app) .wp-t-flying": { "--tc": "#5F9FE0" } },
  { ":where(.wp-app) .wp-t-psychic": { "--tc": "#EF4179" } },
  { ":where(.wp-app) .wp-t-bug": { "--tc": "#91A119" } },
  { ":where(.wp-app) .wp-t-rock": { "--tc": "#A39A6B" } },
  { ":where(.wp-app) .wp-t-ghost": { "--tc": "#704170" } },
  { ":where(.wp-app) .wp-t-dragon": { "--tc": "#5060E1" } },
  { ":where(.wp-app) .wp-t-dark": { "--tc": "#624D4E" } },
  { ":where(.wp-app) .wp-t-steel": { "--tc": "#4F93AC" } },
  { ":where(.wp-app) .wp-t-fairy": { "--tc": "#E061E0" } },
  { ":where(.wp-app) .wp-t-item": { "--tc": "#B08A5A" } },
  { ":where(.wp-app) .wp-twall": { "background": "color-mix(in oklab,var(--wp-tc,#B58AA3) var(--wp-wallmix),rgb(var(--wp-surface)))", "position": "relative", "display": "grid", "place-items": "center", "overflow": "hidden" } },
  { ":where(.wp-app) .wp-twall::after": { "content": "\"\"", "position": "absolute", "left": "50%", "bottom": "11%", "width": "46%", "height": "9%", "transform": "translateX(-50%)", "border-radius": "50%", "background": "color-mix(in oklab,var(--wp-tc,#B58AA3) 34%,transparent)", "filter": "blur(3px)" } },
  { ":where(.wp-app) .wp-twall.wp-shiny": { "box-shadow": "inset 0 0 0 2px color-mix(in oklab,rgb(var(--wp-gold)) 60%,transparent)" } },
  { ":where(.wp-app) .wp-spr": { "position": "relative", "z-index": "1", "image-rendering": "pixelated", "width": "144px", "height": "144px", "object-fit": "contain", "transition": "transform .18s cubic-bezier(.3,1.3,.5,1)" } },
  { ":where(.wp-app) .wp-spr.wp-it": { "width": "72px", "height": "72px" } },
  { ":where(.wp-app) .wp-spr.wp-s48": { "width": "48px", "height": "48px", "image-rendering": "auto" } },
  { ":where(.wp-app) .wp-spr.wp-s64": { "width": "64px", "height": "64px", "image-rendering": "auto" } },
  { ":where(.wp-app) .wp-spr.wp-s96": { "width": "96px", "height": "96px" } },
  { ":where(.wp-app) .wp-spr.wp-hero": { "width": "240px", "height": "240px" } },
  { ":where(.wp-app) .wp-spr.wp-hero.wp-it": { "width": "120px", "height": "120px" } },
  { ":where(.wp-app) .wp-thumb": { "width": "48px", "height": "48px", "border-radius": "12px", "flex": "none" } },
  { ":where(.wp-app) .wp-thumb .wp-spr": { "width": "44px", "height": "44px", "image-rendering": "auto" } },
  { ":where(.wp-app) .wp-thumb::after": { "display": "none" } },
  { ":where(.wp-app) .wp-thumb.wp-lg": { "width": "72px", "height": "72px", "border-radius": "16px" } },
  { ":where(.wp-app) .wp-thumb.wp-lg .wp-spr": { "width": "68px", "height": "68px" } },
  { ":where(.wp-app) .wp-top": { "display": "flex", "align-items": "center", "gap": "14px", "height": "60px", "padding": "0 18px", "background": "rgb(var(--wp-surface))", "border-bottom": "1px solid rgb(var(--wp-line))", "flex": "none", "z-index": "5" } },
  { ":where(.wp-app) .wp-brand": { "display": "flex", "align-items": "center", "gap": "8px", "border-radius": "10px", "flex": "none" } },
  { ":where(.wp-app) .wp-brand img": { "width": "34px", "height": "34px", "object-fit": "contain" } },
  { ":where(.wp-app) .wp-brand .wp-brandmark": { "width": "34px", "height": "34px", "border-radius": "11px", "background": "rgb(var(--wp-accent))", "display": "grid", "place-items": "center", "flex": "none" } },
  { ":where(.wp-app) .wp-brand span": { "font": "600 21px/1 Fredoka,Figtree,sans-serif", "color": "rgb(var(--wp-ink))", "letter-spacing": "-.01em" } },
  { ":where(.wp-app) .wp-nav": { "display": "flex", "gap": "2px", "flex": "none" } },
  { ":where(.wp-app) .wp-nav a": { "display": "inline-flex", "align-items": "center", "gap": "7px", "height": "38px", "padding": "0 13px", "border-radius": "11px", "font-weight": "700", "color": "rgb(var(--wp-ink-2))", "font-size": "14.5px" } },
  { ":where(.wp-app) .wp-nav a:hover": { "background": "rgb(var(--wp-sunken))", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-nav a.wp-on": { "background": "rgb(var(--wp-accent-soft))", "color": "rgb(var(--wp-accent-ink))" } },
  { ":where(.wp-app) .wp-nbadge": { "min-width": "19px", "height": "19px", "padding": "0 5px", "border-radius": "10px", "background": "rgb(var(--wp-accent))", "color": "rgb(var(--wp-on-accent))", "font-size": "11.5px", "font-weight": "800", "line-height": "19px", "text-align": "center" } },
  { ":where(.wp-app) .wp-search": { "display": "flex", "align-items": "center", "gap": "9px", "height": "40px", "padding": "0 14px", "border-radius": "999px", "background": "rgb(var(--wp-sunken))", "border": "1px solid transparent", "flex": "1", "min-width": "120px", "max-width": "560px", "color": "rgb(var(--wp-ink-3))", "margin": "0 auto" } },
  { ":where(.wp-app) .wp-search:focus-within": { "background": "rgb(var(--wp-surface))", "border-color": "rgb(var(--wp-accent))", "outline": "3px solid rgb(var(--wp-accent-soft))" } },
  { ":where(.wp-app) .wp-search input": { "border": "0", "background": "none", "outline": "none", "flex": "1", "min-width": "0", "color": "rgb(var(--wp-ink))", "font-weight": "600" } },
  { ":where(.wp-app) .wp-search input::placeholder": { "color": "rgb(var(--wp-ink-3))", "font-weight": "500" } },
  { ":where(.wp-app) .wp-tools": { "display": "flex", "align-items": "center", "gap": "6px", "flex": "none" } },
  { ":where(.wp-app) .wp-wallet": { "display": "flex", "flex-direction": "column", "justify-content": "center", "height": "40px", "padding": "0 12px", "border-radius": "12px", "background": "rgb(var(--wp-money-soft))", "line-height": "1.1", "margin": "0 4px" } },
  { ":where(.wp-app) .wp-wallet small": { "font-size": "10.5px", "font-weight": "700", "color": "rgb(var(--wp-money))", "letter-spacing": ".04em", "text-transform": "uppercase" } },
  { ":where(.wp-app) .wp-wallet b": { "font-weight": "800", "font-size": "14.5px" } },
  { ":where(.wp-app) .wp-banner": { "display": "flex", "align-items": "center", "gap": "10px", "padding": "9px 18px", "font-weight": "600", "font-size": "13.5px", "flex": "none" } },
  { ":where(.wp-app) .wp-banner.wp-off": { "background": "rgb(var(--wp-warn-soft))", "color": "rgb(var(--wp-warn))" } },
  { ":where(.wp-app) .wp-banner.wp-out": { "background": "rgb(var(--wp-info-soft))", "color": "rgb(var(--wp-info))" } },
  { ":where(.wp-app) .wp-banner .wp-btn": { "margin-left": "auto" } },
  { ":where(.wp-app) .wp-main": { "flex": "1", "min-height": "0", "display": "flex", "position": "relative" } },
  { ":where(.wp-app) .wp-tabs": { "display": "none", "flex": "none", "height": "60px", "background": "rgb(var(--wp-surface))", "border-top": "1px solid rgb(var(--wp-line))", "padding": "0 4px" } },
  { ":where(.wp-app) .wp-tabs a": { "flex": "1", "display": "flex", "flex-direction": "column", "align-items": "center", "justify-content": "center", "gap": "2px", "font-size": "11.5px", "font-weight": "700", "color": "rgb(var(--wp-ink-3))", "position": "relative", "border-radius": "10px" } },
  { ":where(.wp-app) .wp-tabs a.wp-on": { "color": "rgb(var(--wp-accent-ink))" } },
  { ":where(.wp-app) .wp-tabs a.wp-sell .wp-blob": { "width": "44px", "height": "34px", "border-radius": "12px", "background": "rgb(var(--wp-accent))", "color": "rgb(var(--wp-on-accent))", "display": "grid", "place-items": "center" } },
  { ":where(.wp-app) .wp-tabs .wp-nbadge": { "position": "absolute", "top": "5px", "left": "calc(50% + 6px)" } },
  { ":where(.wp-app) .wp-scr": { "flex": "1", "min-width": "0", "min-height": "0", "overflow": "auto", "padding": "22px 24px 40px" } },
  { ":where(.wp-app) .wp-scr-in": { "max-width": "1500px", "margin": "0 auto", "display": "flex", "flex-direction": "column", "gap": "20px" } },
  { ":where(.wp-app) .wp-pagehead": { "display": "flex", "align-items": "flex-end", "gap": "14px", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-pagehead h1": { "font": "600 26px/1.15 Fredoka,Figtree,sans-serif" } },
  { ":where(.wp-app) .wp-panel": { "background": "rgb(var(--wp-surface))", "border": "1px solid rgb(var(--wp-line))", "border-radius": "18px" } },
  { ":where(.wp-app) .wp-panel.wp-pad": { "padding": "18px" } },
  { ":where(.wp-app) .wp-hr": { "height": "1px", "background": "rgb(var(--wp-line))", "border": "0", "margin": "0", "flex": "none" } },
  { ":where(.wp-app) .wp-note": { "display": "flex", "gap": "10px", "padding": "11px 13px", "border-radius": "13px", "background": "rgb(var(--wp-sunken))", "color": "rgb(var(--wp-ink-2))", "font-size": "13px", "line-height": "1.4" } },
  { ":where(.wp-app) .wp-note.wp-ok": { "background": "rgb(var(--wp-money-soft))", "color": "rgb(var(--wp-money))" } },
  { ":where(.wp-app) .wp-note.wp-warn": { "background": "rgb(var(--wp-warn-soft))", "color": "rgb(var(--wp-warn))" } },
  { ":where(.wp-app) .wp-note.wp-bad": { "background": "rgb(var(--wp-bad-soft))", "color": "rgb(var(--wp-bad))" } },
  { ":where(.wp-app) .wp-note.wp-info": { "background": "rgb(var(--wp-info-soft))", "color": "rgb(var(--wp-info))" } },
  { ":where(.wp-app) .wp-note b": { "font-weight": "800" } },
  { ":where(.wp-app) .wp-note .wp-i": { "margin-top": "1px" } },
  { ":where(.wp-app) .wp-empty": { "display": "flex", "flex-direction": "column", "align-items": "center", "justify-content": "center", "text-align": "center", "gap": "10px", "padding": "48px 24px", "color": "rgb(var(--wp-ink-2))", "min-height": "260px" } },
  { ":where(.wp-app) .wp-empty .wp-ring": { "width": "68px", "height": "68px", "border-radius": "24px", "background": "rgb(var(--wp-accent-soft))", "color": "rgb(var(--wp-accent-ink))", "display": "grid", "place-items": "center", "margin-bottom": "4px" } },
  { ":where(.wp-app) .wp-empty.wp-bad .wp-ring": { "background": "rgb(var(--wp-bad-soft))", "color": "rgb(var(--wp-bad))" } },
  { ":where(.wp-app) .wp-empty h3": { "font": "600 19px/1.2 Fredoka,Figtree,sans-serif", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-empty p": { "max-width": "380px", "text-wrap": "pretty" } },
  { ":where(.wp-app) .wp-sk": { "border-radius": "10px", "background": "linear-gradient(100deg,rgb(var(--wp-sunken)) 40%,rgb(var(--wp-line)) 50%,rgb(var(--wp-sunken)) 60%)", "background-size": "300% 100%", "animation": "wpq-shimmer 1.3s linear infinite" } },
  { ":where(.wp-app) .wp-spin": { "width": "16px", "height": "16px", "border-radius": "50%", "border": "2.5px solid currentColor", "border-right-color": "transparent", "animation": "wpq-spin .7s linear infinite", "flex": "none" } },
  { ":where(.wp-app) .wp-mk": { "flex": "1", "min-width": "0", "display": "flex" } },
  { ":where(.wp-app) .wp-rail": { "width": "248px", "flex": "none", "border-right": "1px solid rgb(var(--wp-line))", "overflow": "auto", "padding": "18px 16px 28px", "display": "flex", "flex-direction": "column", "gap": "18px", "background": "rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-rail .wp-grp": { "display": "flex", "flex-direction": "column", "gap": "2px" } },
  { ":where(.wp-app) .wp-rail h3": { "font-family": "inherit", "font-size": "12px", "font-weight": "800", "letter-spacing": ".06em", "text-transform": "uppercase", "color": "rgb(var(--wp-ink-3))", "margin-bottom": "6px" } },
  { ":where(.wp-app) .wp-types": { "display": "flex", "flex-wrap": "wrap", "gap": "6px" } },
  { ":where(.wp-app) .wp-types button": { "display": "inline-flex", "align-items": "center", "gap": "6px", "height": "28px", "padding": "0 10px", "border-radius": "999px", "border": "1px solid rgb(var(--wp-line-2))", "font-size": "12.5px", "font-weight": "600", "color": "rgb(var(--wp-ink-2))", "background": "rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-types button:hover": { "border-color": "rgb(var(--wp-ink-3))", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-types button.wp-on": { "background": "color-mix(in oklab,var(--wp-tc) 18%,rgb(var(--wp-surface)))", "border-color": "var(--wp-tc)", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-mk-body": { "flex": "1", "min-width": "0", "overflow": "auto", "padding": "18px 22px 40px", "display": "flex", "flex-direction": "column", "gap": "16px" } },
  { ":where(.wp-app) .wp-shelf": { "display": "flex", "flex-direction": "column", "gap": "10px" } },
  { ":where(.wp-app) .wp-shelf-row": { "display": "grid", "grid-auto-flow": "column", "grid-auto-columns": "minmax(272px,1fr)", "gap": "12px", "overflow-x": "auto", "padding-bottom": "4px", "scrollbar-width": "thin" } },
  { ":where(.wp-app) .wp-mini": { "display": "flex", "align-items": "center", "gap": "11px", "padding": "9px 12px 9px 9px", "border-radius": "15px", "background": "rgb(var(--wp-surface))", "border": "1px solid rgb(var(--wp-line))", "min-width": "0", "transition": "border-color .12s,box-shadow .12s,transform .12s" } },
  { ":where(.wp-app) .wp-mini:hover": { "border-color": "rgb(var(--wp-line-2))", "box-shadow": "var(--wp-shadow)", "transform": "translateY(-1px)" } },
  { ":where(.wp-app) .wp-mk-bar": { "display": "flex", "align-items": "center", "gap": "10px", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-sel": { "height": "36px", "padding": "0 30px 0 12px", "border-radius": "11px", "border": "1px solid rgb(var(--wp-line-2))", "background": "rgb(var(--wp-surface))", "font-weight": "700", "font-size": "13.5px", "max-width": "100%" } },
  { ":where(.wp-app) .wp-filters-btn": { "display": "none" } },
  { ":where(.wp-app) .wp-grid": { "display": "grid", "grid-template-columns": "repeat(auto-fill,minmax(196px,1fr))", "gap": "14px" } },
  { ":where(.wp-app) .wp-grid.wp-dense": { "grid-template-columns": "1fr", "gap": "8px" } },
  { ":where(.wp-app) .wp-card": { "position": "relative", "display": "flex", "flex-direction": "column", "background": "rgb(var(--wp-surface))", "border": "1px solid rgb(var(--wp-line))", "border-radius": "16px", "overflow": "hidden", "transition": "transform .14s,box-shadow .14s,border-color .14s", "animation": "wpq-in .22s both" } },
  { ":where(.wp-app) .wp-card:hover": { "transform": "translateY(-3px)", "box-shadow": "var(--wp-shadow)", "border-color": "rgb(var(--wp-line-2))" } },
  { ":where(.wp-app) .wp-card:hover .wp-spr": { "transform": "scale(1.07)" } },
  { ":where(.wp-app) .wp-card.wp-open": { "border-color": "rgb(var(--wp-accent))", "box-shadow": "0 0 0 2px rgb(var(--wp-accent))" } },
  { ":where(.wp-app) .wp-card .wp-twall": { "aspect-ratio": "10/8", "width": "100%" } },
  { ":where(.wp-app) .wp-card .wp-hit": { "position": "static", "display": "block", "font-weight": "800", "font-size": "15.5px", "line-height": "1.2", "text-align": "left", "min-width": "0", "overflow": "hidden", "text-overflow": "ellipsis", "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-card .wp-hit::after": { "content": "\"\"", "position": "absolute", "inset": "0", "z-index": "2", "border-radius": "16px" } },
  { ":where(.wp-app) .wp-card .wp-hit:focus-visible": { "outline": "none" } },
  { ":where(.wp-app) .wp-card:has(.wp-hit:focus-visible)": { "outline": "3px solid rgb(var(--wp-accent))", "outline-offset": "2px" } },
  { ":where(.wp-app) .wp-card .wp-fav": { "position": "absolute", "top": "8px", "right": "8px", "z-index": "3", "background": "color-mix(in oklab,rgb(var(--wp-surface)) 82%,transparent)", "border-radius": "11px", "width": "34px", "height": "34px" } },
  { ":where(.wp-app) .wp-card .wp-fav.wp-on .wp-i": { "animation": "wpq-heart .3s" } },
  { ":where(.wp-app) .wp-tags": { "position": "absolute", "top": "9px", "left": "9px", "z-index": "1", "display": "flex", "flex-direction": "column", "gap": "4px", "align-items": "flex-start" } },
  { ":where(.wp-app) .wp-tag": { "display": "inline-flex", "align-items": "center", "gap": "4px", "height": "21px", "padding": "0 7px", "border-radius": "7px", "font-size": "11px", "font-weight": "800", "letter-spacing": ".03em", "background": "rgb(var(--wp-surface))", "color": "rgb(var(--wp-ink))", "box-shadow": "0 1px 2px rgba(42,21,38,.16)" } },
  { ":where(.wp-app) .wp-tag.wp-shiny": { "color": "rgb(var(--wp-legend))" } },
  { ":where(.wp-app) .wp-tag.wp-legend": { "background": "rgb(var(--wp-ink))", "color": "rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-tag.wp-fmtline": { "color": "rgb(var(--wp-accent-ink))" } },
  { ":where(.wp-app) .wp-tag.wp-gone": { "background": "rgb(var(--wp-ink))", "color": "rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-fmtline": { "position": "absolute", "left": "9px", "bottom": "9px", "z-index": "1" } },
  { ":where(.wp-app) .wp-cb": { "display": "flex", "flex-direction": "column", "gap": "7px", "padding": "11px 12px 12px", "min-width": "0", "flex": "1" } },
  { ":where(.wp-app) .wp-cb .wp-lv": { "font-weight": "700", "color": "rgb(var(--wp-ink-3))", "font-size": "12.5px", "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-ivm": { "display": "inline-flex", "align-items": "flex-end", "gap": "2px", "height": "14px" } },
  { ":where(.wp-app) .wp-ivm span": { "width": "5px", "border-radius": "2px", "background": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-ivm span.wp-max": { "background": "rgb(var(--wp-money))" } },
  { ":where(.wp-app) .wp-ivm span.wp-low": { "background": "rgb(var(--wp-line-2))" } },
  { ":where(.wp-app) .wp-rar": { "font-size": "12px", "font-weight": "800" } },
  { ":where(.wp-app) .wp-rar.wp-comun": { "color": "rgb(var(--wp-comun))" } },
  { ":where(.wp-app) .wp-rar.wp-raro": { "color": "rgb(var(--wp-raro))" } },
  { ":where(.wp-app) .wp-rar.wp-epico": { "color": "rgb(var(--wp-epico))" } },
  { ":where(.wp-app) .wp-rar.wp-legendario": { "color": "rgb(var(--wp-legend))" } },
  { ":where(.wp-app) .wp-cb .wp-foot": { "display": "flex", "align-items": "center", "gap": "6px", "margin-top": "auto", "padding-top": "8px", "border-top": "1px solid rgb(var(--wp-line))", "font-size": "12.5px", "color": "rgb(var(--wp-ink-2))", "font-weight": "600" } },
  { ":where(.wp-app) .wp-timer": { "display": "inline-flex", "align-items": "center", "gap": "4px", "font-weight": "700", "font-size": "12.5px", "color": "rgb(var(--wp-warn))", "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-timer.wp-hot": { "color": "rgb(var(--wp-bad))" } },
  { ":where(.wp-app) .wp-timer.wp-done": { "color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-card": { "flex-direction": "row", "align-items": "stretch", "border-radius": "14px" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-card .wp-twall": { "width": "92px", "aspect-ratio": "auto", "flex": "none" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-card .wp-spr": { "width": "72px", "height": "72px", "image-rendering": "auto" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-card .wp-spr.wp-it": { "width": "48px", "height": "48px" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-cb": { "flex-direction": "row", "flex-wrap": "wrap", "align-items": "center", "gap": "6px 18px", "padding": "10px 54px 10px 14px" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-cb .wp-foot": { "margin": "0 0 0 auto", "border": "0", "padding": "0" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-tags,\n:where(.wp-app) .wp-grid.wp-dense .wp-fmtline": { "display": "none" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-card .wp-fav": { "top": "50%", "transform": "translateY(-50%)" } },
  { ":where(.wp-app) .wp-lotpile": { "display": "grid", "grid-template-columns": "repeat(2,auto)", "gap": "0 2px", "position": "relative", "z-index": "1" } },
  { ":where(.wp-app) .wp-lotpile .wp-spr": { "width": "72px", "height": "72px", "image-rendering": "auto" } },
  { ":where(.wp-app) .wp-pager": { "display": "flex", "align-items": "center", "justify-content": "center", "gap": "14px", "padding": "8px 0", "color": "rgb(var(--wp-ink-2))", "font-weight": "600", "font-size": "13px" } },
  { ":where(.wp-app) .wp-pane": { "width": "540px", "flex": "none", "border-left": "1px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-surface))", "display": "flex", "flex-direction": "column", "min-height": "0", "animation": "wpq-sheet-in .2s both" } },
  { ":where(.wp-app) .wp-pane-bar": { "display": "flex", "align-items": "center", "gap": "6px", "height": "52px", "padding": "0 10px 0 16px", "border-bottom": "1px solid rgb(var(--wp-line))", "flex": "none" } },
  { ":where(.wp-app) .wp-pane-scroll": { "flex": "1", "min-height": "0", "overflow": "auto", "padding": "18px 20px 28px", "display": "flex", "flex-direction": "column", "gap": "18px" } },
  { ":where(.wp-app) .wp-pane-cta": { "display": "none" } },
  { ":where(.wp-app) .wp-hero": { "border-radius": "20px", "height": "250px", "flex": "none" } },
  { ":where(.wp-app) .wp-hero .wp-spr": { "animation": "wpq-pop .3s both" } },
  { ":where(.wp-app) .wp-ld-title": { "font": "600 27px/1.1 Fredoka,Figtree,sans-serif", "display": "flex", "align-items": "center", "gap": "8px", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-buybox": { "display": "flex", "flex-direction": "column", "gap": "12px", "padding": "16px", "border-radius": "18px", "border": "1px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-page))" } },
  { ":where(.wp-app) .wp-buybox .wp-acts": { "display": "flex", "gap": "8px", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-buybox .wp-acts .wp-btn.wp-lg": { "flex": "1", "min-width": "150px" } },
  { ":where(.wp-app) .wp-trust": { "display": "flex", "flex-wrap": "wrap", "gap": "6px 14px", "font-size": "12.5px", "font-weight": "600", "color": "rgb(var(--wp-ink-2))" } },
  { ":where(.wp-app) .wp-trust span": { "display": "inline-flex", "align-items": "center", "gap": "5px" } },
  { ":where(.wp-app) .wp-trust .wp-i": { "color": "rgb(var(--wp-money))" } },
  { ":where(.wp-app) .wp-trust .wp-warn .wp-i": { "color": "rgb(var(--wp-warn))" } },
  { ":where(.wp-app) .wp-sec": { "display": "flex", "flex-direction": "column", "gap": "10px" } },
  { ":where(.wp-app) .wp-sec h2": { "font": "600 16px/1.2 Fredoka,Figtree,sans-serif" } },
  { ":where(.wp-app) .wp-kv": { "display": "grid", "grid-template-columns": "repeat(auto-fit,minmax(118px,1fr))", "gap": "8px" } },
  { ":where(.wp-app) .wp-kv div": { "padding": "9px 11px", "border-radius": "12px", "background": "rgb(var(--wp-sunken))", "min-width": "0" } },
  { ":where(.wp-app) .wp-kv small": { "display": "block", "font-size": "11.5px", "font-weight": "700", "color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-kv b": { "font-weight": "700", "display": "block", "overflow": "hidden", "text-overflow": "ellipsis", "white-space": "nowrap" } },
  { ":where(.wp-app) .wp-stat": { "display": "grid", "grid-template-columns": "72px 34px 1fr 46px 50px", "align-items": "center", "gap": "8px", "font-size": "13px", "min-height": "24px" } },
  { ":where(.wp-app) .wp-stat .wp-bar": { "height": "7px", "border-radius": "4px", "background": "rgb(var(--wp-sunken))", "overflow": "hidden" } },
  { ":where(.wp-app) .wp-stat .wp-bar i": { "display": "block", "height": "100%", "border-radius": "4px", "background": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-stat .wp-iv": { "font-weight": "700", "text-align": "right" } },
  { ":where(.wp-app) .wp-stat .wp-iv.wp-max": { "color": "rgb(var(--wp-money))" } },
  { ":where(.wp-app) .wp-stat .wp-ev": { "color": "rgb(var(--wp-ink-3))", "text-align": "right", "font-size": "12px" } },
  { ":where(.wp-app) .wp-moves": { "display": "grid", "grid-template-columns": "1fr 1fr", "gap": "6px" } },
  { ":where(.wp-app) .wp-moves span": { "padding": "8px 11px", "border-radius": "11px", "border": "1px solid rgb(var(--wp-line))", "font-weight": "600", "font-size": "13px" } },
  { ":where(.wp-app) .wp-valbox": { "display": "flex", "align-items": "center", "gap": "14px", "padding": "13px 14px", "border-radius": "16px", "background": "rgb(var(--wp-money-soft))" } },
  { ":where(.wp-app) .wp-valbox .wp-spark": { "flex": "none", "width": "120px", "height": "40px" } },
  { ":where(.wp-app) .wp-valbox .wp-spark path": { "fill": "none", "stroke": "rgb(var(--wp-money))", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" } },
  { ":where(.wp-app) .wp-seller": { "display": "flex", "align-items": "center", "gap": "12px", "padding": "12px", "border-radius": "16px", "border": "1px solid rgb(var(--wp-line))" } },
  { ":where(.wp-app) .wp-bidrow": { "display": "flex", "align-items": "center", "gap": "8px", "padding": "7px 0", "border-bottom": "1px solid rgb(var(--wp-line))", "font-size": "13px" } },
  { ":where(.wp-app) .wp-bidrow.wp-last": { "border": "0" } },
  { ":where(.wp-app) .wp-wantrow": { "display": "flex", "flex-wrap": "wrap", "gap": "6px" } },
  { ":where(.wp-app) .wp-tr": { "flex": "1", "min-width": "0", "display": "flex" } },
  { ":where(.wp-app) .wp-trw .wp-c-narrow": { "display": "none" } },
  { ":where(.wp-app) .wp-tr-list": { "width": "400px", "flex": "none", "border-right": "1px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-surface))", "display": "flex", "flex-direction": "column", "min-height": "0" } },
  { ":where(.wp-app) .wp-tr-head": { "padding": "18px 16px 10px", "display": "flex", "flex-direction": "column", "gap": "12px", "flex": "none" } },
  { ":where(.wp-app) .wp-tr-head h1": { "font": "600 24px/1.15 Fredoka,Figtree,sans-serif" } },
  { ":where(.wp-app) .wp-hscroll": { "display": "flex", "gap": "6px", "overflow-x": "auto", "scrollbar-width": "none", "padding-bottom": "2px" } },
  { ":where(.wp-app) .wp-fchip": { "height": "30px", "padding": "0 12px", "border-radius": "999px", "border": "1px solid rgb(var(--wp-line-2))", "font-weight": "700", "font-size": "12.5px", "color": "rgb(var(--wp-ink-2))", "white-space": "nowrap", "flex": "none" } },
  { ":where(.wp-app) .wp-fchip:hover": { "border-color": "rgb(var(--wp-ink-3))", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-fchip.wp-on": { "background": "rgb(var(--wp-ink))", "border-color": "rgb(var(--wp-ink))", "color": "rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-tr-scroll": { "flex": "1", "min-height": "0", "overflow": "auto", "padding": "0 8px 20px" } },
  { ":where(.wp-app) .wp-tr-grp": { "display": "flex", "align-items": "center", "gap": "8px", "padding": "14px 8px 6px", "font-size": "12px", "font-weight": "800", "letter-spacing": ".06em", "text-transform": "uppercase", "color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-tr-grp.wp-me": { "color": "rgb(var(--wp-accent-ink))" } },
  { ":where(.wp-app) .wp-trow": { "display": "flex", "align-items": "center", "gap": "11px", "width": "100%", "padding": "10px 8px", "border-radius": "14px", "min-width": "0" } },
  { ":where(.wp-app) .wp-trow:hover": { "background": "rgb(var(--wp-sunken))" } },
  { ":where(.wp-app) .wp-trow.wp-on": { "background": "rgb(var(--wp-accent-soft))" } },
  { ":where(.wp-app) .wp-trow .wp-t1": { "font-weight": "800", "line-height": "1.25" } },
  { ":where(.wp-app) .wp-trow .wp-t2": { "font-size": "12.5px", "color": "rgb(var(--wp-ink-2))", "line-height": "1.3" } },
  { ":where(.wp-app) .wp-trow.wp-me .wp-t2": { "color": "rgb(var(--wp-accent-ink))", "font-weight": "700" } },
  { ":where(.wp-app) .wp-trow .wp-side": { "margin-left": "auto", "text-align": "right", "flex": "none", "font-size": "12px", "color": "rgb(var(--wp-ink-3))", "line-height": "1.35" } },
  { ":where(.wp-app) .wp-trow .wp-side b": { "display": "block", "color": "rgb(var(--wp-ink))", "font-size": "13.5px" } },
  { ":where(.wp-app) .wp-tr-detail": { "flex": "1", "min-width": "0", "overflow": "auto", "padding": "22px 26px 40px" } },
  { ":where(.wp-app) .wp-tr-in": { "max-width": "860px", "margin": "0 auto", "display": "flex", "flex-direction": "column", "gap": "16px" } },
  { ":where(.wp-app) .wp-tr-back": { "display": "none" } },
  { ":where(.wp-app) .wp-dealhead": { "display": "flex", "align-items": "center", "gap": "14px", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-dealhead h2": { "font": "600 23px/1.15 Fredoka,Figtree,sans-serif" } },
  { ":where(.wp-app) .wp-steps": { "display": "flex", "gap": "0" } },
  { ":where(.wp-app) .wp-step": { "flex": "1", "display": "flex", "flex-direction": "column", "gap": "6px", "position": "relative", "padding-right": "10px", "min-width": "0" } },
  { ":where(.wp-app) .wp-step .wp-pin": { "width": "26px", "height": "26px", "border-radius": "13px", "border": "2px solid rgb(var(--wp-line-2))", "background": "rgb(var(--wp-surface))", "display": "grid", "place-items": "center", "color": "transparent", "position": "relative", "z-index": "1", "font-weight": "800", "font-size": "12px" } },
  { ":where(.wp-app) .wp-step::before": { "content": "\"\"", "position": "absolute", "top": "12px", "left": "26px", "right": "0", "height": "2px", "background": "rgb(var(--wp-line-2))" } },
  { ":where(.wp-app) .wp-step.wp-last::before": { "display": "none" } },
  { ":where(.wp-app) .wp-step.wp-done .wp-pin": { "background": "rgb(var(--wp-money))", "border-color": "rgb(var(--wp-money))", "color": "#fff" } },
  { ":where(.wp-app) .wp-step.wp-done::before": { "background": "rgb(var(--wp-money))" } },
  { ":where(.wp-app) .wp-step.wp-now .wp-pin": { "border-color": "rgb(var(--wp-accent))", "color": "rgb(var(--wp-accent))", "box-shadow": "0 0 0 4px rgb(var(--wp-accent-soft))" } },
  { ":where(.wp-app) .wp-step.wp-bad .wp-pin": { "background": "rgb(var(--wp-bad))", "border-color": "rgb(var(--wp-bad))", "color": "#fff" } },
  { ":where(.wp-app) .wp-step b": { "font-weight": "800", "font-size": "13.5px" } },
  { ":where(.wp-app) .wp-step small": { "font-size": "12px", "color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-todo": { "display": "flex", "flex-direction": "column", "gap": "12px", "padding": "16px", "border-radius": "18px", "background": "rgb(var(--wp-accent-soft))", "color": "rgb(var(--wp-ink))" } },
  { ":where(.wp-app) .wp-todo.wp-wait": { "background": "rgb(var(--wp-sunken))" } },
  { ":where(.wp-app) .wp-todo.wp-done": { "background": "rgb(var(--wp-money-soft))" } },
  { ":where(.wp-app) .wp-todo.wp-bad": { "background": "rgb(var(--wp-bad-soft))" } },
  { ":where(.wp-app) .wp-todo h3": { "font": "600 18px/1.2 Fredoka,Figtree,sans-serif" } },
  { ":where(.wp-app) .wp-todo .wp-acts": { "display": "flex", "gap": "8px", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-two": { "display": "grid", "grid-template-columns": "repeat(auto-fit,minmax(min(300px,100%),1fr))", "gap": "14px" } },
  { ":where(.wp-app) .wp-sum": { "display": "flex", "flex-direction": "column", "gap": "7px" } },
  { ":where(.wp-app) .wp-sum .wp-ln": { "display": "flex", "justify-content": "space-between", "gap": "12px", "color": "rgb(var(--wp-ink-2))" } },
  { ":where(.wp-app) .wp-sum .wp-ln b": { "color": "rgb(var(--wp-ink))", "font-weight": "700" } },
  { ":where(.wp-app) .wp-sum .wp-ln.wp-tot": { "padding-top": "9px", "border-top": "1px solid rgb(var(--wp-line))", "color": "rgb(var(--wp-ink))", "font-weight": "800", "font-size": "16px" } },
  { ":where(.wp-app) .wp-swap": { "display": "flex", "align-items": "center", "gap": "12px", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-swap .wp-side": { "flex": "1", "min-width": "150px", "display": "flex", "align-items": "center", "gap": "10px", "padding": "10px", "border-radius": "14px", "border": "1px solid rgb(var(--wp-line))" } },
  { ":where(.wp-app) .wp-kpis": { "display": "grid", "grid-template-columns": "repeat(auto-fit,minmax(150px,1fr))", "gap": "12px" } },
  { ":where(.wp-app) .wp-kpi": { "padding": "14px 16px", "border-radius": "16px", "background": "rgb(var(--wp-surface))", "border": "1px solid rgb(var(--wp-line))" } },
  { ":where(.wp-app) .wp-kpi small": { "font-size": "12px", "font-weight": "700", "color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-kpi b": { "display": "block", "font": "600 24px/1.2 Fredoka,Figtree,sans-serif" } },
  { ":where(.wp-app) .wp-tbl": { "display": "flex", "flex-direction": "column" } },
  { ":where(.wp-app) .wp-trw": { "display": "grid", "grid-template-columns": "minmax(200px,2.2fr) 1fr 1fr .7fr .7fr 1fr 132px", "align-items": "center", "gap": "12px", "padding": "10px 16px", "border-top": "1px solid rgb(var(--wp-line))", "min-height": "64px" } },
  { ":where(.wp-app) .wp-trw.wp-th": { "min-height": "38px", "font-size": "12px", "font-weight": "800", "letter-spacing": ".05em", "text-transform": "uppercase", "color": "rgb(var(--wp-ink-3))", "border-top": "0" } },
  { ":where(.wp-app) .wp-trw .wp-acts": { "display": "flex", "gap": "2px", "justify-content": "flex-end" } },
  { ":where(.wp-app) .wp-split": { "display": "grid", "grid-template-columns": "minmax(0,1fr)", "gap": "20px" } },
  { ":where(.wp-app) .wp-review": { "display": "flex", "flex-direction": "column", "gap": "6px", "padding": "13px 0", "border-top": "1px solid rgb(var(--wp-line))" } },
  { ":where(.wp-app) .wp-review.wp-first": { "border-top": "0", "padding-top": "0" } },
  { ":where(.wp-app) .wp-vd": { "flex": "1", "min-width": "0", "display": "flex" } },
  { ":where(.wp-app) .wp-vd-pick": { "flex": "1.15", "min-width": "0", "overflow": "auto", "padding": "20px 22px 36px", "display": "flex", "flex-direction": "column", "gap": "14px" } },
  { ":where(.wp-app) .wp-vd-form": { "flex": "1", "min-width": "0", "max-width": "620px", "overflow": "auto", "border-left": "1px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-surface))", "padding": "20px 22px 36px", "display": "flex", "flex-direction": "column", "gap": "16px" } },
  { ":where(.wp-app) .wp-vd-next": { "display": "none" } },
  { ":where(.wp-app) .wp-slots": { "display": "grid", "grid-template-columns": "repeat(6,minmax(0,1fr))", "gap": "8px" } },
  { ":where(.wp-app) .wp-slot": { "position": "relative", "aspect-ratio": "1", "border-radius": "14px", "border": "1.5px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-surface))", "display": "grid", "place-items": "center", "transition": "transform .12s,border-color .12s,box-shadow .12s", "overflow": "hidden" } },
  { ":where(.wp-app) .wp-slot.wp-none": { "border-style": "dashed", "background": "transparent" } },
  { ":where(.wp-app) .wp-slot.wp-has:hover": { "transform": "translateY(-2px)", "border-color": "rgb(var(--wp-line-2))", "box-shadow": "var(--wp-shadow)" } },
  { ":where(.wp-app) .wp-slot .wp-spr": { "width": "76%", "height": "76%", "image-rendering": "auto" } },
  { ":where(.wp-app) .wp-slot.wp-on": { "border-color": "rgb(var(--wp-accent))", "box-shadow": "0 0 0 2px rgb(var(--wp-accent))", "background": "rgb(var(--wp-accent-soft))" } },
  { ":where(.wp-app) .wp-slot .wp-lv": { "position": "absolute", "left": "4px", "bottom": "3px", "z-index": "1", "padding": "0 4px", "border-radius": "6px", "background": "rgb(var(--wp-surface) / .88)", "font-size": "10.5px", "font-weight": "800", "line-height": "15px", "color": "rgb(var(--wp-ink-2))" } },
  { ":where(.wp-app) .wp-slot .wp-mark": { "position": "absolute", "top": "5px", "right": "5px", "width": "19px", "height": "19px", "border-radius": "10px", "background": "rgb(var(--wp-accent))", "color": "rgb(var(--wp-on-accent))", "display": "grid", "place-items": "center" } },
  { ":where(.wp-app) .wp-slot.wp-listed": { "opacity": ".55", "cursor": "not-allowed" } },
  { ":where(.wp-app) .wp-slot .wp-flag": { "position": "absolute", "top": "5px", "left": "5px", "right": "5px", "font-size": "10px", "font-weight": "800", "text-align": "center", "background": "rgb(var(--wp-ink))", "color": "rgb(var(--wp-surface))", "border-radius": "6px", "padding": "1px 0" } },
  { ":where(.wp-app) .wp-slot.wp-match": { "border-color": "rgb(var(--wp-money))", "box-shadow": "0 0 0 2px rgb(var(--wp-money-soft))" } },
  { ":where(.wp-app) .wp-cat": { "display": "grid", "grid-template-columns": "repeat(auto-fill,minmax(128px,1fr))", "gap": "8px" } },
  { ":where(.wp-app) .wp-cat button": { "display": "flex", "flex-direction": "column", "align-items": "center", "gap": "4px", "padding": "10px 8px", "border-radius": "14px", "border": "1.5px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-surface))", "text-align": "center", "font-weight": "700", "font-size": "12.5px", "line-height": "1.25" } },
  { ":where(.wp-app) .wp-cat button:hover": { "border-color": "rgb(var(--wp-line-2))", "box-shadow": "var(--wp-shadow)" } },
  { ":where(.wp-app) .wp-cat button.wp-on": { "border-color": "rgb(var(--wp-accent))", "background": "rgb(var(--wp-accent-soft))" } },
  { ":where(.wp-app) .wp-cat small": { "color": "rgb(var(--wp-ink-3))", "font-weight": "600" } },
  { ":where(.wp-app) .wp-fmt": { "display": "grid", "grid-template-columns": "repeat(auto-fit,minmax(118px,1fr))", "gap": "8px" } },
  { ":where(.wp-app) .wp-fmt button": { "display": "flex", "flex-direction": "column", "gap": "3px", "padding": "11px 12px", "border-radius": "14px", "border": "1.5px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-surface))", "min-width": "0" } },
  { ":where(.wp-app) .wp-fmt button:hover:not(:disabled)": { "border-color": "rgb(var(--wp-line-2))" } },
  { ":where(.wp-app) .wp-fmt button.wp-on": { "border-color": "rgb(var(--wp-accent))", "background": "rgb(var(--wp-accent-soft))" } },
  { ":where(.wp-app) .wp-fmt b": { "display": "flex", "align-items": "center", "gap": "6px", "font-weight": "800", "font-size": "13.5px" } },
  { ":where(.wp-app) .wp-fmt small": { "font-size": "12px", "color": "rgb(var(--wp-ink-2))", "line-height": "1.3" } },
  { ":where(.wp-app) .wp-preview": { "display": "flex", "gap": "14px", "align-items": "center", "padding": "12px", "border-radius": "18px", "border": "1px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-page))" } },
  { ":where(.wp-app) .wp-fgrid": { "display": "grid", "grid-template-columns": "repeat(auto-fit,minmax(150px,1fr))", "gap": "12px" } },
  { ":where(.wp-app) .wp-stepper": { "display": "inline-flex", "align-items": "center", "gap": "4px", "border": "1px solid rgb(var(--wp-line-2))", "border-radius": "12px", "padding": "3px", "background": "rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-stepper b": { "min-width": "42px", "text-align": "center", "font-weight": "800", "font-size": "15px" } },
  { ":where(.wp-app) .wp-scrim": { "position": "absolute", "inset": "0", "background": "rgb(var(--wp-scrim) / var(--wp-scrim-a))", "z-index": "20", "display": "flex", "align-items": "center", "justify-content": "center", "padding": "20px", "animation": "wpq-in .15s both" } },
  { ":where(.wp-app) .wp-scrim.wp-side": { "justify-content": "flex-end", "padding": "0", "align-items": "stretch" } },
  { ":where(.wp-app) .wp-dlg": { "width": "100%", "max-width": "500px", "max-height": "100%", "background": "rgb(var(--wp-surface))", "border-radius": "22px", "box-shadow": "var(--wp-shadow-lg)", "display": "flex", "flex-direction": "column", "min-height": "0", "animation": "wpq-pop .2s both" } },
  { ":where(.wp-app) .wp-dlg.wp-wide": { "max-width": "640px" } },
  { ":where(.wp-app) .wp-dlg-head": { "display": "flex", "align-items": "flex-start", "gap": "10px", "padding": "18px 14px 6px 22px", "flex": "none" } },
  { ":where(.wp-app) .wp-dlg-head h2": { "font": "600 21px/1.2 Fredoka,Figtree,sans-serif" } },
  { ":where(.wp-app) .wp-dlg-body": { "padding": "10px 22px 6px", "overflow": "auto", "display": "flex", "flex-direction": "column", "gap": "14px", "min-height": "0" } },
  { ":where(.wp-app) .wp-dlg-foot": { "display": "flex", "gap": "8px", "padding": "14px 22px 20px", "flex": "none", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-dlg-foot .wp-btn": { "flex": "1" } },
  { ":where(.wp-app) .wp-drawer": { "width": "100%", "max-width": "440px", "background": "rgb(var(--wp-surface))", "display": "flex", "flex-direction": "column", "min-height": "0", "box-shadow": "var(--wp-shadow-lg)", "animation": "wpq-sheet-in .2s both" } },
  { ":where(.wp-app) .wp-drawer.wp-left": { "margin-right": "auto", "max-width": "330px" } },
  { ":where(.wp-app) .wp-lrow": { "display": "flex", "align-items": "center", "gap": "11px", "padding": "10px", "border-radius": "14px", "border": "1px solid rgb(var(--wp-line))", "min-width": "0" } },
  { ":where(.wp-app) .wp-lrow.wp-gone": { "background": "rgb(var(--wp-sunken))" } },
  { ":where(.wp-app) .wp-lrow.wp-gone .wp-thumb": { "filter": "grayscale(1)", "opacity": ".6" } },
  { ":where(.wp-app) .wp-verdict": { "display": "flex", "align-items": "center", "gap": "8px", "padding": "9px 12px", "border-radius": "12px", "font-weight": "700", "font-size": "13px" } },
  { ":where(.wp-app) .wp-verdict.wp-ok": { "background": "rgb(var(--wp-money-soft))", "color": "rgb(var(--wp-money))" } },
  { ":where(.wp-app) .wp-verdict.wp-mid": { "background": "rgb(var(--wp-warn-soft))", "color": "rgb(var(--wp-warn))" } },
  { ":where(.wp-app) .wp-verdict.wp-low": { "background": "rgb(var(--wp-bad-soft))", "color": "rgb(var(--wp-bad))" } },
  { ":where(.wp-app) .wp-presets": { "display": "flex", "gap": "6px", "flex-wrap": "wrap" } },
  { ":where(.wp-app) .wp-done-mark": { "width": "64px", "height": "64px", "border-radius": "32px", "background": "rgb(var(--wp-money-soft))", "color": "rgb(var(--wp-money))", "display": "grid", "place-items": "center", "align-self": "center", "animation": "wpq-pop .3s both" } },
  { ":where(.wp-app) .wp-radio": { "display": "flex", "align-items": "center", "gap": "10px", "min-height": "40px", "width": "100%", "padding": "0 12px", "border-radius": "12px", "border": "1px solid rgb(var(--wp-line))", "font-weight": "600" } },
  { ":where(.wp-app) .wp-radio.wp-on": { "border-color": "rgb(var(--wp-accent))", "background": "rgb(var(--wp-accent-soft))" } },
  { ":where(.wp-app) .wp-radio .wp-o": { "width": "18px", "height": "18px", "border-radius": "9px", "border": "2px solid rgb(var(--wp-line-2))", "flex": "none" } },
  { ":where(.wp-app) .wp-radio.wp-on .wp-o": { "border": "5px solid rgb(var(--wp-accent))" } },
  { ":where(.wp-app) .wp-rate": { "display": "flex", "gap": "4px" } },
  { ":where(.wp-app) .wp-rate button": { "width": "44px", "height": "44px", "border-radius": "12px", "display": "grid", "place-items": "center", "color": "rgb(var(--wp-line-2))" } },
  { ":where(.wp-app) .wp-rate button.wp-on": { "color": "rgb(var(--wp-gold))" } },
  { ":where(.wp-app) .wp-rate button .wp-i": { "width": "28px", "height": "28px", "fill": "currentColor", "stroke": "none" } },
  { ":where(.wp-app) .wp-toast": { "position": "absolute", "left": "50%", "bottom": "26px", "transform": "translateX(-50%)", "z-index": "40", "display": "flex", "align-items": "center", "gap": "10px", "padding": "11px 16px", "border-radius": "14px", "background": "rgb(var(--wp-ink))", "color": "rgb(var(--wp-surface))", "font-weight": "700", "box-shadow": "var(--wp-shadow-lg)", "animation": "wpq-in .2s both", "max-width": "calc(100% - 32px)" } },
  { ":where(.wp-app) .wp-toast .wp-i": { "color": "rgb(var(--wp-gold))" } },
  { ":where(.wp-app) .wp-toast.wp-bad .wp-i": { "color": "#FF9D94" } },
  { "@container wp (min-width:1900px)": {
  ":where(.wp-app) .wp-pane": { "width": "620px" },
  ":where(.wp-app) .wp-rail": { "width": "272px" },
  ":where(.wp-app) .wp-grid": { "grid-template-columns": "repeat(auto-fill,minmax(212px,1fr))" },
  ":where(.wp-app) .wp-tr-list": { "width": "460px" },
  ":where(.wp-app) .wp-split": { "grid-template-columns": "minmax(0,1.7fr) minmax(360px,1fr)" },
  ":where(.wp-app) .wp-scr-in": { "max-width": "1900px" },
  ":where(.wp-app) .wp-tr-in": { "max-width": "1100px" },
  ":where(.wp-app) .wp-slots": { "grid-template-columns": "repeat(10,minmax(0,1fr))" },
} },
  { "@container wp (min-width:1500px) and (max-width:1899px)": {
  ":where(.wp-app) .wp-split": { "grid-template-columns": "minmax(0,1.7fr) minmax(340px,1fr)" },
} },
  { "@container wp (max-width:1320px)": {
  ":where(.wp-app) .wp-mk.wp-has-pane .wp-rail": { "display": "none" },
  ":where(.wp-app) .wp-mk.wp-has-pane .wp-filters-btn": { "display": "inline-flex" },
  ":where(.wp-app) .wp-pane": { "width": "500px" },
} },
  { "@container wp (max-width:1179px)": {
  ":where(.wp-app) .wp-rail": { "display": "none" },
  ":where(.wp-app) .wp-filters-btn": { "display": "inline-flex" },
  ":where(.wp-app) .wp-pane": { "position": "absolute", "inset": "0", "width": "auto", "border": "0", "z-index": "8" },
  ":where(.wp-app) .wp-pane-scroll": { "padding": "16px max(18px,calc(50% - 360px)) 28px" },
  ":where(.wp-app) .wp-search": { "max-width": "none" },
  ":where(.wp-app) .wp-wallet": { "display": "none" },
  ":where(.wp-app) .wp-tr-list": { "width": "340px" },
  ":where(.wp-app) .wp-vd-form": { "max-width": "480px" },
  ":where(.wp-app) .wp-trw": { "grid-template-columns": "minmax(180px,2fr) 1fr 1fr 1fr 132px" },
  ":where(.wp-app) .wp-trw .wp-c-opt": { "display": "none" },
} },
  { "@container wp (max-width:859px)": {
  ":where(.wp-app) .wp-top": { "gap": "8px", "padding": "0 12px" },
  ":where(.wp-app) .wp-nav a": { "padding": "0 10px", "font-size": "13.5px" },
  ":where(.wp-app) .wp-brand span": { "display": "none" },
  ":where(.wp-app) .wp-tr.wp-has-open .wp-tr-list": { "display": "none" },
  ":where(.wp-app) .wp-tr:not(.wp-has-open) .wp-tr-detail": { "display": "none" },
  ":where(.wp-app) .wp-tr-list": { "width": "auto", "flex": "1", "border": "0" },
  ":where(.wp-app) .wp-tr-back": { "display": "inline-flex" },
  ":where(.wp-app) .wp-tr-detail": { "padding": "14px 16px 28px" },
  ":where(.wp-app) .wp-vd.wp-step-form .wp-vd-pick": { "display": "none" },
  ":where(.wp-app) .wp-vd.wp-step-pick .wp-vd-form": { "display": "none" },
  ":where(.wp-app) .wp-vd-form": { "max-width": "none", "border": "0" },
  ":where(.wp-app) .wp-vd-next": { "display": "flex" },
  ":where(.wp-app) .wp-scr": { "padding": "16px 16px 32px" },
  ":where(.wp-app) .wp-mk-body": { "padding": "14px 16px 32px" },
} },
  { "@container wp (max-width:699px)": {
  ":where(.wp-app) .wp-nav,\n:where(.wp-app) .wp-tools .wp-sellbtn": { "display": "none" },
  ":where(.wp-app) .wp-tabs": { "display": "flex" },
  ":where(.wp-app) .wp-top": { "height": "54px" },
  ":where(.wp-app) .wp-brand img,\n:where(.wp-app) .wp-brand .wp-brandmark": { "width": "30px", "height": "30px" },
  ":where(.wp-app) .wp-grid": { "grid-template-columns": "repeat(2,minmax(0,1fr))", "gap": "10px" },
  ":where(.wp-app) .wp-card .wp-spr": { "width": "120px", "height": "120px" },
  ":where(.wp-app) .wp-card .wp-spr.wp-it": { "width": "64px", "height": "64px" },
  ":where(.wp-app) .wp-btn": { "height": "44px" },
  ":where(.wp-app) .wp-btn.wp-sm": { "height": "36px" },
  ":where(.wp-app) .wp-ibtn": { "width": "44px", "height": "44px" },
  ":where(.wp-app) .wp-ibtn.wp-sm": { "width": "36px", "height": "36px" },
  ":where(.wp-app) .wp-seg button": { "height": "38px" },
  ":where(.wp-app) .wp-fchip": { "height": "36px" },
  ":where(.wp-app) .wp-chk,\n:where(.wp-app) .wp-sw": { "min-height": "44px" },
  ":where(.wp-app) .wp-scrim": { "padding": "0", "align-items": "flex-end" },
  ":where(.wp-app) .wp-dlg,\n:where(.wp-app) .wp-dlg.wp-wide": { "max-width": "none", "border-radius": "22px 22px 0 0", "max-height": "92%" },
  ":where(.wp-app) .wp-drawer,\n:where(.wp-app) .wp-drawer.wp-left": { "max-width": "none" },
  ":where(.wp-app) .wp-pane-bar": { "height": "54px" },
  ":where(.wp-app) .wp-hero": { "height": "210px" },
  ":where(.wp-app) .wp-spr.wp-hero": { "width": "192px", "height": "192px" },
  ":where(.wp-app) .wp-pane-cta": { "display": "flex", "gap": "8px", "padding": "10px 14px 14px", "border-top": "1px solid rgb(var(--wp-line))", "background": "rgb(var(--wp-surface))", "flex": "none" },
  ":where(.wp-app) .wp-pane-cta .wp-btn": { "flex": "1" },
  ":where(.wp-app) .wp-trw": { "grid-template-columns": "minmax(0,1fr) auto", "min-height": "0", "padding": "12px 14px" },
  ":where(.wp-app) .wp-trw.wp-th,\n:where(.wp-app) .wp-trw .wp-c-mid": { "display": "none" },
  ":where(.wp-app) .wp-trw .wp-c-narrow": { "display": "inline-flex", "align-self": "flex-start", "margin-top": "4px" },
  ":where(.wp-app) .wp-slots": { "grid-template-columns": "repeat(5,minmax(0,1fr))", "gap": "6px" },
  ":where(.wp-app) .wp-stat": { "grid-template-columns": "64px 30px 1fr 42px 46px" },
  ":where(.wp-app) .wp-toast": { "bottom": "74px" },
  ":where(.wp-app) .wp-pagehead h1": { "font-size": "23px" },
  ":where(.wp-app) .wp-shelf-row": { "grid-auto-columns": "78%" },
  ":where(.wp-app) .wp-steps": { "flex-direction": "column", "gap": "12px" },
  ":where(.wp-app) .wp-step": { "flex-direction": "row", "align-items": "center", "gap": "10px" },
  ":where(.wp-app) .wp-step::before": { "top": "26px", "left": "12px", "right": "auto", "bottom": "-12px", "width": "2px", "height": "auto" },
  ":where(.wp-app) .wp-step .wp-tx": { "display": "flex", "flex-direction": "column" },
} },
  { "@container wp (max-height:560px)": {
  ":where(.wp-app) .wp-top": { "height": "50px" },
  ":where(.wp-app) .wp-hero": { "height": "124px" },
  ":where(.wp-app) .wp-spr.wp-hero": { "width": "116px", "height": "116px" },
  ":where(.wp-app) .wp-spr.wp-hero.wp-it": { "width": "72px", "height": "72px" },
  ":where(.wp-app) .wp-pane-bar": { "height": "44px" },
  ":where(.wp-app) .wp-pane-scroll": { "gap": "12px", "padding-top": "12px" },
  ":where(.wp-app) .wp-hero .wp-lotpile .wp-spr": { "width": "64px", "height": "64px" },
  ":where(.wp-app) .wp-mk-body,\n:where(.wp-app) .wp-scr": { "padding-top": "12px" },
  ":where(.wp-app) .wp-rail": { "padding-top": "12px", "gap": "12px" },
  ":where(.wp-app) .wp-shelf": { "display": "none" },
  ":where(.wp-app) .wp-tr-head": { "padding-top": "12px" },
  ":where(.wp-app) .wp-tr-detail,\n:where(.wp-app) .wp-vd-pick,\n:where(.wp-app) .wp-vd-form": { "padding-top": "14px" },
} },
  { "@media (prefers-reduced-motion:reduce)": {
  ":where(.wp-app) *,\n:where(.wp-app) *::before,\n:where(.wp-app) *::after": { "animation": "none !important", "transition": "none !important" },
} },
  { ":where(.wp-app) .wp-mk": { "position": "relative" } },
  { ":where(.wp-app) .wp-rail-head,\n:where(.wp-app) .wp-rail-foot,\n:where(.wp-app) .wp-rail-scrim,\n:where(.wp-app) .wp-vd-back": { "display": "none" } },
  { ":where(.wp-app) .wp-scrim-x": { "position": "absolute", "inset": "0", "cursor": "default" } },
  { ":where(.wp-app) .wp-dlg,\n:where(.wp-app) .wp-drawer": { "position": "relative", "z-index": "1" } },
  { ":where(.wp-app) .wp-drawer-foot": { "padding": "14px 22px 20px", "border-top": "1px solid rgb(var(--wp-line))", "gap": "12px", "flex": "none" } },
  { ":where(.wp-app) .wp-step .wp-tx": { "display": "flex", "flex-direction": "column", "gap": "1px", "min-width": "0" } },
  { ":where(.wp-app) .wp-step .wp-pin": { "color": "rgb(var(--wp-ink-3))" } },
  { ":where(.wp-app) .wp-ring-sm": { "width": "36px", "height": "36px", "border-radius": "12px", "background": "rgb(var(--wp-accent-soft))", "color": "rgb(var(--wp-accent-ink))", "display": "grid", "place-items": "center", "flex": "none" } },
  { ":where(.wp-app) .wp-chip.wp-ink": { "background": "rgb(var(--wp-ink))", "color": "rgb(var(--wp-surface))" } },
  { ":where(.wp-app) .wp-wline": { "display": "flex", "justify-content": "space-between", "gap": "4px 12px", "flex-wrap": "wrap", "font-weight": "600", "font-size": "13px", "color": "rgb(var(--wp-ink-2))" } },
  { ":where(.wp-app) .wp-txt-bad": { "color": "rgb(var(--wp-bad))", "font-weight": "700" } },
  { ":where(.wp-app) .wp-hero .wp-lotpile": { "grid-template-columns": "repeat(4,auto)" } },
  { ":where(.wp-app) .wp-hero .wp-lotpile .wp-spr": { "width": "96px", "height": "96px" } },
  { ":where(.wp-app) .wp-dlg .wp-slots": { "grid-template-columns": "repeat(6,minmax(0,1fr))" } },
  { ":where(.wp-app) .wp-mini .wp-thumb": { "display": "grid" } },
  { ":where(.wp-app) .wp-trow .wp-thumb,\n:where(.wp-app) .wp-lrow .wp-thumb,\n:where(.wp-app) .wp-dealhead .wp-thumb,\n:where(.wp-app) .wp-swap .wp-thumb,\n:where(.wp-app) .wp-preview .wp-thumb,\n:where(.wp-app) .wp-trw .wp-thumb": { "display": "grid" } },
  { ":where(.wp-app) .wp-empty .wp-row": { "margin-top": "4px" } },
  { "@container wp (max-width:1320px)": {
  ":where(.wp-app) .wp-mk.wp-fopen .wp-rail": { "display": "flex", "position": "absolute", "inset": "0 auto 0 0", "z-index": "22", "width": "min(340px,100%)", "box-shadow": "var(--wp-shadow-lg)", "border-right": "0", "padding-bottom": "0", "animation": "wpq-in .18s both" },
  ":where(.wp-app) .wp-mk.wp-fopen .wp-rail-scrim": { "display": "block", "position": "absolute", "inset": "0", "z-index": "21", "background": "rgb(var(--wp-scrim) / var(--wp-scrim-a))" },
  ":where(.wp-app) .wp-mk.wp-fopen .wp-rail-head": { "display": "flex", "align-items": "center" },
  ":where(.wp-app) .wp-mk.wp-fopen .wp-rail-foot": { "display": "flex", "gap": "8px", "position": "sticky", "bottom": "0", "background": "rgb(var(--wp-surface))", "padding": "12px 0 16px", "margin-top": "auto", "border-top": "1px solid rgb(var(--wp-line))" },
} },
  { "@container wp (max-width:859px)": {
  ":where(.wp-app) .wp-vd-back": { "display": "inline-flex" },
  ":where(.wp-app) .wp-vd-next": { "position": "sticky", "bottom": "-36px", "padding": "10px 0 14px", "background": "rgb(var(--wp-page))", "margin-top": "auto" },
} },
  { "@container wp (max-width:699px)": {
  ":where(.wp-app) .wp-tools .wp-savedbtn": { "display": "none" },
  ":where(.wp-app) button.wp-chip": { "height": "36px", "padding": "0 12px" },
  ":where(.wp-app) .wp-trw": { "grid-template-columns": "minmax(0,1fr) auto auto", "gap": "8px" },
  ":where(.wp-app) .wp-banner": { "padding": "8px 12px", "font-size": "12.5px" },
  ":where(.wp-app) .wp-pane-scroll": { "padding": "14px 14px 24px" },
  ":where(.wp-app) .wp-buybox .wp-acts .wp-btn.wp-lg": { "min-width": "0" },
  ":where(.wp-app) .wp-dlg-head": { "padding": "16px 10px 4px 18px" },
  ":where(.wp-app) .wp-dlg-body": { "padding": "10px 18px 6px" },
  ":where(.wp-app) .wp-dlg-foot": { "padding": "12px 18px 16px" },
  ":where(.wp-app) .wp-tr-head": { "padding": "14px 12px 8px" },
  ":where(.wp-app) .wp-kpis": { "grid-template-columns": "repeat(2,minmax(0,1fr))" },
  ":where(.wp-app) .wp-vd-pick,\n:where(.wp-app) .wp-vd-form": { "padding": "14px 14px 28px" },
} },
  { ":where(.wp-app) .wp-mk.wp-has-pane .wp-grid:not(.wp-dense)": { "grid-template-columns": "repeat(auto-fill,minmax(176px,1fr))" } },
  { ":where(.wp-app) .wp-mk.wp-has-pane .wp-card .wp-spr": { "width": "128px", "height": "128px" } },
  { ":where(.wp-app) .wp-mk.wp-has-pane .wp-card .wp-spr.wp-it": { "width": "64px", "height": "64px" } },
  { ":where(.wp-app) .wp-tr-list": { "min-width": "0" } },
  { ":where(.wp-app) .wp-tabs a.wp-sell .wp-blob": { "margin-top": "-7px" } },
  { ":where(.wp-app) .wp-mk .wp-card .wp-lotpile .wp-spr": { "width": "58px", "height": "58px" } },
  { ":where(.wp-app) .wp-grid.wp-dense .wp-card .wp-lotpile .wp-spr": { "width": "34px", "height": "34px" } },
]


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
        // Arcade (SmartRotom) «Cabina» — sign-painter type system (self-hosted).
        // Bungee is the display face: a single 400 weight, for marquee signs, plates and
        // buttons, never body copy. Archivo is the UI (500-800, declared for Bidkea),
        // Chivo Mono the LED figures and kickers. Each carries the canvas fallback stack.
        ar: ["Archivo", "Helvetica Neue", "Arial", "sans-serif"],
        "ar-display": ["Bungee", "Arial Black", "sans-serif"],
        "ar-mono": ["Chivo Mono", "Courier New", "monospace"],
        // PC (SmartRotom) — the storage console, triple type system (self-hosted).
        // Chakra Petch is the squared-off HUD face: it carries the wordmark, box
        // names and panel titles and nothing else. Every figure — dex numbers,
        // levels, box counts, IV/EV, stat totals — is JetBrains Mono, because the
        // whole app is a grid of numbers that must align down a column.
        pc: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        "pc-display": ["Chakra Petch", "Inter", "ui-sans-serif", "sans-serif"],
        "pc-mono": ["JetBrains Mono", "ui-monospace", "monospace"],
        // Taxi (SmartRotom) — «Mostrador» type system (self-hosted).
        // Barlow carries the interface; Barlow Condensed is the sign (plates, codes,
        // headings); every figure (fares, coords, distances) is JetBrains Mono.
        tx: ["Barlow", "system-ui", "sans-serif"],
        "tx-sign": ["Barlow Condensed", "Arial Narrow", "sans-serif"],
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
        wp: ["Figtree", "Nunito", "ui-sans-serif", "system-ui", "sans-serif"],
        "wp-display": ["Fredoka", "Nunito", "ui-rounded", "sans-serif"],
        "wp-mono": ["Nunito", "ui-sans-serif", "system-ui", "sans-serif"],
        // Rooker (SmartRotom) — the social nest. Three faces, one job each:
        // `rk` is the body (Instrument Sans in Plumaje, the reader's own system UI
        // in Clásico, so the timeline reads like the platform it imitates),
        // `rk-display` the headings, wordmark and figures (Gabarito in Plumaje,
        // system in Clásico) and `rk-mono` the coordinates. Both swap through
        // `--rk-font` / `--rk-font-display` on the scope root.
        rk: ["var(--rk-font)", "ui-sans-serif", "system-ui", "sans-serif"],
        "rk-display": ["var(--rk-font-display)", "ui-sans-serif", "system-ui", "sans-serif"],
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
        // Wingull Garaje and GPS. Garaje speaks in Archivo with its width axis (Bidkea keeps the plain file) and
        // paints in Saira Stencil One; GPS speaks in Overpass, the letter of the road signs.
        gj: ["Archivo Width", "Archivo", "Helvetica Neue", "Arial", "sans-serif"],
        "gj-paint": ["Saira Stencil One", "Saira Condensed", "sans-serif"],
        gp: ["Overpass", "Helvetica Neue", "Arial", "sans-serif"],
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
        // Rooker (SmartRotom): the body size follows the density (15px / 14px).
        "rk-body": ["var(--rk-fs)", { lineHeight: "1.45" }],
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
        "tx-tk": "var(--tx-tk-shadow)",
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
        "wp-soft": "0 1px 2px rgba(42,21,38,.08)",
        wp: "0 10px 28px -14px rgba(42,21,38,.28)",
        "wp-btn": "0 3px 8px -5px rgba(223,63,137,.3)",
        // The primary button and the active tab sit on a much heavier drop —
        // that is what lifts the pink gradient off the pink page.
        "wp-primary": "0 10px 20px -8px rgba(223,63,137,.7)",
        "wp-tab": "0 1px 2px rgba(42,21,38,.14)",
        "wp-card-hover": "0 22px 40px -20px rgba(223,63,137,.5)",
        "wp-modal": "0 24px 60px -20px rgba(42,21,38,.4)",
        // Ring + glow in one, for the hovered/selected slot and card.
        "wp-glow":
          "0 0 0 2px rgb(var(--wp-accent)), 0 8px 20px -10px rgba(42,21,38,.3)",
        // The three rarity hovers. Literal classes, applied from the map in
        // `_utils/rarity.ts` — never `shadow-wp-${rarity}`.
        "wp-raro": "0 22px 40px -20px rgba(18,192,176,.45)",
        "wp-epico": "0 22px 40px -20px rgba(157,92,224,.5)",
        "wp-legendario": "0 22px 42px -18px rgba(243,165,31,.55)",
        "wp-slot": "0 1px 2px rgba(42,21,38,.08)",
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

        // ── Taxi (SmartRotom) · «Mostrador» ─────────────────────────────────
        // Taxi-yellow plates on a cream-and-ink counter. Every token is a full colour
        // (some are translucent, so no triplets) backed by `.tx-app` (Noche) and
        // `.tx-app[data-theme="light"]` (Día). The `tk-*` group is the paper ticket,
        // which keeps its own ink in both themes.
        tx: {
          bg: "var(--tx-bg)",
          panel: "var(--tx-panel)",
          "panel-2": "var(--tx-panel-2)",
          raise: "var(--tx-raise)",
          line: "var(--tx-line)",
          "line-2": "var(--tx-line-2)",
          ink: "var(--tx-ink)",
          "ink-2": "var(--tx-ink-2)",
          "ink-3": "var(--tx-ink-3)",
          money: "var(--tx-money)",
          ok: "var(--tx-ok)",
          "ok-bg": "var(--tx-ok-bg)",
          bad: "var(--tx-bad)",
          "bad-bg": "var(--tx-bad-bg)",
          ev: "var(--tx-ev)",
          "ev-bg": "var(--tx-ev-bg)",
          field: "var(--tx-field)",
          land: "var(--tx-land)",
          "land-line": "var(--tx-land-line)",
          grid: "var(--tx-grid)",
          ring: "var(--tx-ring)",
          "map-label": "var(--tx-map-label)",
          "sel-bg": "var(--tx-sel-bg)",
          yel: "var(--tx-yel)",
          "on-yel": "var(--tx-on-yel)",
          hd: "var(--tx-hd)",
          "hd-ink": "var(--tx-hd-ink)",
          "hd-ink-2": "var(--tx-hd-ink-2)",
          tk: "var(--tx-tk)",
          "tk-ink": "var(--tx-tk-ink)",
          "tk-ink-2": "var(--tx-tk-ink-2)",
          "tk-ink-3": "var(--tx-tk-ink-3)",
          "tk-line": "var(--tx-tk-line)",
          "tk-ok": "var(--tx-tk-ok)",
          "tk-bad": "var(--tx-tk-bad)",
          "tk-bad-bg": "var(--tx-tk-bad-bg)",
          "tk-ev": "var(--tx-tk-ev)",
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
        // Arcade (SmartRotom) «Cabina» — `ar-*`. A dark room lit by warm bulbs: wood,
        // chrome, red lacquer, cream tiles. Dark-only; the app ignores the theme
        // picker's mode entirely. CSS-var backed (declared on `.ar-app`) because the
        // materials in the plugin read the palette back out of the vars. Alpha works:
        // `bg-ar-acc/40`. Roles: pri = the red pulsador, acc = amber (lit / selected),
        // ok = confirmed, bad = error; c0-c5 = rarity (Premio del día..Legendario);
        // bx1-bx3 = box colours; dim = body text, line = the lacquer rule.
        // ════════════════════════════════════════════════════════════════════
        ar: {
          bg:       "rgb(var(--ar-bg) / <alpha-value>)",
          "bg-2":   "rgb(var(--ar-bg-2) / <alpha-value>)",
          "bg-3":   "rgb(var(--ar-bg-3) / <alpha-value>)",
          hover:    "rgb(var(--ar-hover) / <alpha-value>)",
          dim:      "rgb(var(--ar-dim) / <alpha-value>)",
          pri: {
            DEFAULT: "rgb(var(--ar-pri) / <alpha-value>)",
            h:       "rgb(var(--ar-pri-h) / <alpha-value>)",
            line:    "rgb(var(--ar-pri-line) / <alpha-value>)",
          },
          acc: {
            DEFAULT: "rgb(var(--ar-acc) / <alpha-value>)",
            ink:     "rgb(var(--ar-acc-ink) / <alpha-value>)",
          },
          ok:          "rgb(var(--ar-ok) / <alpha-value>)",
          bad:         "rgb(var(--ar-bad) / <alpha-value>)",
          tile:        "rgb(var(--ar-tile) / <alpha-value>)",
          "tile-line": "rgb(var(--ar-tile-line) / <alpha-value>)",
          "tile-sub":  "rgb(var(--ar-tile-sub) / <alpha-value>)",
          screen:      "rgb(var(--ar-screen) / <alpha-value>)",
          c0: "rgb(var(--ar-c0) / <alpha-value>)",
          c1: "rgb(var(--ar-c1) / <alpha-value>)",
          c2: "rgb(var(--ar-c2) / <alpha-value>)",
          c3: "rgb(var(--ar-c3) / <alpha-value>)",
          c4: "rgb(var(--ar-c4) / <alpha-value>)",
          c5: "rgb(var(--ar-c5) / <alpha-value>)",
          bx1: "rgb(var(--ar-bx1) / <alpha-value>)",
          bx2: "rgb(var(--ar-bx2) / <alpha-value>)",
          bx3: "rgb(var(--ar-bx3) / <alpha-value>)",
          ink:  "rgb(var(--ar-ink) / <alpha-value>)",
          line: "var(--ar-line)",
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
        // Rooker (SmartRotom) — "el nido". Backed by `.rk-app` and five static
        // attributes (style, theme, ink, density, reactions); the values live in
        // the Rooker plugin below. Light/dark comes from the platform picker.
        // The ink is a runtime triplet (`--rk-accent`, five choices) and every
        // brand surface derives from it through Tailwind's alpha channel. What must
        // NOT follow the ink are the action colours: a Retrino is always green and
        // a heart is always pink. Those hues are fixed per canvas.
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
          // ── «Chicle» tokens (RGB triplets; light + [data-theme=dark] on .wp-app). ──
          // Surfaces: page < surface (cards, chrome) ; sunken = inset wells and hovers.
          page: "rgb(var(--wp-page) / <alpha-value>)",
          surface: "rgb(var(--wp-surface) / <alpha-value>)",
          sunken: "rgb(var(--wp-sunken) / <alpha-value>)",
          // Hairlines: `line` for cards and rules, `line-2` for control borders.
          line: "rgb(var(--wp-line) / <alpha-value>)",
          "line-2": "rgb(var(--wp-line-2) / <alpha-value>)",
          // Ink: text. 2 = secondary, 3 = tertiary (still >= 4.5 on page and surface).
          ink: {
            DEFAULT: "rgb(var(--wp-ink) / <alpha-value>)",
            2: "rgb(var(--wp-ink-2) / <alpha-value>)",
            3: "rgb(var(--wp-ink-3) / <alpha-value>)",
          },
          // Identity and action. `ink` is the accent AS TEXT; `on-accent` sits on a fill.
          accent: {
            DEFAULT: "rgb(var(--wp-accent) / <alpha-value>)",
            h: "rgb(var(--wp-accent-h) / <alpha-value>)",
            soft: "rgb(var(--wp-accent-soft) / <alpha-value>)",
            // legacy stops, still read by the pre-redesign pages
            strong: "rgb(var(--wp-accent-strong) / <alpha-value>)",
            light: "rgb(var(--wp-accent-light) / <alpha-value>)",
          },
          "accent-ink": "rgb(var(--wp-accent-ink) / <alpha-value>)",
          "on-accent": "rgb(var(--wp-on-accent) / <alpha-value>)",
          // Money and trust — every price, balance and "protected" mark.
          money: {
            DEFAULT: "rgb(var(--wp-money) / <alpha-value>)",
            soft: "rgb(var(--wp-money-soft) / <alpha-value>)",
          },
          // One tone vocabulary: ok = money, warn, bad, info (+ -soft tints for fills).
          ok: "rgb(var(--wp-money) / <alpha-value>)",
          warn: {
            DEFAULT: "rgb(var(--wp-warn) / <alpha-value>)",
            soft: "rgb(var(--wp-warn-soft) / <alpha-value>)",
          },
          bad: {
            DEFAULT: "rgb(var(--wp-bad) / <alpha-value>)",
            soft: "rgb(var(--wp-bad-soft) / <alpha-value>)",
          },
          info: {
            DEFAULT: "rgb(var(--wp-info) / <alpha-value>)",
            soft: "rgb(var(--wp-info-soft) / <alpha-value>)",
          },
          // Rarity words and the gold of stars/shiny marks (data-driven: use the
          // literal maps in `_utils/rarity.ts`, never `text-wp-${r}`).
          raro: "rgb(var(--wp-raro) / <alpha-value>)",
          epico: "rgb(var(--wp-epico) / <alpha-value>)",
          legend: "rgb(var(--wp-legend) / <alpha-value>)",
          comun: "rgb(var(--wp-comun) / <alpha-value>)",
          gold: "rgb(var(--wp-gold) / <alpha-value>)",
          // Dialog backdrop: `bg-wp-scrim/40`.
          scrim: "rgb(var(--wp-scrim) / <alpha-value>)",

          // ── Legacy aliases (the pre-redesign pages and the showcase still read
          // these; every one resolves onto a token above). Retire with the last
          // legacy page. ──
          bg: "rgb(var(--wp-bg) / <alpha-value>)",
          "bg-soft": "rgb(var(--wp-bg-soft) / <alpha-value>)",
          panel: "rgb(var(--wp-panel) / <alpha-value>)",
          "panel-2": "rgb(var(--wp-panel-2) / <alpha-value>)",
          cream: {
            DEFAULT: "rgb(var(--wp-cream) / <alpha-value>)",
            deep: "rgb(var(--wp-cream-deep) / <alpha-value>)",
          },
          fg: {
            DEFAULT: "rgb(var(--wp-fg) / <alpha-value>)",
            muted: "rgb(var(--wp-fg-muted) / <alpha-value>)",
            subtle: "rgb(var(--wp-fg-subtle) / <alpha-value>)",
          },
          teal: {
            DEFAULT: "rgb(var(--wp-teal) / <alpha-value>)",
            deep: "rgb(var(--wp-teal-deep) / <alpha-value>)",
          },
          green: "rgb(var(--wp-green) / <alpha-value>)",
          violet: "rgb(var(--wp-violet) / <alpha-value>)",
          "violet-strong": "rgb(var(--wp-violet-strong) / <alpha-value>)",
          amber: "rgb(var(--wp-amber) / <alpha-value>)",
          rose: "rgb(var(--wp-rose) / <alpha-value>)",
          "teal-ink":   "rgb(var(--wp-teal-ink) / <alpha-value>)",
          "violet-ink": "rgb(var(--wp-violet-ink) / <alpha-value>)",
          "gold-ink":   "rgb(var(--wp-gold-ink) / <alpha-value>)",
          "comun-ink":  "rgb(var(--wp-comun-ink) / <alpha-value>)",
          "rose-ink":   "rgb(var(--wp-rose-ink) / <alpha-value>)",
          "green-ink":  "rgb(var(--wp-green-ink) / <alpha-value>)",
          "amber-ink":  "rgb(var(--wp-amber-ink) / <alpha-value>)",
          "ok-ink":   "rgb(var(--wp-green-ink) / <alpha-value>)",
          "warn-ink": "rgb(var(--wp-amber-ink) / <alpha-value>)",
          "bad-ink":  "rgb(var(--wp-rose-ink) / <alpha-value>)",
          "info-ink": "rgb(var(--wp-info) / <alpha-value>)",
          rarity: {
            comun: "rgb(var(--wp-rarity-comun) / <alpha-value>)",
            raro: "rgb(var(--wp-rarity-raro) / <alpha-value>)",
            epico: "rgb(var(--wp-rarity-epico) / <alpha-value>)",
            legendario: "rgb(var(--wp-rarity-legendario) / <alpha-value>)",
          },
        },
        rk: {
          bg:       "rgb(var(--rk-bg) / <alpha-value>)",
          // The reading pane and the sheets: a notch off the page.
          panel:    "rgb(var(--rk-panel) / <alpha-value>)",
          card:     "rgb(var(--rk-card) / <alpha-value>)",
          elevated: "rgb(var(--rk-elevated) / <alpha-value>)",
          raised:   "rgb(var(--rk-raised) / <alpha-value>)",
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
            // The ink that sits ON the accent; one per ink, stored not computed.
            fg:      "rgb(var(--rk-accent-fg) / <alpha-value>)",
          },
          // The accent AS TEXT (links, active icons, the focus ring): per ink and
          // per canvas, precomputed in the plugin below.
          "accent-ink": "rgb(var(--rk-accent-ink) / <alpha-value>)",
          // Links: the accent in Clásico, a fixed blue in Plumaje.
          link:     "rgb(var(--rk-link) / <alpha-value>)",
          // Fixed action + status colours. They do not follow the ink.
          heart:    "rgb(var(--rk-heart) / <alpha-value>)",
          ball:     "rgb(var(--rk-ball) / <alpha-value>)",
          choque:   "rgb(var(--rk-choque) / <alpha-value>)",
          shiny:    "rgb(var(--rk-shiny) / <alpha-value>)",
          fuego:    "rgb(var(--rk-fuego) / <alpha-value>)",
          rt:       "rgb(var(--rk-rt) / <alpha-value>)",
          live:     "rgb(var(--rk-live) / <alpha-value>)",
          verified: "rgb(var(--rk-verified) / <alpha-value>)",
          // Meaning colours. The light values are already text-safe, so the
          // `-ink` tokens are the same triplets.
          ok:       "rgb(var(--rk-ok) / <alpha-value>)",
          warn:     "rgb(var(--rk-warn) / <alpha-value>)",
          bad:      "rgb(var(--rk-bad) / <alpha-value>)",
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
        // Garaje (Wingull, SmartRotom) — `.gj-app`. Colours are declared in the app's base layer.
        gj: {
          ink: "rgb(var(--gj-ink) / <alpha-value>)",
          paper: "rgb(var(--gj-paper) / <alpha-value>)",
          wall: "rgb(var(--gj-wall) / <alpha-value>)",
          muted: "rgb(var(--gj-muted) / <alpha-value>)",
          line: "rgb(var(--gj-line) / <alpha-value>)",
          oxide: "rgb(var(--gj-oxide) / <alpha-value>)",
          "oxide-dk": "rgb(var(--gj-oxide-dk) / <alpha-value>)",
          ok: "rgb(var(--gj-ok) / <alpha-value>)",
          care: "rgb(var(--gj-care) / <alpha-value>)",
        },
        // GPS (Wingull, SmartRotom) — `.gp-app`.
        gp: {
          ink: "rgb(var(--gp-ink) / <alpha-value>)",
          paper: "rgb(var(--gp-paper) / <alpha-value>)",
          route: "rgb(var(--gp-route) / <alpha-value>)",
          "route-dk": "rgb(var(--gp-route-dk) / <alpha-value>)",
          muted: "rgb(var(--gp-muted) / <alpha-value>)",
          line: "rgb(var(--gp-line) / <alpha-value>)",
          soft: "rgb(var(--gp-soft) / <alpha-value>)",
        },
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
        // Attract-mode blink. `steps(1)` at the call site on purpose — a CRT
        // cursor snaps, it does not fade.
        "ar-blink": {
          "0%, 55%": { opacity: "1" },
          "60%, 100%": { opacity: ".15" },
        },
        // Breathing amber halo on the primary/active control.
        "ar-pulse": {
          "0%, 100%": {
            boxShadow: "0 0 0 0 rgb(var(--ar-acc) / .35), inset 0 0 24px rgb(var(--ar-acc) / .18)",
          },
          "50%": {
            boxShadow: "0 0 0 6px rgb(var(--ar-acc) / 0), inset 0 0 38px rgb(var(--ar-acc) / .28)",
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
        // Card pop (toast, result panels).
        "ar-pop": {
          "0%": { transform: "scale(.6)", opacity: "0" },
          "60%": { transform: "scale(1.06)", opacity: "1" },
          "100%": { transform: "scale(1)" },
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
        "ar-blink": "ar-blink 1.05s steps(1) infinite",
        "ar-pulse": "ar-pulse 2.4s ease-in-out infinite",
        "ar-float": "ar-float 4s ease-in-out infinite",
        "ar-ring": "ar-ring 1.6s ease-out infinite",
        "ar-pop": "ar-pop .5s cubic-bezier(.2,.9,.2,1)",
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
        // Rooker (SmartRotom): the reader's density, read as `px-rk-x` / `py-rk-y`.
        "rk-x": "var(--rk-px)",
        "rk-y": "var(--rk-py)",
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
        // Three tokens that follow the reader's style: `rk` is a CONTROL (button,
        // input, tab: 11px in Plumaje, a pill in Clásico), `rk-card` a container,
        // `rk-head` the avatar (a rounded square in Plumaje, a circle in Clásico).
        // `rk-sm`, `rk-md` and `rk-pill` stay fixed for the few shapes that must
        // not change with the style (a clear-search chip, a badge, a count).
        "rk-sm": "4px",
        "rk-md": "12px",
        rk: "var(--rk-r)",
        "rk-card": "var(--rk-rc)",
        "rk-head": "var(--rk-rh)",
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
    // WINGULL (SmartRotom) — `.gj-app` (Garaje) and `.gp-app` (GPS). Scope roots only: the
    // catalogue and the pages put the class on a root and every token resolves beneath it.
    plugin(({ addBase }) => {
      addBase({
        ".gj-app": {
          "--gj-ink": "27 33 36",
          "--gj-paper": "245 246 244",
          "--gj-wall": "223 227 225",
          "--gj-muted": "86 96 101",
          "--gj-line": "205 211 209",
          "--gj-oxide": "207 58 20",
          "--gj-oxide-dk": "172 45 13",
          "--gj-ok": "23 112 74",
          "--gj-care": "154 95 9",
        },
        ".gp-app": {
          "--gp-ink": "16 32 46",
          "--gp-paper": "255 255 255",
          "--gp-muted": "82 98 112",
          "--gp-line": "213 221 227",
          "--gp-soft": "237 242 246",
          "--gp-route": "11 67 143",
          "--gp-route-dk": "7 48 106",
        },
        ".gp-app :focus-visible": {
          outline: "3px solid rgb(var(--gp-ink))",
          outlineOffset: "2px",
        },
        "@media (prefers-reduced-motion: reduce)": {
          ".gj-app *, .gj-app *::before, .gj-app *::after, .gp-app *, .gp-app *::before, .gp-app *::after": {
            animation: "none !important",
            transition: "none !important",
          },
        },
      })
    }),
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
    // ── Taxi (SmartRotom) theme layer — «Mostrador» ───────────────────────────
    // Cream-and-ink counter, taxi-yellow plates, a paper ticket that keeps its own ink.
    // Scoped to `.tx-app` (Noche) and `.tx-app[data-theme="light"]` (Día); the mode comes
    // from the platform picker. The component rules below are the approved prototype's
    // CSS, ported with a `tx-` prefix: the layout swaps are descendant-state rules
    // (`.tx-con-ticket`, `.tx-open-desglose`) inside container queries, which utilities
    // cannot express. They answer to `.tx-app`'s own size (container `tx`), never to the
    // viewport — the game window and the browser must lay out the same way.
    // Container variants only, never `theme.screens` (a height or raw media entry there
    // kills every min-[]/max-[] variant in the app).
    plugin(({ addBase, addComponents, addVariant }) => {
      addVariant("tx-q-1199", "@container tx (max-width: 1199px)")
      addVariant("tx-q-719", "@container tx (max-width: 719px)")
      addVariant("tx-short", "@container tx (max-height: 560px)")
      addBase({
        ".tx-app": {
          "--tx-yel": "#FFC629",
          "--tx-on-yel": "#15140F",
          "--tx-hd": "#131210",
          "--tx-hd-ink": "#F6F2E6",
          "--tx-hd-ink-2": "#BDB7A6",
          "--tx-fs": "'Barlow Condensed','Arial Narrow',sans-serif",
          "--tx-fu": "'Barlow',system-ui,sans-serif",
          "--tx-fn": "'JetBrains Mono',ui-monospace,monospace",
          "--tx-tk-ink": "#15140F",
          "--tx-tk-ink-2": "#4A463B",
          "--tx-tk-ink-3": "#6B6657",
          "--tx-tk-line": "rgba(21,20,15,.24)",
          "--tx-tk-ok": "#16794A",
          "--tx-tk-bad": "#A32D20",
          "--tx-tk-bad-bg": "#F8DDD7",
          "--tx-tk-ev": "#1D5FBF",
          "position": "relative",
          "minHeight": "400px",
          "overflow": "hidden",
          "background": "var(--tx-bg)",
          "color": "var(--tx-ink)",
          "font": "500 14px/1.35 var(--tx-fu)",
          "fontVariantNumeric": "tabular-nums",
          "WebkitFontSmoothing": "antialiased",
          "--tx-bg": "#131210",
          "--tx-panel": "#1B1A16",
          "--tx-panel-2": "#24221C",
          "--tx-raise": "#2E2B23",
          "--tx-line": "rgba(246,242,230,.13)",
          "--tx-line-2": "rgba(246,242,230,.26)",
          "--tx-ink": "#F6F2E6",
          "--tx-ink-2": "#C3BDAC",
          "--tx-ink-3": "#9A9483",
          "--tx-money": "#FFC629",
          "--tx-ok": "#5BD18B",
          "--tx-ok-bg": "rgba(91,209,139,.14)",
          "--tx-bad": "#FF7A6B",
          "--tx-bad-bg": "rgba(255,122,107,.13)",
          "--tx-ev": "#7CC0FF",
          "--tx-ev-bg": "rgba(124,192,255,.13)",
          "--tx-field": "#161815",
          "--tx-land": "#22251F",
          "--tx-land-line": "rgba(246,242,230,.24)",
          "--tx-grid": "rgba(246,242,230,.045)",
          "--tx-ring": "rgba(246,242,230,.34)",
          "--tx-map-label": "#9A9483",
          "--tx-sel-bg": "rgba(255,198,41,.13)",
          "--tx-tk": "#F4EFE2",
          "--tx-tk-shadow": "0 10px 30px rgba(0,0,0,.45)",
          "colorScheme": "dark",
          "containerType": "size",
          "containerName": "tx",
        },
        '.tx-app[data-theme="light"]': {
          "--tx-bg": "#E9E3D2",
          "--tx-panel": "#F4EFE1",
          "--tx-panel-2": "#FBF8EE",
          "--tx-raise": "#FFFFFF",
          "--tx-line": "rgba(21,20,15,.14)",
          "--tx-line-2": "rgba(21,20,15,.30)",
          "--tx-ink": "#15140F",
          "--tx-ink-2": "#4A463B",
          "--tx-ink-3": "#5F5A4C",
          "--tx-money": "#15140F",
          "--tx-ok": "#0F6A3E",
          "--tx-ok-bg": "rgba(22,121,74,.12)",
          "--tx-bad": "#B93426",
          "--tx-bad-bg": "rgba(185,52,38,.10)",
          "--tx-ev": "#1D5FBF",
          "--tx-ev-bg": "rgba(29,95,191,.10)",
          "--tx-field": "#DED7C3",
          "--tx-land": "#F3EEDF",
          "--tx-land-line": "rgba(21,20,15,.34)",
          "--tx-grid": "rgba(21,20,15,.06)",
          "--tx-ring": "rgba(21,20,15,.40)",
          "--tx-map-label": "#57523F",
          "--tx-sel-bg": "rgba(255,198,41,.30)",
          "--tx-tk": "#FFFDF7",
          "--tx-tk-shadow": "0 1px 0 rgba(21,20,15,.10),0 10px 26px rgba(21,20,15,.14)",
          "colorScheme": "light",
        },
      })
      addComponents({
        ".tx-in": { "display": "flex", "flexDirection": "column", "width": "100%", "height": "100%", "transformOrigin": "0 0" },
        ".tx-app button": {
          "font": "inherit",
          "color": "inherit",
          "background": "none",
          "border": "0",
          "padding": "0",
          "margin": "0",
          "cursor": "pointer",
          "textAlign": "left",
        },
        ".tx-app button:disabled": { "cursor": "not-allowed" },
        ".tx-app h1, .tx-app h2, .tx-app p, .tx-app dl, .tx-app dd": { "margin": "0" },
        ".tx-app :focus-visible": { "outline": "2px solid #15140F", "outlineOffset": "2px", "boxShadow": "0 0 0 2px #FFC629" },
        ".tx-app svg.tx-ic": {
          "flex": "none",
          "fill": "none",
          "stroke": "currentColor",
          "strokeWidth": "2",
          "strokeLinecap": "round",
          "strokeLinejoin": "round",
        },
        ".tx-code": {
          "flex": "none",
          "display": "inline-grid",
          "placeItems": "center",
          "minWidth": "40px",
          "height": "24px",
          "padding": "0 6px",
          "borderRadius": "5px",
          "background": "var(--tx-ink)",
          "color": "var(--tx-bg)",
          "font": "700 14px/1 var(--tx-fs)",
          "letterSpacing": "1px",
        },
        ".tx-eyebrow": { "font": "700 16px/1.1 var(--tx-fs)", "letterSpacing": ".2px", "color": "var(--tx-ink)" },
        ".tx-lnk": {
          "display": "inline-flex",
          "alignItems": "center",
          "gap": "6px",
          "fontWeight": "600",
          "textDecoration": "underline",
          "textUnderlineOffset": "3px",
        },
        ".tx-lnk:hover": { "textDecorationThickness": "2px" },
        ".tx-top": {
          "flex": "none",
          "display": "flex",
          "alignItems": "center",
          "gap": "18px",
          "height": "52px",
          "padding": "0 16px",
          "background": "var(--tx-hd)",
          "color": "var(--tx-hd-ink)",
        },
        ".tx-brand": { "display": "flex", "alignItems": "center", "gap": "9px", "flex": "none" },
        ".tx-brand-sign": {
          "textTransform": "uppercase",
          "display": "inline-grid",
          "placeItems": "center",
          "height": "28px",
          "padding": "0 11px",
          "borderRadius": "6px",
          "background": "var(--tx-yel)",
          "color": "var(--tx-on-yel)",
          "font": "800 20px/1 var(--tx-fs)",
          "letterSpacing": "2.2px",
        },
        ".tx-top-r": { "marginLeft": "auto", "display": "flex", "alignItems": "center", "gap": "10px", "minWidth": "0" },
        ".tx-lamp": {
          "display": "inline-flex",
          "alignItems": "center",
          "gap": "7px",
          "height": "30px",
          "padding": "0 11px",
          "borderRadius": "6px",
          "border": "1px solid rgba(246,242,230,.2)",
          "whiteSpace": "nowrap",
        },
        ".tx-lamp b": { "font": "700 14px/1 var(--tx-fs)", "letterSpacing": "1.3px" },
        ".tx-lamp-sub": { "fontSize": "12.5px", "color": "var(--tx-hd-ink-2)" },
        ".tx-lamp-dot": { "width": "9px", "height": "9px", "borderRadius": "50%", "background": "#9A9483" },
        ".tx-lamp-libre .tx-lamp-dot": { "background": "#5BD18B", "boxShadow": "0 0 0 3px rgba(91,209,139,.22)" },
        ".tx-lamp-aviso .tx-lamp-dot": { "background": "#FFC629", "boxShadow": "0 0 0 3px rgba(255,198,41,.22)" },
        ".tx-lamp-ocupado .tx-lamp-dot": { "background": "#FF7A6B", "boxShadow": "0 0 0 3px rgba(255,122,107,.22)" },
        ".tx-saldo": {
          "display": "inline-flex",
          "alignItems": "center",
          "gap": "8px",
          "height": "30px",
          "padding": "0 4px 0 6px",
          "textDecoration": "none",
          "color": "var(--tx-hd-ink)",
        },
        ".tx-saldo-l": { "font": "500 12.5px/1 var(--tx-fu)", "color": "var(--tx-hd-ink-2)" },
        ".tx-saldo-n": { "font": "800 16px/1 var(--tx-fn)", "color": "var(--tx-yel)" },
        ".tx-saldo:hover .tx-saldo-n": { "textDecoration": "underline", "textUnderlineOffset": "3px" },
        ".tx-app .tx-bono-chip": {
          "display": "inline-flex",
          "alignItems": "center",
          "gap": "7px",
          "height": "30px",
          "padding": "0 10px",
          "borderRadius": "6px",
          "border": "1px dashed rgba(246,242,230,.38)",
          "color": "var(--tx-hd-ink)",
          "textDecoration": "none",
        },
        ".tx-bono-chip:hover": { "borderStyle": "solid" },
        ".tx-bono-chip-l": { "font": "500 12.5px/1 var(--tx-fu)", "color": "var(--tx-hd-ink-2)" },
        ".tx-bono-chip b": { "font": "700 13px/1 var(--tx-fn)" },
        ".tx-checker": {
          "flex": "none",
          "height": "6px",
          "background": "linear-gradient(90deg,var(--tx-yel) 50%,var(--tx-hd) 0) 0 0/12px 3px repeat-x,linear-gradient(90deg,var(--tx-hd) 50%,var(--tx-yel) 0) 0 3px/12px 3px repeat-x",
        },
        ".tx-body": {
          "flex": "1",
          "minHeight": "0",
          "display": "grid",
        },
        ".tx-body-viajar": { "gridTemplateColumns": "320px minmax(0,1fr) 364px", "gridTemplateAreas": "\"rail map tk\"" },
        ".tx-rail": {
          "gridArea": "rail",
          "display": "flex",
          "flexDirection": "column",
          "minHeight": "0",
          "minWidth": "0",
          "background": "var(--tx-panel)",
          "borderRight": "1px solid var(--tx-line)",
        },
        ".tx-rail-top": {
          "flex": "none",
          "display": "flex",
          "flexDirection": "column",
          "gap": "8px",
          "padding": "12px 12px 10px",
          "borderBottom": "1px solid var(--tx-line)",
        },
        ".tx-search": {
          "display": "flex",
          "alignItems": "center",
          "gap": "8px",
          "height": "38px",
          "padding": "0 10px",
          "borderRadius": "8px",
          "background": "var(--tx-panel-2)",
          "border": "1px solid var(--tx-line-2)",
          "color": "var(--tx-ink-3)",
        },
        ".tx-search:focus-within": { "borderColor": "var(--tx-ink)", "color": "var(--tx-ink)" },
        ".tx-search input": {
          "flex": "1",
          "minWidth": "0",
          "height": "100%",
          "border": "0",
          "background": "none",
          "color": "var(--tx-ink)",
          "font": "500 14.5px/1 var(--tx-fu)",
          "outline": "none",
          "boxShadow": "none",
        },
        ".tx-search input::placeholder": { "color": "var(--tx-ink-3)" },
        ".tx-app .tx-search-x": { "display": "grid", "placeItems": "center", "width": "24px", "height": "24px", "borderRadius": "5px", "color": "var(--tx-ink-2)" },
        ".tx-search-x:hover": { "background": "var(--tx-raise)" },
        ".tx-filters": { "display": "flex", "alignItems": "center", "gap": "8px", "minWidth": "0" },
        ".tx-chips": {
          "flex": "1",
          "display": "flex",
          "gap": "6px",
          "minWidth": "0",
          "overflowX": "auto",
          "scrollbarWidth": "none",
          "padding": "2px 22px 2px 2px",
          "WebkitMaskImage": "linear-gradient(90deg,#000 calc(100% - 26px),transparent)",
          "maskImage": "linear-gradient(90deg,#000 calc(100% - 26px),transparent)",
        },
        ".tx-app .tx-chip": {
          "flex": "none",
          "display": "inline-flex",
          "alignItems": "center",
          "gap": "6px",
          "height": "28px",
          "padding": "0 9px",
          "borderRadius": "6px",
          "border": "1px solid var(--tx-line-2)",
          "font": "600 14.5px/1 var(--tx-fs)",
          "letterSpacing": ".4px",
          "color": "var(--tx-ink-2)",
          "whiteSpace": "nowrap",
        },
        ".tx-chip:hover": { "borderColor": "var(--tx-ink)", "color": "var(--tx-ink)" },
        ".tx-chip.tx-on": { "background": "var(--tx-ink)", "borderColor": "var(--tx-ink)", "color": "var(--tx-bg)" },
        ".tx-chip-n": {
          "font": "700 12px/1 var(--tx-fn)",
          "opacity": "0.8",
        },
        ".tx-chip-ok.tx-on": { "background": "var(--tx-ok)", "borderColor": "var(--tx-ok)", "color": "#10130F" },
        ".tx-orden select": {
          "height": "28px",
          "maxWidth": "112px",
          "padding": "0 6px",
          "borderRadius": "6px",
          "border": "1px solid var(--tx-line-2)",
          "background": "var(--tx-panel-2)",
          "color": "var(--tx-ink)",
          "font": "600 13px/1 var(--tx-fu)",
        },
        ".tx-rail-scroll": {
          "flex": "1",
          "minHeight": "0",
          "overflowY": "auto",
          "padding": "12px",
          "display": "flex",
          "flexDirection": "column",
          "gap": "16px",
          "scrollbarWidth": "thin",
          "scrollbarColor": "var(--tx-line-2) transparent",
        },
        ".tx-blk": { "display": "flex", "flexDirection": "column", "gap": "8px" },
        ".tx-atajos": { "display": "grid", "gridTemplateColumns": "repeat(3,minmax(0,1fr))", "gap": "6px" },
        ".tx-app .tx-atajo": {
          "display": "flex",
          "flexDirection": "column",
          "gap": "5px",
          "padding": "7px 8px",
          "borderRadius": "8px",
          "border": "1px solid var(--tx-line)",
          "background": "var(--tx-panel-2)",
          "minWidth": "0",
        },
        ".tx-atajo:hover": { "borderColor": "var(--tx-line-2)", "background": "var(--tx-raise)" },
        ".tx-atajo.tx-on": { "borderColor": "var(--tx-yel)", "background": "var(--tx-sel-bg)" },
        ".tx-atajo-h": { "display": "flex", "alignItems": "center", "justifyContent": "space-between", "gap": "4px", "color": "var(--tx-ink-3)" },
        ".tx-atajo-n": {
          "fontSize": "12px",
          "fontWeight": "600",
          "lineHeight": "1.2",
          "minHeight": "2.4em",
          "color": "var(--tx-ink-2)",
          "textAlign": "left",
          "display": "-webkit-box",
          "WebkitLineClamp": "2",
          "WebkitBoxOrient": "vertical",
          "overflow": "hidden",
        },
        ".tx-atajo-p": { "font": "700 12.5px/1 var(--tx-fn)", "color": "var(--tx-money)" },
        ".tx-list-head": { "display": "flex", "alignItems": "center", "justifyContent": "space-between", "gap": "8px", "minHeight": "28px" },
        ".tx-stops": { "display": "flex", "flexDirection": "column", "gap": "4px" },
        ".tx-stop": { "display": "flex", "alignItems": "center", "gap": "2px", "borderRadius": "8px", "border": "1px solid transparent" },
        ".tx-stop:hover": { "background": "var(--tx-panel-2)", "borderColor": "var(--tx-line)" },
        ".tx-stop.tx-on": { "background": "var(--tx-sel-bg)", "borderColor": "var(--tx-yel)" },
        ".tx-stop.tx-on .tx-code": { "background": "var(--tx-yel)", "color": "var(--tx-on-yel)" },
        ".tx-app .tx-stop-main": {
          "flex": "1",
          "minWidth": "0",
          "display": "flex",
          "alignItems": "center",
          "gap": "10px",
          "padding": "8px 4px 8px 8px",
          "borderRadius": "8px",
        },
        ".tx-stop-t": {
          "flex": "1",
          "minWidth": "0",
          "display": "flex",
          "flexDirection": "column",
          "gap": "2px",
        },
        ".tx-stop-t b": {
          "fontSize": "15px",
          "fontWeight": "600",
          "lineHeight": "1.2",
          "overflowWrap": "anywhere",
        },
        ".tx-stop-m": { "display": "flex", "alignItems": "center", "gap": "5px", "fontSize": "12.5px", "color": "var(--tx-ink-2)", "whiteSpace": "nowrap" },
        ".tx-brg": { "flex": "none", "display": "inline-grid", "color": "var(--tx-ink-3)" },
        ".tx-stop-evf": { "flex": "none", "color": "var(--tx-ev)", "display": "inline-grid" },
        ".tx-app .tx-evento": {
          "display": "flex",
          "alignItems": "flex-start",
          "gap": "9px",
          "padding": "6px 8px",
          "borderRadius": "8px",
          "border": "1px solid transparent",
          "minWidth": "0",
        },
        ".tx-evento:hover": { "background": "var(--tx-raise)", "borderColor": "var(--tx-line)" },
        ".tx-evento-ic": { "flex": "none", "display": "inline-grid", "marginTop": "2px", "color": "var(--tx-ev)" },
        ".tx-evento-t": { "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "1px" },
        ".tx-evento-t b": { "fontWeight": "600", "fontSize": "15px", "lineHeight": "1.2" },
        ".tx-evento-t span": { "fontSize": "12.5px", "color": "var(--tx-ink-2)" },
        ".tx-evento-c": {
          "flex": "none",
          "marginTop": "2px",
          "font": "700 12px/1.25 var(--tx-fn)",
          "color": "var(--tx-ev)",
          "textAlign": "right",
          "maxWidth": "80px",
        },
        ".tx-stop-p": { "flex": "none", "display": "flex", "flexDirection": "column", "alignItems": "flex-end", "gap": "2px" },
        ".tx-stop-p b": { "font": "700 14px/1 var(--tx-fn)", "color": "var(--tx-money)" },
        ".tx-stop-x": {
          "fontSize": "12px",
          "color": "var(--tx-bad)",
          "fontWeight": "600",
          "whiteSpace": "nowrap",
        },
        ".tx-stop.tx-caro .tx-stop-p b": { "color": "var(--tx-bad)" },
        ".tx-app .tx-star": { "flex": "none", "display": "grid", "placeItems": "center", "width": "32px", "height": "32px", "borderRadius": "6px", "color": "var(--tx-ink-3)" },
        ".tx-star:hover": { "color": "var(--tx-ink)", "background": "var(--tx-raise)" },
        ".tx-star.tx-on": { "color": "var(--tx-ink)" },
        ".tx-star.tx-on svg": { "fill": "currentColor" },
        ".tx-vacio": {
          "display": "flex",
          "flexDirection": "column",
          "alignItems": "flex-start",
          "gap": "8px",
          "padding": "16px",
          "borderRadius": "10px",
          "border": "1px dashed var(--tx-line-2)",
          "color": "var(--tx-ink-2)",
        },
        ".tx-vacio b": { "font": "700 18px/1.15 var(--tx-fs)", "letterSpacing": ".3px", "color": "var(--tx-ink)" },
        ".tx-vacio.tx-bad": { "borderStyle": "solid", "borderColor": "var(--tx-bad)", "background": "var(--tx-bad-bg)" },
        ".tx-app .tx-btn": {
          "display": "inline-flex",
          "alignItems": "center",
          "justifyContent": "center",
          "gap": "7px",
          "height": "36px",
          "padding": "0 14px",
          "borderRadius": "7px",
          "border": "1.5px solid var(--tx-ink)",
          "font": "700 16px/1 var(--tx-fs)",
          "letterSpacing": ".3px",
          "whiteSpace": "nowrap",
        },
        ".tx-btn:hover": { "background": "var(--tx-ink)", "color": "var(--tx-bg)" },
        ".tx-skel": {
          "height": "50px",
          "borderRadius": "8px",
          "background": "linear-gradient(90deg,var(--tx-panel-2),var(--tx-raise),var(--tx-panel-2))",
          "backgroundSize": "200% 100%",
          "animation": "tx-skel 1.3s linear infinite",
        },
        ".tx-map": {
          "gridArea": "map",
          "position": "relative",
          "minWidth": "0",
          "minHeight": "0",
          "overflow": "hidden",
          "background": "var(--tx-field)",
          "cursor": "grab",
          "touchAction": "none",
          "userSelect": "none",
        },
        ".tx-map.tx-drag": { "cursor": "grabbing" },
        ".tx-map-grid": {
          "position": "absolute",
          "inset": "0",
          "pointerEvents": "none",
          "backgroundImage": "linear-gradient(var(--tx-grid) 1px,transparent 1px),linear-gradient(90deg,var(--tx-grid) 1px,transparent 1px)",
        },
        ".tx-map-svg": { "position": "absolute", "left": "50%", "top": "50%", "overflow": "visible", "pointerEvents": "none" },
        ".tx-map.tx-fly .tx-map-g": { "transition": "transform .38s cubic-bezier(.2,.7,.2,1)" },
        ".tx-map.tx-fly .tx-pin, .tx-map.tx-fly .tx-yo, .tx-map.tx-fly .tx-m-reg, .tx-map.tx-fly .tx-m-ringl, .tx-map.tx-fly .tx-m-reachl, .tx-map.tx-fly .tx-m-ev": { "transition": "left .38s cubic-bezier(.2,.7,.2,1),top .38s cubic-bezier(.2,.7,.2,1)" },
        ".tx-m-land": {
          "fill": "var(--tx-land)",
          "stroke": "var(--tx-land-line)",
          "strokeWidth": "1.5",
          "strokeLinejoin": "round",
          "vectorEffect": "non-scaling-stroke",
        },
        ".tx-m-rings": {
          "fill": "none",
          "stroke": "var(--tx-ring)",
          "strokeWidth": "1",
          "strokeDasharray": "2 6",
          "vectorEffect": "non-scaling-stroke",
        },
        ".tx-m-reach": {
          "fill": "none",
          "stroke": "var(--tx-ok)",
          "strokeWidth": "2",
          "strokeDasharray": "9 7",
          "vectorEffect": "non-scaling-stroke",
        },
        ".tx-m-route-c": {
          "fill": "none",
          "stroke": "#15140F",
          "strokeWidth": "9",
          "strokeLinecap": "round",
          "vectorEffect": "non-scaling-stroke",
        },
        ".tx-m-route": {
          "fill": "none",
          "stroke": "#FFC629",
          "strokeWidth": "3.5",
          "strokeDasharray": "11 9",
          "vectorEffect": "non-scaling-stroke",
        },
        ".tx-map.tx-viajando .tx-m-route": { "animation": "tx-dash .9s linear infinite" },
        ".tx-m-reg": {
          "position": "absolute",
          "transform": "translate(-50%,0)",
          "font": "700 13px/1 var(--tx-fs)",
          "letterSpacing": "3px",
          "textTransform": "uppercase",
          "color": "var(--tx-map-label)",
          "whiteSpace": "nowrap",
          "pointerEvents": "none",
        },
        ".tx-m-ringl": {
          "position": "absolute",
          "transform": "translate(-50%,-50%)",
          "padding": "1px 5px",
          "borderRadius": "3px",
          "background": "var(--tx-field)",
          "font": "600 12px/1.2 var(--tx-fn)",
          "color": "var(--tx-map-label)",
          "whiteSpace": "nowrap",
          "pointerEvents": "none",
        },
        ".tx-m-reachl": {
          "position": "absolute",
          "transform": "translate(-50%,-50%)",
          "padding": "2px 7px",
          "borderRadius": "4px",
          "background": "var(--tx-ok)",
          "color": "#10130F",
          "font": "700 13px/1.2 var(--tx-fs)",
          "letterSpacing": ".2px",
          "whiteSpace": "nowrap",
          "pointerEvents": "none",
        },
        ".tx-app[data-theme=\"light\"] .tx-m-reachl": { "color": "#fff" },
        ".tx-m-evz": {
          "fill": "var(--tx-ev-bg)",
          "stroke": "var(--tx-ev)",
          "strokeWidth": "1.5",
          "strokeDasharray": "4 4",
          "vectorEffect": "non-scaling-stroke",
        },
        ".tx-app .tx-m-ev": {
          "position": "absolute",
          "transform": "translate(-50%,-50%)",
          "display": "inline-flex",
          "alignItems": "center",
          "gap": "5px",
          "height": "22px",
          "padding": "0 8px",
          "borderRadius": "5px",
          "background": "var(--tx-ev)",
          "color": "#0B1220",
          "font": "700 12.5px/1 var(--tx-fs)",
          "letterSpacing": ".5px",
          "whiteSpace": "nowrap",
          "zIndex": "6",
        },
        ".tx-app[data-theme=\"light\"] .tx-m-ev": { "color": "#fff" },
        ".tx-m-ev.tx-mini span": { "display": "none" },
        ".tx-app .tx-m-ev.tx-mini": { "padding": "0 5px" },
        ".tx-app .tx-pin": {
          "position": "absolute",
          "transform": "translate(-50%,-50%)",
          "display": "inline-flex",
          "alignItems": "center",
          "gap": "0",
          "minHeight": "24px",
          "zIndex": "8",
          "borderRadius": "6px",
        },
        ".tx-pin-code": {
          "display": "inline-grid",
          "placeItems": "center",
          "minWidth": "38px",
          "height": "24px",
          "padding": "0 6px",
          "borderRadius": "5px",
          "background": "var(--tx-ink)",
          "color": "var(--tx-bg)",
          "font": "700 13.5px/1 var(--tx-fs)",
          "letterSpacing": "1px",
          "boxShadow": "0 0 0 2px var(--tx-field)",
        },
        ".tx-pin-name": {
          "display": "none",
          "position": "absolute",
          "left": "100%",
          "top": "50%",
          "transform": "translateY(-50%)",
          "marginLeft": "6px",
          "padding": "3px 7px",
          "borderRadius": "4px",
          "background": "var(--tx-panel)",
          "border": "1px solid var(--tx-line-2)",
          "font": "600 12px/1.1 var(--tx-fu)",
          "color": "var(--tx-ink)",
          "whiteSpace": "nowrap",
        },
        ".tx-pin.tx-izq .tx-pin-name": { "left": "auto", "right": "100%", "marginLeft": "0", "marginRight": "6px" },
        ".tx-pin:hover": {
          "zIndex": "14",
        },
        ".tx-pin:hover .tx-pin-name, .tx-pin.tx-show .tx-pin-name": { "display": "inline-block" },
        ".tx-pin:hover .tx-pin-code": { "boxShadow": "0 0 0 2px var(--tx-ink-2)" },
        ".tx-pin.tx-cara .tx-pin-code": { "background": "var(--tx-field)", "color": "var(--tx-ink-2)", "boxShadow": "inset 0 0 0 1.5px var(--tx-ink-3)" },
        ".tx-pin.tx-on": {
          "zIndex": "15",
        },
        ".tx-pin.tx-on .tx-pin-code": {
          "minWidth": "44px",
          "height": "28px",
          "fontSize": "15px",
          "background": "var(--tx-yel)",
          "color": "var(--tx-on-yel)",
          "boxShadow": "0 0 0 2px #15140F,0 0 0 6px rgba(255,198,41,.32)",
        },
        ".tx-pin.tx-fuera .tx-pin-code": {
          "minWidth": "34px",
          "height": "20px",
          "fontSize": "12px",
          "opacity": "0.92",
        },
        ".tx-pin.tx-fuera .tx-pin-name": { "display": "none" },
        ".tx-pin-arrow": { "display": "inline-grid", "marginRight": "3px", "color": "var(--tx-ink)" },
        ".tx-yo": {
          "position": "absolute",
          "transform": "translate(-50%,-50%)",
          "zIndex": "16",
          "pointerEvents": "none",
          "display": "grid",
          "placeItems": "center",
          "width": "36px",
          "height": "36px",
        },
        ".tx-yo i": {
          "position": "absolute",
          "inset": "-7px",
          "borderRadius": "50%",
          "border": "2px solid var(--tx-ink)",
          "opacity": "0.35",
          "animation": "tx-ping 1.2s ease-out 2",
        },
        ".tx-yo b": {
          "display": "grid",
          "placeItems": "center",
          "width": "36px",
          "height": "36px",
          "borderRadius": "50%",
          "background": "var(--tx-ink)",
          "color": "var(--tx-bg)",
          "font": "800 13px/1 var(--tx-fs)",
          "letterSpacing": ".8px",
          "boxShadow": "0 0 0 3px var(--tx-field)",
        },
        ".tx-yo.tx-origen b": { "width": "auto", "whiteSpace": "nowrap", "padding": "0 8px", "borderRadius": "6px", "height": "24px", "fontSize": "12px" },
        ".tx-yo.tx-origen i": { "display": "none" },
        ".tx-map-ctl": {
          "position": "absolute",
          "right": "12px",
          "top": "12px",
          "zIndex": "20",
          "display": "flex",
          "flexDirection": "column",
          "borderRadius": "8px",
          "border": "1px solid var(--tx-line-2)",
          "background": "var(--tx-panel)",
          "overflow": "hidden",
          "cursor": "default",
        },
        ".tx-app .tx-mbtn": {
          "display": "grid",
          "placeItems": "center",
          "width": "36px",
          "height": "36px",
          "color": "var(--tx-ink)",
          "borderBottom": "1px solid var(--tx-line)",
        },
        ".tx-mbtn:last-child": { "borderBottom": "0" },
        ".tx-mbtn:hover, .tx-mbtn.tx-on": { "background": "var(--tx-raise)" },
        ".tx-capas": {
          "position": "absolute",
          "right": "58px",
          "top": "12px",
          "zIndex": "21",
          "display": "flex",
          "flexDirection": "column",
          "gap": "2px",
          "width": "206px",
          "padding": "8px",
          "borderRadius": "8px",
          "border": "1px solid var(--tx-line-2)",
          "background": "var(--tx-panel)",
          "cursor": "default",
        },
        ".tx-app .tx-capa": {
          "display": "flex",
          "alignItems": "center",
          "gap": "9px",
          "height": "32px",
          "padding": "0 6px",
          "borderRadius": "6px",
          "fontSize": "13.5px",
          "fontWeight": "600",
        },
        ".tx-capa:hover": { "background": "var(--tx-raise)" },
        ".tx-sw": { "flex": "none", "position": "relative", "width": "30px", "height": "17px", "borderRadius": "9px", "background": "var(--tx-line-2)" },
        ".tx-sw::after": {
          "content": "\"\"",
          "position": "absolute",
          "left": "2px",
          "top": "2px",
          "width": "13px",
          "height": "13px",
          "borderRadius": "50%",
          "background": "var(--tx-panel)",
        },
        ".tx-capa.tx-on .tx-sw": { "background": "var(--tx-ink)" },
        ".tx-capa.tx-on .tx-sw::after": { "left": "15px" },
        ".tx-map-scale": {
          "position": "absolute",
          "left": "12px",
          "bottom": "12px",
          "zIndex": "18",
          "display": "flex",
          "flexDirection": "column",
          "gap": "3px",
          "padding": "5px 8px",
          "borderRadius": "6px",
          "background": "var(--tx-panel)",
          "border": "1px solid var(--tx-line)",
          "font": "600 12px/1 var(--tx-fn)",
          "color": "var(--tx-ink-2)",
          "pointerEvents": "none",
        },
        ".tx-map-scale i": { "display": "block", "height": "4px", "border": "1px solid var(--tx-ink-2)", "borderTop": "0" },
        ".tx-map-n": {
          "position": "absolute",
          "left": "12px",
          "top": "12px",
          "zIndex": "18",
          "display": "grid",
          "placeItems": "center",
          "width": "30px",
          "height": "30px",
          "borderRadius": "50%",
          "background": "var(--tx-panel)",
          "border": "1px solid var(--tx-line)",
          "font": "800 13px/1 var(--tx-fs)",
          "color": "var(--tx-ink)",
          "pointerEvents": "none",
        },
        ".tx-map-msg": {
          "position": "absolute",
          "left": "50%",
          "top": "22%",
          "transform": "translate(-50%,-50%)",
          "zIndex": "19",
          "maxWidth": "min(320px,80%)",
          "padding": "10px 14px",
          "borderRadius": "8px",
          "background": "var(--tx-panel)",
          "border": "1px solid var(--tx-line-2)",
          "fontWeight": "600",
          "textAlign": "center",
          "pointerEvents": "none",
        },
        ".tx-tk": {
          "gridArea": "tk",
          "position": "relative",
          "minWidth": "0",
          "minHeight": "0",
          "padding": "14px",
          "background": "var(--tx-panel)",
          "borderLeft": "1px solid var(--tx-line)",
          "zIndex": "30",
        },
        ".tx-tk-paper": {
          "position": "relative",
          "display": "flex",
          "flexDirection": "column",
          "height": "100%",
          "minHeight": "0",
          "borderRadius": "10px",
          "background": "var(--tx-tk)",
          "color": "var(--tx-tk-ink)",
          "boxShadow": "var(--tx-tk-shadow)",
        },
        ".tx-tk-head": { "flex": "none", "display": "flex", "alignItems": "flex-start", "gap": "10px", "padding": "14px 12px 12px 16px" },
        ".tx-tk-head .tx-code": {
          "marginTop": "2px",
          "minWidth": "46px",
          "height": "28px",
          "fontSize": "16px",
          "background": "var(--tx-yel)",
          "color": "var(--tx-on-yel)",
          "boxShadow": "0 0 0 1.5px #15140F",
        },
        ".tx-tk-head-t": {
          "flex": "1",
          "minWidth": "0",
          "display": "flex",
          "flexDirection": "column",
          "gap": "3px",
        },
        ".tx-tk-kicker": { "font": "500 12.5px/1.1 var(--tx-fu)", "color": "var(--tx-tk-ink-3)" },
        ".tx-tk-title": { "font": "700 23px/1.08 var(--tx-fs)", "letterSpacing": ".3px" },
        ".tx-tk-sub": { "fontSize": "13px", "color": "var(--tx-tk-ink-2)" },
        ".tx-tk-paper .tx-star, .tx-tk-paper .tx-tk-x": {
          "color": "var(--tx-tk-ink-2)",
          "width": "30px",
          "height": "30px",
          "display": "grid",
          "placeItems": "center",
          "borderRadius": "6px",
          "flex": "none",
        },
        ".tx-tk-paper .tx-star:hover, .tx-tk-paper .tx-tk-x:hover": { "background": "rgba(21,20,15,.08)", "color": "var(--tx-tk-ink)" },
        ".tx-tk-paper .tx-star.tx-on": { "color": "var(--tx-tk-ink)" },
        ".tx-app .tx-tk-more": { "display": "none" },
        ".tx-tk-detail": {
          "flex": "1",
          "minHeight": "0",
          "overflowY": "auto",
          "display": "flex",
          "flexDirection": "column",
          "gap": "10px",
          "padding": "2px 16px 14px",
          "scrollbarWidth": "thin",
        },
        ".tx-tk-p": { "fontSize": "14px", "color": "var(--tx-tk-ink-2)" },
        ".tx-ruta": { "display": "grid", "gridTemplateColumns": "14px minmax(0,1fr)", "columnGap": "10px", "rowGap": "0" },
        ".tx-ruta-o, .tx-ruta-d": { "width": "12px", "height": "12px", "marginTop": "4px", "borderRadius": "50%", "border": "2px solid var(--tx-tk-ink)" },
        ".tx-ruta-d": { "borderRadius": "3px", "background": "var(--tx-yel)" },
        ".tx-ruta-l": { "gridColumn": "1", "justifySelf": "center", "width": "0", "height": "14px", "borderLeft": "2px dotted var(--tx-tk-ink-3)" },
        ".tx-ruta-s": { "gridColumn": "2" },
        ".tx-ruta-t": { "display": "flex", "flexDirection": "column", "minWidth": "0" },
        ".tx-ruta-t b": {
          "fontWeight": "600",
          "fontSize": "14.5px",
        },
        ".tx-ruta-t span": { "font": "500 12px/1.3 var(--tx-fn)", "color": "var(--tx-tk-ink-3)" },
        ".tx-lines": { "display": "flex", "flexDirection": "column", "gap": "6px", "paddingTop": "10px", "borderTop": "1px solid var(--tx-tk-line)" },
        ".tx-ln": {
          "display": "flex",
          "alignItems": "baseline",
          "justifyContent": "space-between",
          "gap": "12px",
          "fontSize": "13.5px",
          "color": "var(--tx-tk-ink-2)",
        },
        ".tx-ln b": { "font": "600 13.5px/1.2 var(--tx-fn)", "color": "var(--tx-tk-ink)", "whiteSpace": "nowrap" },
        ".tx-ln.tx-neg b": { "color": "var(--tx-tk-ok)" },
        ".tx-ln.tx-fuerte": {
          "color": "var(--tx-tk-ink)",
          "fontWeight": "600",
        },
        ".tx-tk-saldo": {
          "display": "flex",
          "alignItems": "center",
          "justifyContent": "space-between",
          "gap": "8px",
          "padding": "8px 10px",
          "borderRadius": "7px",
          "background": "rgba(21,20,15,.06)",
          "fontSize": "13px",
          "color": "var(--tx-tk-ink-2)",
        },
        ".tx-tk-saldo b": { "font": "700 13.5px/1 var(--tx-fn)", "color": "var(--tx-tk-ink)" },
        ".tx-tk-saldo span": { "display": "inline-flex", "alignItems": "center", "gap": "7px" },
        ".tx-tk-aviso": {
          "display": "flex",
          "flexDirection": "column",
          "gap": "6px",
          "padding": "10px 12px",
          "borderRadius": "7px",
          "border": "1.5px solid var(--tx-tk-ink)",
          "fontSize": "13.5px",
        },
        ".tx-tk-aviso b": {
          "display": "flex",
          "alignItems": "center",
          "gap": "7px",
          "fontWeight": "700",
        },
        ".tx-tk-aviso span": { "color": "var(--tx-tk-ink-2)" },
        ".tx-tk-aviso.tx-bad": { "borderColor": "var(--tx-tk-bad)", "background": "var(--tx-tk-bad-bg)" },
        ".tx-tk-aviso.tx-bad b": { "color": "var(--tx-tk-bad)" },
        ".tx-tk-aviso.tx-ok": { "borderColor": "var(--tx-tk-ok)" },
        ".tx-tk-aviso.tx-ok b": { "color": "var(--tx-tk-ok)" },
        ".tx-grupo": { "display": "flex", "flexDirection": "column", "gap": "4px", "paddingTop": "10px", "borderTop": "1px solid var(--tx-tk-line)" },
        ".tx-grupo-h": { "display": "flex", "alignItems": "baseline", "justifyContent": "space-between", "gap": "8px" },
        ".tx-grupo-h .tx-tk-kicker": { "font": "700 16px/1.1 var(--tx-fs)", "letterSpacing": ".2px", "color": "var(--tx-tk-ink)" },
        ".tx-grupo-h span:last-child": { "fontSize": "12px", "color": "var(--tx-tk-ink-3)" },
        ".tx-origenes": { "display": "flex", "flexWrap": "wrap", "gap": "5px" },
        ".tx-tk-paper .tx-origen-b": {
          "height": "26px",
          "minWidth": "42px",
          "padding": "0 6px",
          "borderRadius": "5px",
          "border": "1.5px solid var(--tx-tk-line)",
          "font": "700 13.5px/1 var(--tx-fs)",
          "letterSpacing": "1px",
          "textAlign": "center",
        },
        ".tx-tk-paper .tx-origen-b:hover": { "borderColor": "var(--tx-tk-ink)" },
        ".tx-tk-paper .tx-origen-b.tx-on": { "background": "var(--tx-tk-ink)", "borderColor": "var(--tx-tk-ink)", "color": "var(--tx-tk)" },
        ".tx-rider": { "display": "flex", "alignItems": "center", "gap": "9px", "minHeight": "32px" },
        ".tx-rider-a": {
          "flex": "none",
          "display": "grid",
          "placeItems": "center",
          "width": "28px",
          "height": "28px",
          "borderRadius": "50%",
          "background": "var(--tx-tk-ink)",
          "color": "var(--tx-tk)",
          "font": "700 12px/1 var(--tx-fs)",
          "letterSpacing": ".5px",
        },
        ".tx-rider-t": { "flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column" },
        ".tx-rider-t b": { "fontWeight": "600", "fontSize": "14px" },
        ".tx-rider-t span": { "fontSize": "12px", "color": "var(--tx-tk-ink-3)" },
        ".tx-rider.tx-lejos": { "opacity": ".62" },
        ".tx-rider.tx-ok .tx-rider-t span": { "color": "var(--tx-tk-ok)", "fontWeight": "600" },
        ".tx-tk-paper .tx-rider-b": {
          "height": "28px",
          "padding": "0 10px",
          "borderRadius": "6px",
          "border": "1.5px solid var(--tx-tk-ink)",
          "font": "700 14.5px/1 var(--tx-fs)",
          "letterSpacing": ".3px",
          "whiteSpace": "nowrap",
        },
        ".tx-tk-paper .tx-rider-b:hover": { "background": "var(--tx-tk-ink)", "color": "var(--tx-tk)" },
        ".tx-tk-paper .tx-rider-b:disabled": { "borderColor": "var(--tx-tk-line)", "color": "var(--tx-tk-ink-3)", "background": "none" },
        ".tx-rail-nota": {
          "margin": "0",
          "padding": "8px 10px",
          "borderRadius": "8px",
          "border": "1px dashed var(--tx-line-2)",
          "color": "var(--tx-ink-2)",
          "fontSize": "13px",
          "lineHeight": "1.35",
        },
        ".tx-tk-punch": {
          "display": "grid",
          "gridTemplateColumns": "repeat(10,minmax(0,1fr))",
          "gap": "5px",
          "paddingTop": "10px",
          "borderTop": "1px solid var(--tx-tk-line)",
        },
        ".tx-tk-pc": {
          "display": "grid",
          "placeItems": "center",
          "aspectRatio": "1",
          "borderRadius": "50%",
          "border": "1.5px dashed var(--tx-tk-ink-3)",
          "font": "700 12px/1 var(--tx-fn)",
          "color": "var(--tx-tk-ink-3)",
        },
        ".tx-tk-pc.tx-hecho": { "border": "0", "background": "var(--tx-tk-ink)", "color": "var(--tx-tk)" },
        ".tx-tk-pc.tx-gratis": { "border": "1.5px solid var(--tx-tk-ink)", "borderRadius": "6px", "background": "var(--tx-yel)", "fontSize": "0" },
        ".tx-tk-ev": {
          "display": "flex",
          "gap": "9px",
          "alignItems": "flex-start",
          "padding": "8px 10px",
          "borderRadius": "7px",
          "border": "1.5px solid var(--tx-tk-ev)",
          "color": "var(--tx-tk-ev)",
        },
        ".tx-tk-ev div": { "display": "flex", "flexDirection": "column", "minWidth": "0" },
        ".tx-tk-ev b": { "fontWeight": "700" },
        ".tx-tk-ev span": { "fontSize": "12.5px", "color": "var(--tx-tk-ink-2)" },
        ".tx-tk-bono": { "display": "flex", "alignItems": "center", "gap": "8px", "fontSize": "13px", "color": "var(--tx-tk-ink-2)" },
        ".tx-sello": {
          "alignSelf": "flex-start",
          "padding": "5px 12px",
          "border": "2.5px solid var(--tx-tk-ok)",
          "borderRadius": "6px",
          "color": "var(--tx-tk-ok)",
          "font": "800 18px/1 var(--tx-fs)",
          "letterSpacing": "2.5px",
          "textTransform": "uppercase",
          "transform": "rotate(-4deg)",
          "margin": "2px 0 4px 4px",
        },
        ".tx-prog": { "height": "8px", "borderRadius": "4px", "background": "rgba(21,20,15,.12)", "overflow": "hidden" },
        ".tx-prog i": {
          "display": "block",
          "height": "100%",
          "width": "40%",
          "background": "repeating-linear-gradient(90deg,#15140F 0 8px,#FFC629 8px 16px)",
          "animation": "tx-prog 1.1s linear infinite",
        },
        ".tx-tk-foot": {
          "flex": "none",
          "position": "relative",
          "display": "flex",
          "flexDirection": "column",
          "gap": "9px",
          "padding": "14px 16px 16px",
          "borderTop": "2px dashed var(--tx-tk-line)",
        },
        ".tx-tk-foot::before, .tx-tk-foot::after": {
          "content": "\"\"",
          "position": "absolute",
          "top": "-10px",
          "width": "18px",
          "height": "18px",
          "borderRadius": "50%",
          "background": "var(--tx-panel)",
        },
        ".tx-tk-foot::before": { "left": "-9px" },
        ".tx-tk-foot::after": { "right": "-9px" },
        ".tx-meter": {
          "display": "flex",
          "alignItems": "baseline",
          "justifyContent": "space-between",
          "gap": "10px",
          "padding": "9px 14px 10px",
          "borderRadius": "8px",
          "background": "#131210",
          "boxShadow": "inset 0 0 0 1px rgba(246,242,230,.16)",
        },
        ".tx-meter-l": { "font": "700 12px/1 var(--tx-fs)", "letterSpacing": "1.8px", "textTransform": "uppercase", "color": "#9A9483" },
        ".tx-meter-n": { "font": "800 32px/1 var(--tx-fn)", "letterSpacing": "-.5px", "color": "#FFC629", "whiteSpace": "nowrap" },
        ".tx-meter.tx-idle .tx-meter-n": { "color": "#6B6657" },
        ".tx-meter.tx-run .tx-meter-n": { "animation": "tx-blink .5s steps(2) infinite" },
        ".tx-app .tx-pay": {
          "whiteSpace": "nowrap",
          "position": "relative",
          "display": "grid",
          "placeItems": "center",
          "width": "100%",
          "height": "52px",
          "borderRadius": "8px",
          "background": "var(--tx-yel)",
          "color": "var(--tx-on-yel)",
          "font": "800 19px/1 var(--tx-fs)",
          "letterSpacing": "1.4px",
          "textTransform": "uppercase",
          "textAlign": "center",
          "overflow": "hidden",
          "boxShadow": "inset 0 0 0 2px #15140F",
        },
        ".tx-pay:hover": { "filter": "brightness(1.06)" },
        ".tx-pay:active": { "transform": "translateY(1px)" },
        ".tx-pay.tx-armed": { "background": "#15140F", "color": "#FFC629", "boxShadow": "inset 0 0 0 2px #FFC629" },
        ".tx-pay-bar": { "position": "absolute", "left": "0", "bottom": "0", "height": "4px", "width": "0", "background": "#FFC629" },
        ".tx-pay.tx-armed .tx-pay-bar": { "width": "100%", "animation": "tx-arm 4s linear forwards" },
        ".tx-pay.tx-armed.tx-tecla .tx-pay-bar": { "width": "0", "animation": "none" },
        ".tx-app .tx-pay:disabled": {
          "background": "rgba(21,20,15,.10)",
          "color": "var(--tx-tk-ink-3)",
          "boxShadow": "inset 0 0 0 1.5px var(--tx-tk-line)",
          "filter": "none",
          "transform": "none",
          "whiteSpace": "normal",
          "lineHeight": "1.2",
          "padding": "4px 10px",
          "fontSize": "12.5px",
          "letterSpacing": ".8px",
        },
        ".tx-pay-hint": { "fontSize": "12px", "color": "var(--tx-tk-ink-3)", "textAlign": "center", "minHeight": "16px" },
        ".tx-acts": { "display": "flex", "gap": "8px" },
        ".tx-nav": { "display": "flex", "alignItems": "center", "gap": "4px" },
        ".tx-app .tx-nav-b": {
          "display": "inline-flex",
          "alignItems": "center",
          "height": "28px",
          "padding": "0 11px",
          "borderRadius": "6px",
          "font": "700 16px/1 var(--tx-fs)",
          "letterSpacing": "1.2px",
          "textTransform": "uppercase",
          "color": "var(--tx-hd-ink-2)",
        },
        ".tx-nav-b:hover": { "color": "var(--tx-hd-ink)", "background": "rgba(246,242,230,.09)" },
        ".tx-app .tx-nav-b.tx-on": { "background": "var(--tx-hd-ink)", "color": "#15140F" },
        ".tx-app .tx-nav-b:disabled": { "opacity": ".45", "background": "none", "color": "var(--tx-hd-ink-2)" },
        ".tx-list-sub": { "fontSize": "12.5px", "color": "var(--tx-ink-2)" },
        ".tx-body-viajes": { "gridTemplateColumns": "320px minmax(0,1fr) 364px", "gridTemplateAreas": "\"vrail hist side\"" },
        ".tx-vrail": {
          "gridArea": "vrail",
          "display": "flex",
          "flexDirection": "column",
          "gap": "16px",
          "padding": "14px 12px",
          "background": "var(--tx-panel)",
          "borderRight": "1px solid var(--tx-line)",
          "overflowY": "auto",
          "minHeight": "0",
        },
        ".tx-lectura": { "display": "flex", "flexDirection": "column", "gap": "7px", "minWidth": "0" },
        ".tx-stats": {
          "display": "grid",
          "gridTemplateColumns": "1fr 1fr",
          "gap": "1px",
          "borderRadius": "8px",
          "overflow": "hidden",
          "background": "rgba(246,242,230,.16)",
          "boxShadow": "0 0 0 1px rgba(246,242,230,.16)",
        },
        ".tx-stat": { "display": "flex", "flexDirection": "column", "gap": "6px", "padding": "10px 12px", "background": "#131210", "minWidth": "0" },
        ".tx-stat-l": { "font": "500 12.5px/1 var(--tx-fu)", "color": "#BDB7A6" },
        ".tx-stat-n": { "font": "800 20px/1 var(--tx-fn)", "color": "#FFC629", "whiteSpace": "nowrap" },
        ".tx-stats-p": { "fontSize": "12.5px", "color": "var(--tx-ink-2)" },
        ".tx-vlinks": { "display": "flex", "flexDirection": "column", "gap": "9px", "fontSize": "13.5px" },
        ".tx-bono": {
          "display": "flex",
          "flexDirection": "column",
          "gap": "10px",
          "padding": "12px",
          "borderRadius": "10px",
          "background": "var(--tx-tk)",
          "color": "var(--tx-tk-ink)",
          "boxShadow": "var(--tx-tk-shadow)",
        },
        ".tx-bono-h": { "display": "flex", "alignItems": "baseline", "justifyContent": "space-between", "gap": "8px" },
        ".tx-bono-h h2": { "font": "700 20px/1 var(--tx-fs)", "letterSpacing": ".2px" },
        ".tx-bono-h span": { "font": "600 12px/1 var(--tx-fn)", "color": "var(--tx-tk-ink-3)" },
        ".tx-bono-grid": { "display": "grid", "gridTemplateColumns": "repeat(5,1fr)", "gap": "6px" },
        ".tx-bono-c": {
          "display": "grid",
          "placeItems": "center",
          "aspectRatio": "1",
          "borderRadius": "50%",
          "border": "1.5px dashed var(--tx-tk-ink-3)",
          "font": "700 12px/1 var(--tx-fn)",
          "color": "var(--tx-tk-ink-3)",
        },
        ".tx-bono-c.tx-hecho": { "border": "0", "background": "var(--tx-tk-ink)", "color": "var(--tx-tk)" },
        ".tx-bono-c.tx-gratis": {
          "border": "2px solid var(--tx-tk-ink)",
          "borderRadius": "8px",
          "background": "var(--tx-yel)",
          "color": "var(--tx-on-yel)",
          "font": "700 13px/1 var(--tx-fs)",
        },
        ".tx-bono-p": { "fontSize": "13px", "color": "var(--tx-tk-ink-2)" },
        ".tx-hist": {
          "gridArea": "hist",
          "display": "flex",
          "flexDirection": "column",
          "minWidth": "0",
          "minHeight": "0",
          "background": "var(--tx-bg)",
        },
        ".tx-hist-head": { "flex": "none", "display": "flex", "alignItems": "baseline", "justifyContent": "space-between", "gap": "10px", "padding": "16px 18px 10px" },
        ".tx-hist-cols": {
          "flex": "none",
          "display": "grid",
          "gridTemplateColumns": "48px minmax(0,1fr) 84px 96px",
          "gap": "12px",
          "padding": "0 26px 6px",
          "font": "500 12.5px/1 var(--tx-fu)",
          "color": "var(--tx-ink-2)",
        },
        ".tx-hist-cols span:nth-child(n+3)": { "textAlign": "right" },
        ".tx-hist-list": {
          "flex": "1",
          "minHeight": "0",
          "overflowY": "auto",
          "display": "flex",
          "flexDirection": "column",
          "gap": "3px",
          "padding": "0 14px 16px",
          "scrollbarWidth": "thin",
        },
        ".tx-hrow": { "borderRadius": "8px", "border": "1px solid transparent" },
        ".tx-hrow:hover": { "background": "var(--tx-panel)", "borderColor": "var(--tx-line)" },
        ".tx-hrow.tx-on": { "background": "var(--tx-sel-bg)", "borderColor": "var(--tx-yel)" },
        ".tx-app .tx-hrow-main": {
          "display": "grid",
          "gridTemplateColumns": "48px minmax(0,1fr) 84px 96px",
          "gap": "12px",
          "alignItems": "center",
          "width": "100%",
          "padding": "9px 12px",
          "borderRadius": "8px",
        },
        ".tx-hrow-t": { "display": "flex", "flexDirection": "column", "gap": "2px", "minWidth": "0" },
        ".tx-hrow-t b": { "fontSize": "15px", "fontWeight": "600", "lineHeight": "1.2", "overflowWrap": "anywhere" },
        ".tx-hrow-t span": { "fontSize": "12.5px", "color": "var(--tx-ink-2)" },
        ".tx-hrow-d": { "font": "500 13px/1 var(--tx-fn)", "color": "var(--tx-ink-2)", "textAlign": "right" },
        ".tx-hrow-p": { "font": "700 14px/1 var(--tx-fn)", "color": "var(--tx-money)", "textAlign": "right" },
        ".tx-hrow.tx-gratis .tx-hrow-p": { "color": "var(--tx-ok)" },
        ".tx-hrow-more": { "display": "none" },
        ".tx-side": {
          "gridArea": "side",
          "display": "flex",
          "flexDirection": "column",
          "gap": "14px",
          "padding": "14px",
          "background": "var(--tx-panel)",
          "borderLeft": "1px solid var(--tx-line)",
          "overflowY": "auto",
          "minHeight": "0",
        },
        ".tx-side .tx-tk-paper": { "height": "auto", "flex": "none" },
        ".tx-side .tx-tk-detail": { "overflow": "visible" },
        ".tx-visit": { "display": "flex", "flexDirection": "column", "gap": "8px" },
        ".tx-mini": {
          "position": "relative",
          "aspectRatio": "1",
          "borderRadius": "10px",
          "background": "var(--tx-field)",
          "border": "1px solid var(--tx-line)",
          "overflow": "hidden",
        },
        ".tx-mini svg": { "position": "absolute", "inset": "0", "width": "100%", "height": "100%" },
        ".tx-app .tx-mini-pin": {
          "position": "absolute",
          "transform": "translate(-50%,-50%)",
          "display": "grid",
          "placeItems": "center",
          "minWidth": "32px",
          "height": "24px",
          "padding": "0 4px",
          "borderRadius": "5px",
          "background": "var(--tx-field)",
          "color": "var(--tx-ink-2)",
          "boxShadow": "inset 0 0 0 1.5px var(--tx-ink-3)",
          "font": "700 12.5px/1 var(--tx-fs)",
          "letterSpacing": ".8px",
        },
        ".tx-app .tx-mini-pin.tx-hecho": { "background": "var(--tx-ink)", "color": "var(--tx-bg)", "boxShadow": "0 0 0 1.5px var(--tx-field)" },
        ".tx-mini-pin:hover": { "zIndex": "3", "boxShadow": "0 0 0 2px var(--tx-yel)" },
        ".tx-visit-p": { "fontSize": "13px", "color": "var(--tx-ink-2)" },
        ".tx-pin-ev": {
          "position": "absolute",
          "left": "-7px",
          "top": "-8px",
          "display": "grid",
          "placeItems": "center",
          "width": "15px",
          "height": "15px",
          "borderRadius": "3px",
          "background": "var(--tx-ev)",
          "color": "#0B1220",
          "boxShadow": "0 0 0 2px var(--tx-field)",
        },
        ".tx-pin-tick": {
          "position": "absolute",
          "right": "-7px",
          "top": "-7px",
          "display": "grid",
          "placeItems": "center",
          "width": "15px",
          "height": "15px",
          "borderRadius": "50%",
          "background": "var(--tx-ok)",
          "color": "#10130F",
        },
        ".tx-tk-paper .tx-act": {
          "flex": "1",
          "display": "inline-flex",
          "alignItems": "center",
          "justifyContent": "center",
          "gap": "7px",
          "height": "46px",
          "padding": "0 12px",
          "borderRadius": "8px",
          "border": "2px solid var(--tx-tk-ink)",
          "font": "700 18px/1 var(--tx-fs)",
          "letterSpacing": ".3px",
          "textDecoration": "none",
          "whiteSpace": "nowrap",
        },
        ".tx-tk-paper .tx-act.tx-pri": { "background": "var(--tx-tk-ink)", "color": "var(--tx-tk)" },
        ".tx-tk-paper .tx-act:hover": { "background": "var(--tx-tk-ink)", "color": "var(--tx-tk)" },
        ".tx-tk-paper .tx-act.tx-pri:hover": { "background": "#000" },
        "@container tx (max-width:1199px)": {
          ".tx-top": { "gap": "12px", "padding": "0 12px" },
          ".tx-lamp-sub": { "display": "none" },
          ".tx-body-viajar": { "gridTemplateColumns": "288px minmax(0,1fr)", "gridTemplateRows": "minmax(0,1fr) auto", "gridTemplateAreas": "\"rail map\" \"rail tk\"" },
          ".tx-tk": { "borderLeft": "0" },
          ".tx-body-viajes": { "gridTemplateColumns": "minmax(0,1fr) 320px", "gridTemplateRows": "auto minmax(0,1fr)", "gridTemplateAreas": "\"vrail vrail\" \"hist side\"" },
          ".tx-vrail": { "flexDirection": "row", "alignItems": "stretch", "gap": "10px", "padding": "10px 12px", "borderRight": "0", "borderBottom": "1px solid var(--tx-line)", "overflow": "visible" },
          ".tx-lectura": { "flex": "1" },
          ".tx-stats": { "gridTemplateColumns": "repeat(4,minmax(0,1fr))" },
          ".tx-stat": { "padding": "8px 10px", "gap": "5px" },
          ".tx-stat-n": { "fontSize": "17px" },
          ".tx-vlinks": { "display": "none" },
          ".tx-bono": { "flex": "none", "width": "250px", "flexDirection": "row", "alignItems": "center", "padding": "8px 10px", "gap": "10px" },
          ".tx-bono-h": { "flexDirection": "column", "alignItems": "flex-start", "gap": "4px" },
          ".tx-bono-h h2": { "fontSize": "17px" },
          ".tx-bono-grid": { "flex": "1", "gridTemplateColumns": "repeat(10,1fr)", "gap": "3px" },
          ".tx-bono-c": { "fontSize": "0", "borderWidth": "1.5px" },
          ".tx-bono-c.tx-gratis": { "fontSize": "0", "borderRadius": "50%" },
          ".tx-bono-p": { "display": "none" },
        },
        "@container tx (min-width:720px) and (max-width:1199px)": {
          ".tx-tk": { "padding": "0", "borderTop": "1px solid var(--tx-line)", "background": "var(--tx-tk)" },
          ".tx-tk-vacio": { "display": "none" },
          ".tx-tk>.tx-tk-paper": {
            "display": "grid",
            "gridTemplateColumns": "minmax(0,1fr) auto",
            "alignItems": "center",
            "columnGap": "10px",
            "height": "auto",
            "borderRadius": "0",
            "boxShadow": "none",
            "padding": "8px 12px",
          },
          ".tx-tk .tx-tk-head": { "padding": "0", "alignItems": "center", "minWidth": "0" },
          ".tx-tk .tx-tk-head .tx-code": { "marginTop": "0" },
          ".tx-tk .tx-tk-title": {
            "fontSize": "17px",
            "lineHeight": "1.1",
            "overflowWrap": "anywhere",
          },
          ".tx-tk .tx-tk-sub": { "whiteSpace": "nowrap" },
          ".tx-tk .tx-tk-kicker": { "display": "none" },
          ".tx-tk .tx-tk-detail .tx-tk-kicker": { "display": "inline" },
          ".tx-app .tx-tk-more": {
            "display": "inline-flex",
            "alignItems": "center",
            "gap": "5px",
            "height": "30px",
            "padding": "0 9px",
            "borderRadius": "6px",
            "border": "1.5px solid var(--tx-tk-line)",
            "font": "700 14.5px/1 var(--tx-fs)",
            "letterSpacing": ".3px",
            "color": "var(--tx-tk-ink)",
            "whiteSpace": "nowrap",
            "flex": "none",
          },
          ".tx-app .tx-tk-more:hover": { "borderColor": "var(--tx-tk-ink)" },
          ".tx-tk .tx-tk-detail": {
            "display": "none",
            "position": "absolute",
            "right": "0",
            "bottom": "100%",
            "width": "min(372px,100%)",
            "maxHeight": "min(62cqh,440px)",
            "padding": "14px 16px",
            "background": "var(--tx-tk)",
            "border": "1px solid var(--tx-tk-line)",
            "borderBottom": "2px dashed var(--tx-tk-line)",
            "borderRadius": "10px 10px 0 0",
            "boxShadow": "0 -12px 30px rgba(0,0,0,.35)",
          },
          ".tx-open-desglose .tx-tk .tx-tk-detail": { "display": "flex" },
          ".tx-tk .tx-tk-foot": { "flexDirection": "row", "alignItems": "center", "gap": "10px", "padding": "0", "borderTop": "0" },
          ".tx-tk .tx-tk-foot::before, .tx-tk .tx-tk-foot::after": { "display": "none" },
          ".tx-tk .tx-meter": { "flex": "none", "padding": "7px 11px", "gap": "8px" },
          ".tx-tk .tx-meter-l": { "display": "none" },
          ".tx-tk .tx-meter-n": { "fontSize": "21px" },
          ".tx-tk .tx-pay": { "width": "216px", "height": "44px", "fontSize": "17px" },
          ".tx-tk .tx-pay-hint": { "display": "none" },
          ".tx-tk .tx-acts .tx-act": { "flex": "none", "height": "44px", "fontSize": "15px" },
        },
        "@container tx (max-width:719px)": {
          ".tx-top": { "flexWrap": "wrap", "height": "auto", "padding": "8px 12px 0", "rowGap": "6px", "columnGap": "10px" },
          ".tx-saldo-l, .tx-lamp-sub": { "display": "none" },
          ".tx-app .tx-bono-chip": { "display": "none" },
          ".tx-tk .tx-ruta": { "display": "none" },
          ".tx-pin-code": { "minWidth": "32px", "height": "20px", "fontSize": "12px", "padding": "0 4px" },
          ".tx-pin.tx-on .tx-pin-code": { "minWidth": "38px", "height": "24px", "fontSize": "13.5px" },
          ".tx-yo, .tx-yo b": { "width": "28px", "height": "28px" },
          ".tx-yo b": { "fontSize": "12px", "letterSpacing": "0" },
          ".tx-yo i": { "inset": "-6px" },
          ".tx-lamp": { "padding": "0 8px", "height": "28px" },
          ".tx-body-viajar": { "gridTemplateColumns": "minmax(0,1fr)", "gridTemplateRows": "38% minmax(0,1fr)", "gridTemplateAreas": "\"map\" \"rail\"" },
          ".tx-rail": { "borderRight": "0", "borderTop": "1px solid var(--tx-line)" },
          ".tx-tk-vacio": { "display": "none" },
          ".tx-con-ticket .tx-rail": { "display": "none" },
          ".tx-con-ticket .tx-tk": { "gridArea": "rail", "padding": "10px", "borderLeft": "0", "borderTop": "1px solid var(--tx-line)", "overflow": "hidden" },
          ".tx-atajos": { "gridTemplateColumns": "repeat(3,minmax(0,1fr))" },
          ".tx-capas": { "right": "54px" },
          ".tx-nav": { "order": "3", "width": "100%", "paddingBottom": "8px" },
          ".tx-app .tx-nav-b": { "flex": "1", "justifyContent": "center", "height": "32px" },
          ".tx-body-viajes": { "display": "flex", "flexDirection": "column", "overflowY": "auto" },
          ".tx-vrail": { "flex": "none", "flexDirection": "column", "borderRight": "0", "overflow": "visible" },
          ".tx-stats": { "gridTemplateColumns": "1fr 1fr" },
          ".tx-vlinks": { "display": "flex" },
          ".tx-bono": { "width": "auto", "flexDirection": "column", "alignItems": "stretch" },
          ".tx-bono-grid": { "gridTemplateColumns": "repeat(5,1fr)", "gap": "6px" },
          ".tx-bono-c": { "fontSize": "12px" },
          ".tx-bono-c.tx-gratis": { "fontSize": "13px", "borderRadius": "8px" },
          ".tx-bono-p": { "display": "block" },
          ".tx-hist": { "flex": "none", "minHeight": "auto" },
          ".tx-hist-list": { "overflow": "visible", "flex": "none" },
          ".tx-hist-cols": { "display": "none" },
          ".tx-app .tx-hrow-main": { "gridTemplateColumns": "44px minmax(0,1fr) auto", "gap": "10px" },
          ".tx-hrow-d": { "display": "none" },
          ".tx-hrow.tx-on .tx-hrow-more": { "display": "flex", "alignItems": "center", "justifyContent": "space-between", "gap": "10px", "padding": "2px 12px 10px", "fontSize": "12.5px", "color": "var(--tx-ink-2)" },
          ".tx-side": { "flex": "none", "borderLeft": "0", "borderTop": "1px solid var(--tx-line)", "overflow": "visible" },
          ".tx-side .tx-recibo": { "display": "none" },
        },
        "@container tx (max-height:560px)": {
          ".tx-app .tx-evento": { "padding": "5px 8px", "gap": "8px" },
          ".tx-evento-t span": { "display": "none" },
          ".tx-top": { "height": "44px" },
          ".tx-brand-sign": { "height": "24px", "fontSize": "17px" },
          ".tx-rail-top": { "padding": "8px 10px", "gap": "6px" },
          ".tx-search": { "height": "32px" },
          ".tx-rail-scroll": { "padding": "8px 10px", "gap": "10px" },
          ".tx-app .tx-stop-main": { "padding": "5px 4px 5px 6px", "gap": "8px" },
          ".tx-stop-t b": { "fontSize": "14px" },
          ".tx-atajo-n": { "display": "none" },
          ".tx-app .tx-atajo": { "padding": "5px 7px", "gap": "4px" },
          ".tx-app .tx-atajo:nth-child(n+4)": { "display": "none" },
          ".tx-pin-code": { "minWidth": "32px", "height": "20px", "fontSize": "12px", "padding": "0 4px" },
          ".tx-pin.tx-on .tx-pin-code": { "minWidth": "38px", "height": "24px", "fontSize": "13.5px" },
          ".tx-yo, .tx-yo b": { "width": "28px", "height": "28px" },
          ".tx-yo b": { "fontSize": "12px", "letterSpacing": "0" },
          ".tx-yo i": { "inset": "-6px" },
          ".tx-blk": { "gap": "6px" },
          ".tx-app .tx-nav-b": { "height": "26px" },
          ".tx-vrail": { "padding": "6px 10px" },
          ".tx-stat": { "padding": "6px 9px" },
          ".tx-hist-head": { "padding": "10px 14px 6px" },
          ".tx-app .tx-hrow-main": { "padding": "6px 10px" },
          ".tx-side": { "padding": "10px", "gap": "10px" },
        },
        "@container tx (max-width:900px) and (min-width:720px)": {
          ".tx-body-viajar": { "gridTemplateColumns": "264px minmax(0,1fr)" },
          ".tx-body-viajes": { "gridTemplateColumns": "minmax(0,1fr) 292px" },
          ".tx-bono": { "width": "210px" },
          ".tx-tk-pay .tx-meter": { "display": "none" },
          ".tx-tk .tx-tk-head .tx-star": { "display": "none" },
          ".tx-tk .tx-tk-title": { "fontSize": "16px" },
          ".tx-tk .tx-tk-sub": { "display": "none" },
          ".tx-tk .tx-pay": { "width": "204px", "fontSize": "15.5px", "letterSpacing": ".6px" },
        },
        "@container tx (max-width:800px) and (min-width:720px)": {
          ".tx-tk-more-t": { "display": "none" },
          ".tx-app .tx-tk-more": { "padding": "0 7px" },
        },
        "@container tx (min-width:1800px)": {
          ".tx-in": { "width": "80%", "height": "80%", "transform": "scale(1.25)" },
        },
        "@container tx (min-width:2400px)": {
          ".tx-in": { "width": "66.667%", "height": "66.667%", "transform": "scale(1.5)" },
        },
        "@container tx (min-width:3200px)": {
          ".tx-in": { "width": "50%", "height": "50%", "transform": "scale(2)" },
        },
        "@media (prefers-reduced-motion:reduce)": {
          ".tx-app *, .tx-app *::after, .tx-app *::before": { "animation": "none", "transition": "none" },
        },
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
    // ══════════════════════════════════════════════════════════════════════════
    // ARCADE (SmartRotom) «Cabina» — `.ar-app` root. A dark room, warm bulbs, chrome and
    // painted lacquer. Three things live here that cannot be utilities: the role tokens
    // (the material classes below read them back out of the vars), the materials
    // themselves (chrome rim, lit marquee sign, LED dot matrix, lacquer, the bandeja)
    // and the container variants.
    //
    // `data-lights` (off | subtle | strong) and `data-motion` (on | off) on the
    // `.ar-app` root are the two knobs the Ajustes screen writes. `.ar-frame` is the
    // zoomed grid: from a 1800px container (the in-game browser is 1920x1080) it
    // is laid out at 1440 and zoomed 1.3333, so the same design reads from a phone to
    // Minecraft. Variants are container queries on the named container `ar`, never
    // `theme.screens` (a raw screens entry kills every min-[]/max-[] variant app-wide).
    // ══════════════════════════════════════════════════════════════════════════
    plugin(({ addBase, addComponents, addVariant }) => {
      addVariant("arq-1099", "@container ar (max-width: 1099px)")
      addVariant("arq-699", "@container ar (max-width: 699px)")
      addVariant("arq-mid", "@container ar (min-width: 700px) and (max-width: 1099px)")
      addVariant("arw-1100", "@container ar (min-width: 1100px)")
      addVariant("arw-1800", "@container ar (min-width: 1800px)")
      addBase({
        ".ar-app": {
          containerType: "inline-size",
          containerName: "ar",
          // Role tokens (space-separated rgb triplets, so `bg-ar-acc/40` works).
          "--ar-bg": "20 10 8",
          "--ar-bg-2": "36 18 14",
          "--ar-bg-3": "50 26 20",
          "--ar-hover": "65 35 27",
          "--ar-ink": "248 234 208",
          "--ar-dim": "211 187 157",
          "--ar-pri": "207 38 27",
          "--ar-pri-h": "179 30 21",
          "--ar-pri-line": "241 217 168",
          "--ar-acc": "255 194 74",
          "--ar-acc-ink": "42 20 3",
          "--ar-ok": "134 220 155",
          "--ar-bad": "255 154 134",
          "--ar-tile": "246 231 200",
          "--ar-tile-line": "201 180 138",
          "--ar-tile-sub": "107 74 53",
          "--ar-screen": "12 5 4",
          "--ar-c0": "248 234 208",
          "--ar-c1": "217 201 176",
          "--ar-c2": "134 220 155",
          "--ar-c3": "120 200 255",
          "--ar-c4": "217 166 255",
          "--ar-c5": "255 194 74",
          "--ar-bx1": "207 38 27",
          "--ar-bx2": "47 143 91",
          "--ar-bx3": "44 95 184",
          "--ar-line": "#5e3526",
          // Light strength (Ajustes > Luces) and the bulb sprite.
          "--ar-glow": ".55",
          "--ar-bulb": "radial-gradient(circle,#fff3c4 0 2.5px,#ffc24a 3px 4.5px,transparent 5.5px)",
          "--ar-scan": ".045",
          "--ar-zoom": "1",
          "--ar-tabbar-h": "0px",
          colorScheme: "dark",
        },
        '.ar-app[data-lights="off"]': {
          "--ar-glow": "0",
          "--ar-bulb": "radial-gradient(circle,#6b4a2a 0 4.5px,transparent 5.5px)",
          "--ar-scan": "0",
        },
        '.ar-app[data-lights="strong"]': { "--ar-glow": "1", "--ar-scan": ".1" },
        '.ar-app[data-lights="off"] .ar-bulbs': { filter: "none" },
        '.ar-app[data-lights="off"] .ar-bulbs::before, .ar-app[data-lights="off"] .ar-bulbs::after': {
          animation: "none",
        },
        // The Movimiento switch: no animation and no transition at all, pseudo-elements included.
        '.ar-app[data-motion="off"] *, .ar-app[data-motion="off"] *::before, .ar-app[data-motion="off"] *::after': {
          animation: "none !important",
          transition: "none !important",
        },
        ".ar-app ::selection": { background: "rgb(var(--ar-acc) / .35)" },
        ".ar-app :focus-visible": {
          outline: "3px solid #fff6d6",
          outlineOffset: "2px",
        },
      })
      addComponents({
        // ── Room and frame ────────────────────────────────────────────────────
        // The dark room: a warm pool of light on top over vertical wood panelling.
        ".ar-room": {
          fontSize: "15px",
          lineHeight: "1.45",
          background:
            "radial-gradient(ellipse 70% 46% at 50% -6%, rgb(255 194 74 / calc(.16 * var(--ar-glow))), transparent 72%)," +
            "repeating-linear-gradient(90deg,#140a08 0 62px,#190d0a 62px 64px)",
        },
        // The zoomed grid: brand · nav · hud on a chrome-rimmed bar, then the offline
        // banner, then main. Under 700px the nav drops to a bottom bar.
        ".ar-frame": {
          position: "relative",
          display: "grid",
          gridTemplate:
            '"brand nav hud" auto "ban ban ban" auto "main main main" minmax(0,1fr) / auto minmax(0,1fr) auto',
          height: "calc((100dvh - var(--sr-nav-h, 3rem)) / var(--ar-zoom, 1))",
          minHeight: "0",
        },
        ".ar-frame::before": {
          content: '""',
          gridRow: "1",
          gridColumn: "1 / -1",
          background: "#0c0504",
          borderBottom: "5px solid",
          borderImage: "linear-gradient(180deg,#fbfbf8,#8d9399 45%,#eceff1 55%,#5b6168) 1",
        },
        // Premio del día: sign across the top, the vitrina on the left, the control deck
        // on the right; one column under 1100px, a tighter one under 700px.
        ".ar-vit": {
          display: "grid",
          gridTemplate: '"mq mq" auto "case ctl" auto "rules ctl" auto / minmax(0,1fr) 300px',
          gap: "14px 20px",
          padding: "18px 22px 20px",
        },
        ".ar-vit-ctl": { display: "flex", flexDirection: "column" },
        "@container ar (max-width: 1099px)": {
          ".ar-vit": {
            gridTemplate: '"mq" auto "case" auto "ctl" auto "rules" auto / minmax(0,1fr)',
            padding: "16px 16px 18px",
          },
          ".ar-vit-ctl": {
            display: "grid",
            gridTemplate: '"led hoy" auto "led act" auto "hatch hatch" auto / 286px minmax(0,1fr)',
            alignItems: "center",
            gap: "10px 16px",
          },
        },
        "@container ar (max-width: 699px)": {
          ".ar-frame": {
            gridTemplate:
              '"brand hud" auto "ban ban" auto "main main" minmax(0,1fr) "nav nav" auto / auto minmax(0,1fr)',
            "--ar-tabbar-h": "3.5rem",
          },
          ".ar-vit": { padding: "14px 12px 16px", gap: "12px" },
          ".ar-vit-ctl": { display: "flex", flexDirection: "column", alignItems: "stretch" },
        },
        "@container ar (min-width: 1800px)": {
          ".ar-frame": { "--ar-zoom": "1.3333", zoom: "var(--ar-zoom)" },
        },

        // ── Materials ─────────────────────────────────────────────────────────
        // Chrome: a bright-dark-bright-dark gradient, the rim of every machine.
        ".ar-chrome": {
          background: "linear-gradient(180deg,#fbfbf8,#8d9399 42%,#eceff1 58%,#5b6168)",
        },
        // Two alternating rows of bulbs that take turns. `.ar-fiesta` on an ancestor
        // speeds them up (a prize just dropped).
        ".ar-bulbs": {
          display: "block",
          position: "relative",
          height: "14px",
          "--ar-bs": "28px",
          filter: "drop-shadow(0 0 calc(6px * var(--ar-glow)) #ffc24a)",
        },
        ".ar-bulbs::before, .ar-bulbs::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          background: "var(--ar-bulb) 0 50% / var(--ar-bs) 14px repeat-x",
          animation: "ar-bulb-a 1.1s steps(1) infinite",
        },
        ".ar-bulbs::after": {
          backgroundPosition: "calc(var(--ar-bs) / 2) 50%",
          animationName: "ar-bulb-b",
        },
        ".ar-fiesta .ar-bulbs::before, .ar-fiesta .ar-bulbs::after": { animationDuration: ".22s" },
        // Small row on a cabinet's marquee: fixed dark-ringed bulbs, no filter.
        ".ar-bulbs-sm": {
          height: "8px",
          "--ar-bs": "18px",
          "--ar-bulb": "radial-gradient(circle,#fffbe8 0 2px,rgb(28 13 10 / .55) 2.5px 3.4px,transparent 4px)",
          filter: "none",
        },
        "@keyframes ar-bulb-a": { "0%": { opacity: "1" }, "50%": { opacity: ".26" } },
        "@keyframes ar-bulb-b": { "0%": { opacity: ".26" }, "50%": { opacity: "1" } },
        // The LED box and its dot-matrix figures: a 3px dot mask over amber text.
        ".ar-ledbox": {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "36px",
          padding: "4px 9px",
          borderRadius: "6px",
          border: "2px solid #7c838a",
          background: "radial-gradient(circle,#2e1509 0 1px,transparent 1.3px) 0 0/3px 3px #0a0403",
          boxShadow: "inset 0 0 10px #000",
        },
        ".ar-led-n": {
          display: "block",
          fontWeight: "700",
          lineHeight: "1.1",
          fontStyle: "normal",
          color: "#ffc24a",
          whiteSpace: "nowrap",
          textShadow: "0 0 calc(9px * var(--ar-glow)) #ff9d1a",
          WebkitMask: "radial-gradient(circle,#000 0 1.2px,rgb(0 0 0 / .42) 1.55px) 0 0/3px 3px",
          mask: "radial-gradient(circle,#000 0 1.2px,rgb(0 0 0 / .42) 1.55px) 0 0/3px 3px",
        },
        '.ar-app[data-lights="off"] .ar-led-n': { color: "#d9a04a" },
        // A panel of LED readouts (the control deck's day and countdown).
        ".ar-lcd": {
          display: "grid",
          gridTemplateColumns: "auto minmax(0,1fr)",
          gap: "10px",
          padding: "10px 12px",
          borderRadius: "8px",
          border: "2px solid #7c838a",
          background: "radial-gradient(circle,#2e1509 0 1px,transparent 1.3px) 0 0/3px 3px #0a0403",
          boxShadow: "inset 0 0 12px #000",
        },
        ".ar-lcd > span": { display: "flex", flexDirection: "column", gap: "3px", minWidth: "0" },
        ".ar-lcd > span + span": { paddingLeft: "12px", borderLeft: "2px solid #3a2110" },
        // The red lacquer machine body with a cream inner line and a drop shadow.
        ".ar-mach": {
          position: "relative",
          borderRadius: "18px",
          background: "linear-gradient(180deg,#96201a,#6c1511)",
          border: "3px solid #0c0504",
          boxShadow: "inset 0 0 0 3px #6c1511, inset 0 0 0 5px #e9c98c, 0 8px 0 -3px rgb(0 0 0 / .5)",
          color: "#f8ead0",
          "--ar-dim": "243 213 174",
        },
        // The lit marquee sign: warm amber panel, black rim, light cast around it.
        ".ar-mq-s": {
          display: "flex",
          alignItems: "baseline",
          justifyContent: "center",
          flexWrap: "wrap",
          gap: "2px 18px",
          padding: "9px 22px 8px",
          borderRadius: "10px",
          background: "linear-gradient(#fff3c8,#ffc859 55%,#f0a22a)",
          border: "3px solid #0c0504",
          boxShadow: "inset 0 0 0 2px #fff6d6, 0 0 calc(34px * var(--ar-glow)) rgb(255 194 74 / .6)",
          textAlign: "center",
        },
        '.ar-app[data-lights="off"] .ar-mq-s': {
          background: "linear-gradient(#d9b676,#b98a3a)",
          boxShadow: "inset 0 0 0 2px #e6c98f",
        },
        ".ar-mq-t": { color: "#5b120e", textShadow: "0 2px 0 #ffe9ae" },
        ".ar-mq-b": { color: "#6b3410" },
        // Pulsadores: round buttons with a chrome ring, pressed by sinking 3px.
        ".ar-pulsa": {
          borderRadius: "99px",
          border: "3px solid #eceff1",
          transition: "transform .08s, box-shadow .08s",
        },
        ".ar-pulsa-red": {
          background: "rgb(var(--ar-pri))",
          color: "#fff",
          boxShadow: "inset 0 -5px 0 #8a160f, inset 0 3px 0 #ff7d6b, 0 4px 0 #0c0504",
        },
        ".ar-pulsa-red:hover:not(:disabled)": { background: "rgb(var(--ar-pri-h))" },
        ".ar-pulsa-amber": {
          background: "linear-gradient(#ffd77a,#ffb52e)",
          color: "#2a1403",
          boxShadow: "inset 0 -5px 0 #b97a12, inset 0 3px 0 #fff0bf, 0 4px 0 #0c0504",
        },
        ".ar-pulsa-amber:hover:not(:disabled)": { background: "linear-gradient(#ffe29a,#ffc04a)" },
        ".ar-pulsa:active:not(:disabled)": { transform: "translateY(3px)" },
        ".ar-pulsa-red:active:not(:disabled)": {
          boxShadow: "inset 0 -2px 0 #8a160f, inset 0 3px 0 #ff7d6b, 0 1px 0 #0c0504",
        },
        ".ar-pulsa-amber:active:not(:disabled)": {
          boxShadow: "inset 0 -2px 0 #b97a12, inset 0 3px 0 #fff0bf, 0 1px 0 #0c0504",
        },
        // The control deck under the vitrina.
        ".ar-ctl": {
          display: "flex",
          flexDirection: "column",
          gap: "11px",
          padding: "13px",
          borderRadius: "14px",
          border: "2px solid #2a0907",
          background: "#3f0f0b",
          boxShadow: "inset 0 2px 0 rgb(255 255 255 / .08)",
        },
        // The vitrina: a chrome case holding seven lit windows.
        ".ar-case": {
          display: "grid",
          gridTemplateColumns: "repeat(7,minmax(0,1fr))",
          gap: "8px",
          padding: "12px",
          borderRadius: "14px",
          background: "linear-gradient(180deg,#fbfbf8,#8d9399 42%,#eceff1 58%,#5b6168)",
          boxShadow: "0 5px 0 rgb(0 0 0 / .35)",
        },
        ".ar-vw": {
          position: "relative",
          minWidth: "0",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "5px",
          padding: "7px 6px 9px",
          borderRadius: "9px",
          border: "2px solid #0c0504",
          background: "#170b08",
          color: "#f8ead0",
          textAlign: "center",
        },
        ".ar-vw-g": {
          position: "relative",
          flex: "1 1 auto",
          width: "100%",
          aspectRatio: "1.12",
          display: "grid",
          placeItems: "center",
          overflow: "hidden",
          borderRadius: "6px",
          background: "radial-gradient(ellipse at 50% 105%,#6a3120,#1f0e08 72%)",
          boxShadow: "inset 0 -7px 0 #3a1d12, inset 0 12px 16px -8px #000",
        },
        ".ar-vw-g::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          pointerEvents: "none",
          background:
            "linear-gradient(115deg,transparent 0 28%,rgb(255 255 255 / .12) 28% 37%,transparent 37% 45%,rgb(255 255 255 / .07) 45% 49%,transparent 49%)",
        },
        ".ar-vw-n": {
          position: "absolute",
          left: "11px",
          top: "11px",
          zIndex: "1",
          width: "26px",
          height: "26px",
          display: "grid",
          placeItems: "center",
          borderRadius: "50%",
          border: "2px solid #0c0504",
          background: "linear-gradient(#f6e7c8,#c9b48a)",
          color: "#2a1403",
          lineHeight: "1",
        },
        '.ar-vw[data-state="ok"] .ar-vw-art': { opacity: ".28", filter: "grayscale(1)" },
        // The check over the faded art: a collected window reads as done, not as empty.
        '.ar-vw[data-state="ok"] .ar-vw-g::before': {
          content: '""',
          position: "absolute",
          inset: "0",
          zIndex: "1",
          background:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Cpath d='M10 25l9 9 19-21' fill='none' stroke='%2386dc9b' stroke-width='6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\") center / 40% no-repeat",
        },
        '.ar-vw[data-state="ok"] .ar-vw-name': { color: "#d3bb9d" },
        '.ar-vw[data-state="ok"] .ar-vw-s': { color: "#86dc9b" },
        '.ar-vw[data-state="hoy"]': {
          background: "linear-gradient(#ffd77a,#ffb52e)",
          borderColor: "#fff3c4",
          color: "#2a1403",
          boxShadow: "0 0 0 2px #0c0504, 0 0 calc(28px * var(--ar-glow)) rgb(255 194 74 / .85)",
        },
        '.ar-vw[data-state="hoy"] .ar-vw-g': {
          background: "radial-gradient(ellipse at 50% 62%,#fffbe8,#ffd98a 58%,#e59a1c)",
          boxShadow: "inset 0 -7px 0 #b97a12, inset 0 0 0 2px #fff6d6",
          animation: "ar-vw-lit 1.5s ease-in-out infinite",
        },
        '.ar-vw[data-state="hoy"] .ar-vw-art': { animation: "ar-vw-bob 1.5s ease-in-out infinite" },
        '.ar-vw[data-state="hoy"] .ar-vw-s': { color: "#2a1403", fontWeight: "700" },
        '.ar-vw[data-drop] .ar-vw-art': { animation: "ar-vw-drop .92s cubic-bezier(.5,0,.9,.55) forwards !important" },
        "@keyframes ar-vw-lit": { "50%": { filter: "brightness(1.12)" } },
        "@keyframes ar-vw-bob": { "50%": { transform: "translateY(-4px)" } },
        "@keyframes ar-vw-drop": {
          "0%": { transform: "none" },
          "22%": { transform: "translateY(-9px) rotate(-6deg)" },
          "100%": { transform: "translateY(150%) rotate(14deg)", opacity: "0" },
        },
        // The bandeja: a dark chute with a chrome lip; what drops lands here.
        ".ar-hatch": {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
          minHeight: "72px",
          padding: "10px 12px",
          borderRadius: "10px",
          border: "3px solid #8d9399",
          background: "#0c0504",
          boxShadow: "inset 0 14px 16px -8px #000, inset 0 0 0 2px #1c0d0a",
          color: "#c9a57a",
          fontSize: "14px",
        },
        '.ar-hatch[data-full="true"]': { color: "#f8ead0" },
        '.ar-hatch[data-full="true"] .ar-hatch-in': { animation: "ar-hatch-in .55s cubic-bezier(.3,1.5,.5,1) backwards" },
        "@keyframes ar-hatch-in": { "0%": { transform: "translateY(-34px)", opacity: "0" } },
        // Rarity of a thing (data-r 1 Común .. 5 Legendario): --ar-rc is the bright hue for
        // dark windows, --ar-rcd the deep one for bands and borders on cream.
        '.ar-rar[data-r="1"]': { "--ar-rc": "var(--ar-c1)", "--ar-rcd": "#75624d" },
        '.ar-rar[data-r="2"]': { "--ar-rc": "var(--ar-c2)", "--ar-rcd": "#1f7a3a" },
        '.ar-rar[data-r="3"]': { "--ar-rc": "var(--ar-c3)", "--ar-rcd": "#1d5fc4" },
        '.ar-rar[data-r="4"]': { "--ar-rc": "var(--ar-c4)", "--ar-rcd": "#7a3bc4" },
        '.ar-rar[data-r="5"]': { "--ar-rc": "var(--ar-c5)", "--ar-rcd": "#a35c00" },
        // The message line of a machine: a wide LED panel with a chrome edge.
        ".ar-ledline": {
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "5px",
          minWidth: "0",
          minHeight: "66px",
          padding: "9px 14px",
          borderRadius: "10px",
          border: "3px solid #8d9399",
          background: "radial-gradient(circle,#2e1509 0 1px,transparent 1.3px) 0 0/3px 3px #0a0403",
          boxShadow: "inset 0 0 14px #000",
        },
        // The reel: idle it crawls through the box's items; settled it flashes the prize.
        ".ar-reel[data-idle] .ar-reel-track": { animation: "ar-reel-idle 70s linear infinite" },
        ".ar-reel[data-idle] .ar-reel-mark": { opacity: ".4" },
        ".ar-reel[data-settled]": { animation: "ar-reel-hit .34s steps(1) 4" },
        "@keyframes ar-reel-idle": {
          from: { transform: "translateX(calc(var(--ar-loop) * -1))" },
          to: { transform: "translateX(calc(var(--ar-loop) * -2))" },
        },
        "@keyframes ar-reel-hit": {
          "50%": { boxShadow: "0 6px 0 rgb(0 0 0 / .35), 0 0 0 4px #ffc24a, 0 0 calc(40px * var(--ar-glow)) #ffc24a" },
        },
        // A counter plate in "Tus premios": icon, two lines, a LED.
        ".ar-sc": {
          display: "grid",
          gridTemplateColumns: "auto minmax(0,1fr) auto",
          alignItems: "center",
          gap: "12px",
          minHeight: "64px",
          padding: "8px 12px 8px 14px",
          textAlign: "left",
          border: "2px solid #5e3526",
          borderRadius: "12px",
          background: "linear-gradient(#2a1510,#1c0d0a)",
          boxShadow: "inset 0 -3px 0 rgb(0 0 0 / .35)",
        },
        ".ar-sc:hover": { background: "#3a1d16", borderColor: "#8a5a3a" },
        // Nav plates in the marquee bar (a bottom bar under 700px).
        ".ar-plate": {
          border: "2px solid #4a2a1f",
          background: "linear-gradient(#2a1510,#1c0d0a)",
          color: "rgb(var(--ar-dim))",
        },
        ".ar-plate:hover": { background: "#3a1d16", color: "rgb(var(--ar-ink))" },
        '.ar-plate[aria-current="page"]': {
          borderColor: "#ffe2a1",
          background: "linear-gradient(#ffd77a,#ffb52e)",
          color: "#2a1403",
          boxShadow: "0 0 calc(22px * var(--ar-glow)) rgb(255 194 74 / .75)",
        },
        // The brand lamp.
        ".ar-lamp-brand": {
          borderRadius: "50%",
          background: "radial-gradient(circle at 35% 30%,#fff3c4 0 18%,#ffc24a 40%,#c98a12)",
          boxShadow: "0 0 calc(16px * var(--ar-glow)) #ffc24a",
        },
        // ── Cabinets ─────────────────────────────────────────────────────────
        // One painted cabinet per game. Five literal modifier classes set the colours
        // (the game id is data, so a class built from it would never compile).
        ".ar-cab": {
          position: "relative",
          display: "flex",
          flexDirection: "column",
          padding: "0",
          textAlign: "center",
          border: "3px solid #0c0504",
          borderRadius: "16px 16px 8px 8px",
          background: "var(--ar-cabc)",
          boxShadow: "inset 0 0 0 3px rgb(255 255 255 / .1), 0 6px 0 -2px rgb(0 0 0 / .5)",
          overflow: "hidden",
          transition: "transform .15s",
        },
        ".ar-cab:hover, .ar-cab:focus-visible": { transform: "translateY(-4px)" },
        ".ar-cab::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          background: "var(--ar-cabp)",
          opacity: ".16",
          pointerEvents: "none",
        },
        ".ar-cab > *": { position: "relative" },
        ".ar-cab-top": {
          display: "grid",
          gap: "5px",
          padding: "7px 10px 9px",
          background: "linear-gradient(var(--ar-m1),var(--ar-m2))",
          color: "#1c0d0a",
          borderBottom: "3px solid #0c0504",
          boxShadow: "0 0 calc(18px * var(--ar-glow)) var(--ar-m2)",
        },
        ".ar-cab-scr": {
          position: "relative",
          minHeight: "126px",
          margin: "10px 12px 0",
          padding: "10px",
          display: "grid",
          placeItems: "center",
          border: "6px solid #1c0d0a",
          borderRadius: "14px 14px 20px 20px / 12px 12px 16px 16px",
          background: "radial-gradient(ellipse at 50% 38%,#20302a,#090d0b 78%)",
          boxShadow: "inset 0 0 24px #000, 0 2px 0 rgb(255 255 255 / .14)",
        },
        ".ar-cab-scr::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          borderRadius: "inherit",
          background: "linear-gradient(118deg,rgb(255 255 255 / .13) 0 16%,transparent 16% 100%)",
          pointerEvents: "none",
        },
        ".ar-cab:hover .ar-scr-g": { filter: "brightness(1.22)" },
        ".ar-cab-ctl": {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px",
          height: "34px",
          margin: "0 6px",
          border: "3px solid #0c0504",
          borderTop: "0",
          borderRadius: "0 0 10px 10px",
          background: "linear-gradient(#34201a,#170b08)",
        },
        ".ar-cab-info": {
          display: "grid",
          gap: "7px",
          justifyItems: "center",
          padding: "10px 10px 12px",
          "--ar-dim": "246 227 200",
        },
        ".ar-cab-squirdle": {
          "--ar-cabc": "#a3211c",
          "--ar-m1": "#ffe7a8",
          "--ar-m2": "#ffb52e",
          "--ar-cabp": "repeating-linear-gradient(135deg,#fff 0 12px,transparent 12px 30px)",
        },
        ".ar-cab-voltorb": {
          "--ar-cabc": "#17655f",
          "--ar-m1": "#c8fff2",
          "--ar-m2": "#5fd9c4",
          "--ar-cabp": "radial-gradient(circle,#fff 0 5px,transparent 6px) 0 0/26px 26px",
        },
        ".ar-cab-typedoku": {
          "--ar-cabc": "#2a3c8a",
          "--ar-m1": "#dbe7ff",
          "--ar-m2": "#8fb4ff",
          "--ar-cabp":
            "linear-gradient(#fff 2px,transparent 2px) 0 0/22px 22px,linear-gradient(90deg,#fff 2px,transparent 2px) 0 0/22px 22px",
        },
        ".ar-cab-puzle": {
          "--ar-cabc": "#8a4a10",
          "--ar-m1": "#ffe1b8",
          "--ar-m2": "#ff9d4a",
          "--ar-cabp": "conic-gradient(#fff 25%,transparent 0 50%,#fff 0 75%,transparent 0) 0 0/36px 36px",
        },
        ".ar-cab-mina": {
          "--ar-cabc": "#4c3063",
          "--ar-m1": "#f0dcff",
          "--ar-m2": "#c08cff",
          "--ar-cabp":
            "repeating-linear-gradient(60deg,#fff 0 3px,transparent 3px 22px),repeating-linear-gradient(-60deg,#fff 0 3px,transparent 3px 22px)",
        },
        // Cabinet screen: a grid of coloured cells.
        ".ar-scr-g": { display: "grid", gap: "3px" },
        ".ar-scr-g > i": {
          display: "grid",
          placeItems: "center",
          borderRadius: "3px",
          fontSize: "10.5px",
          fontStyle: "normal",
          fontWeight: "700",
          lineHeight: "1",
          color: "#1c0d05",
        },
        ".ar-g53": { gridTemplateColumns: "repeat(5,21px)", gridAutoRows: "21px" },
        ".ar-g44": { gridTemplateColumns: "repeat(4,23px)", gridAutoRows: "23px" },
        ".ar-g33": { gridTemplateColumns: "repeat(3,30px)", gridAutoRows: "30px" },
        ".ar-g43": { gridTemplateColumns: "repeat(4,26px)", gridAutoRows: "26px", gap: "2px" },
        ".ar-q0": { background: "#26352f", boxShadow: "inset 0 0 0 1.5px #3c5148", color: "#f8ead0 !important" },
        ".ar-q1": { background: "#ffc24a" },
        ".ar-q3": { background: "#5fd08a" },
        ".ar-q4": { background: "#7a5c3a" },
        ".ar-q5": { background: "#5f4630" },
        ".ar-qg": { background: "#5f4630", color: "#7fe6ff !important", fontSize: "14px !important" },
        ".ar-qc": {
          background: "repeating-linear-gradient(45deg,#cf261b 0 4px,#8a160f 4px 8px)",
          boxShadow: "inset 0 0 0 1.5px #f1d9a8",
        },
        ".ar-qf": { background: "#f6e7c8" },
        ".ar-qx": { background: "#f6e7c8", color: "#cf261b !important", fontSize: "15px !important" },
        ".ar-q9": { background: "transparent", boxShadow: "inset 0 0 0 1.5px #3c5148" },
        ".ar-ty0": { background: "#c2410c", color: "#fff !important" },
        ".ar-ty1": { background: "#1d5fc4", color: "#fff !important" },
        ".ar-ty2": { background: "#1f7a3a", color: "#fff !important" },
        ".ar-pzs": { gap: "2px", padding: "2px", borderRadius: "5px", background: "#f1d9a8" },
        ".ar-pzm": {
          backgroundImage:
            "radial-gradient(circle at 50% 62%,#f8ead0 0 13%,transparent 14%),repeating-conic-gradient(from 0deg at 50% 62%,#cf261b 0 15deg,#ffc24a 15deg 30deg)",
          backgroundSize: "300% 300%",
        },
        ".ar-pz1": { backgroundPosition: "0 0" },
        ".ar-pz2": { backgroundPosition: "50% 0" },
        ".ar-pz3": { backgroundPosition: "100% 0" },
        ".ar-pz4": { backgroundPosition: "0 50%" },
        ".ar-pz5": { backgroundPosition: "50% 50%" },
        ".ar-pz6": { backgroundPosition: "100% 50%" },
        ".ar-pz7": { backgroundPosition: "0 100%" },
        ".ar-pz8": { backgroundPosition: "50% 100%" },
        // Cabinet control deck: joystick, buttons, keys, d-pad.
        ".ar-stick": {
          position: "relative",
          width: "8px",
          height: "18px",
          margin: "8px 8px 0",
          borderRadius: "3px",
          background: "linear-gradient(90deg,#eceff1,#7c838a)",
        },
        ".ar-stick::before": {
          content: '""',
          position: "absolute",
          left: "-6px",
          top: "-10px",
          width: "20px",
          height: "20px",
          borderRadius: "50%",
          border: "2px solid #0c0504",
          background: "radial-gradient(circle at 35% 30%,#ffa093,#cf261b 58%,#7a110b)",
        },
        ".ar-bt": {
          width: "17px",
          height: "17px",
          borderRadius: "50%",
          border: "2px solid #0c0504",
          background: "radial-gradient(circle at 35% 30%,#fff,var(--ar-b) 58%)",
          boxShadow: "0 2px 0 #0c0504",
        },
        ".ar-bt-r": { "--ar-b": "#e23a2e" },
        ".ar-bt-y": { "--ar-b": "#ffc24a" },
        ".ar-bt-g": { "--ar-b": "#5fd08a" },
        ".ar-bt-b": { "--ar-b": "#5fa8ff" },
        ".ar-bt-p": { "--ar-b": "#c08cff" },
        ".ar-ky": {
          width: "15px",
          height: "13px",
          borderRadius: "3px",
          border: "2px solid #0c0504",
          background: "#f6e7c8",
          boxShadow: "0 2px 0 #0c0504",
        },
        ".ar-dp": {
          width: "24px",
          height: "24px",
          background: "#eceff1",
          clipPath:
            "polygon(34% 0,66% 0,66% 34%,100% 34%,100% 66%,66% 66%,66% 100%,34% 100%,34% 66%,0 66%,0 34%,34% 34%)",
        },
        // The cabinet's state lamp.
        ".ar-lamp": {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "26px",
          padding: "0 12px",
          borderRadius: "99px",
          border: "2px solid #0c0504",
          background: "#ffc24a",
          color: "#2a1403",
          fontWeight: "700",
          fontSize: "13px",
          boxShadow: "0 0 calc(12px * var(--ar-glow)) rgb(255 194 74 / .7)",
        },
        ".ar-lamp[data-tone=\"ok\"]": {
          background: "#86dc9b",
          boxShadow: "0 0 calc(12px * var(--ar-glow)) rgb(134 220 155 / .7)",
        },
        ".ar-lamp[data-tone=\"out\"]": { background: "#2c1c33", color: "#f6e3c8", boxShadow: "none" },

        // ── CRT layer ─────────────────────────────────────────────────────────
        ".ar-canvas": {
          background: "linear-gradient(180deg, rgb(var(--ar-bg)) 0%, rgb(var(--ar-bg-2)) 100%)",
        },
        ".ar-scanlines": { position: "relative" },
        ".ar-scanlines::before": {
          content: '""',
          position: "absolute",
          inset: "0",
          borderRadius: "inherit",
          backgroundImage:
            "repeating-linear-gradient(to bottom, rgb(255 255 255 / var(--ar-scan)) 0 1px, transparent 1px 3px)",
          mixBlendMode: "overlay",
          pointerEvents: "none",
          zIndex: "5",
        },
        // The OS-level reduced-motion rule: every animation off, every transition instant.
        "@media (prefers-reduced-motion: reduce)": {
          ".ar-app *, .ar-app *::before, .ar-app *::after": {
            animation: "none !important",
            transitionDuration: "0s !important",
          },
        },
        ".ar-lift": { transition: "transform .15s ease, box-shadow .2s ease, filter .2s ease" },
        ".ar-lift:hover": { transform: "translateY(-1px)" },
        ".ar-lift:active": { transform: "translateY(1px)" },
        ".ar-skeleton": {
          background: "#3c2018",
          animation: "ar-sk 1.4s ease-in-out infinite",
          borderRadius: "8px",
        },
        "@keyframes ar-sk": { "50%": { opacity: ".5" } },
        ".ar-crt": {
          position: "relative",
          overflow: "hidden",
          border: "2px solid #05020f",
          background:
            "radial-gradient(circle at 50% 40%, rgb(var(--ar-c, var(--ar-acc)) / .24), #05020f 78%)",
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
        ".ar-bezel": {
          border: "2px solid #5e3526",
          background: "linear-gradient(180deg,#321a14,#24120e)",
        },
        ".ar-cpanel": {
          border: "2px solid #5e3526",
          background: "linear-gradient(180deg,#41231b,#2a1510)",
          boxShadow: "inset 0 1px 0 rgb(255 255 255 / .12), inset 0 -2px 0 rgb(0 0 0 / .35)",
        },
        ".ar-scroll": {
          scrollbarWidth: "thin",
          scrollbarColor: "rgb(var(--ar-acc) / .35) transparent",
        },
        ".ar-scroll::-webkit-scrollbar": { width: "10px", height: "10px" },
        ".ar-scroll::-webkit-scrollbar-track": { background: "transparent" },
        ".ar-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--ar-acc) / .25)",
          borderRadius: "8px",
        },
        ".ar-scroll::-webkit-scrollbar-thumb:hover": { background: "rgb(var(--ar-acc) / .45)" },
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
        ".ms-colgs": { display: "flex", flexWrap: "wrap", gap: "16px 8px", paddingTop: "13px" },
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
          ".ms-colgs": { paddingTop: "10px", gap: "16px 6px" },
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

    // ── Rooker (SmartRotom) theme layer ────────────────────────────────────
    // "El nido": a feed + reading pane. Scoped to `.rk-app`, which is also the
    // `rk` size container the whole shell reads (rkq-* variants), so the layout
    // follows the box Rooker is drawn in — the Minecraft window included — and
    // never the viewport.
    //
    // Five independent attributes, each a STATIC selector (a dynamic class name
    // never compiles):
    //   data-style    plumaje | clasico      shape, type, surfaces
    //   data-theme    light | dark           from the platform picker, never ours
    //   data-ink      amarillo | azul | menta | rosa | naranja
    //   data-density  comodo | compacto
    //   data-rx       cinco | solo           five reactions or only Me gusta
    // Everything is a space-separated RGB triplet so `<alpha-value>` works on
    // every token. Values are the design's, not derived at paint time.
    plugin(({ addBase, addComponents, addVariant }) => {
      // Container variants, never `theme.screens`: a height or raw media entry there
      // kills every min-[]/max-[] variant in the app. Registration order is the
      // cascade order, so a narrower rule beats a wider one.
      addVariant("rkq-wide", "@container rk (min-width: 1700px)")
      addVariant("rkq-mid", "@container rk (max-width: 1180px)")
      addVariant("rkq-sheet", "@container rk ((max-width: 900px) or (max-height: 560px))")
      addVariant("rkq-short", "@container rk ((min-width: 700px) and (max-height: 560px))")
      addVariant("rkq-phone", "@container rk (max-width: 640px)")
      // The reading pane and a battle card are containers of their own.
      addVariant("rkp-470", "@container rkpane (max-width: 470px)")
      addVariant("rkb-470", "@container rkbat (max-width: 470px)")

      const trip = (hex: string) => {
        const n = parseInt(hex.slice(1), 16)
        return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
      }
      // The accent AS TEXT on a light canvas: the ink mixed 42% over black, the
      // design's `color-mix(in srgb, ac 42%, #000)` computed once, here.
      const dim42 = (hex: string) => {
        const n = parseInt(hex.slice(1), 16)
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(c * 0.42)).join(" ")
      }
      type Palette = Record<
        | "bg" | "panel" | "s1" | "s2" | "s3" | "ln" | "ln2" | "fg" | "mu" | "fa" | "lk"
        | "ok" | "bad" | "warn" | "rt" | "heart" | "ball" | "choque" | "shiny" | "fuego",
        string
      >
      const surfaces = (p: Pick<Palette, "bg" | "panel" | "s1" | "s2" | "s3" | "ln" | "ln2" | "fg" | "mu" | "fa">) => ({
        "--rk-bg": trip(p.bg),
        "--rk-panel": trip(p.panel),
        "--rk-card": trip(p.s1),
        "--rk-elevated": trip(p.s2),
        "--rk-raised": trip(p.s3),
        "--rk-line": trip(p.ln),
        "--rk-line-strong": trip(p.ln2),
        "--rk-fg": trip(p.fg),
        "--rk-fg-muted": trip(p.mu),
        "--rk-fg-subtle": trip(p.fa),
        "--rk-nav": `rgb(${trip(p.bg)} / .85)`,
        "--rk-hover": `rgb(${trip(p.fg)} / .03)`,
      })
      // Meaning colours. They do not follow the ink; the `-ink` aliases are the
      // same triplets (the light values are already the text-safe ones).
      const meaning = (p: Palette) => ({
        "--rk-link": trip(p.lk),
        "--rk-ok": trip(p.ok),
        "--rk-bad": trip(p.bad),
        "--rk-warn": trip(p.warn),
        "--rk-rt": trip(p.rt),
        "--rk-heart": trip(p.heart),
        "--rk-ball": trip(p.ball),
        "--rk-choque": trip(p.choque),
        "--rk-shiny": trip(p.shiny),
        "--rk-fuego": trip(p.fuego),
        "--rk-live": trip(p.bad),
        "--rk-ok-ink": trip(p.ok),
        "--rk-warn-ink": trip(p.warn),
        "--rk-bad-ink": trip(p.bad),
        "--rk-info-ink": trip(p.shiny),
        "--rk-heart-ink": trip(p.heart),
        "--rk-fuego-ink": trip(p.fuego),
      })
      const plumajeDark: Palette = {
        bg: "#0b1220", panel: "#0f1829", s1: "#131d31", s2: "#1a2640", s3: "#23324f",
        ln: "#212e4a", ln2: "#35476c", fg: "#eef2fb", mu: "#9ba9c6", fa: "#8493b3",
        lk: "#8fbcff", ok: "#3fd6a0", bad: "#ff6b6b", warn: "#ffc933", rt: "#2fd39a",
        heart: "#ff5c9d", ball: "#ff5a5f", choque: "#ffd400", shiny: "#5cb8ff", fuego: "#ff9340",
      }
      const plumajeLight: Palette = {
        bg: "#f3f5fa", panel: "#f9fafd", s1: "#ffffff", s2: "#e9edf6", s3: "#dde4f1",
        ln: "#dbe1ee", ln2: "#b9c4d9", fg: "#0f1830", mu: "#4c5874", fa: "#5f6b87",
        lk: "#1e46c7", ok: "#0b7a55", bad: "#c62828", warn: "#8a6100", rt: "#0b7a55",
        heart: "#d81b6a", ball: "#d32f2f", choque: "#8a6100", shiny: "#1769c2", fuego: "#c25400",
      }
      const clasicoDark = {
        bg: "#15202b", panel: "#15202b", s1: "#1e2732", s2: "#283340", s3: "#33414f",
        ln: "#38444d", ln2: "#54636e", fg: "#f7f9f9", mu: "#9aa7b3", fa: "#8f9ca8",
      }
      const clasicoLight = {
        bg: "#ffffff", panel: "#ffffff", s1: "#f7f9f9", s2: "#eff3f4", s3: "#e1e8eb",
        ln: "#e3e9ec", ln2: "#cfd9de", fg: "#0f1419", mu: "#536471", fa: "#5b6b78",
      }
      // [accent, ink that sits ON the accent]
      const inks = {
        amarillo: ["#ffc933", "#1b1300"],
        azul: ["#1d9bf0", "#0f1419"],
        menta: ["#3fd6a0", "#04241a"],
        rosa: ["#ff8fb8", "#33081c"],
        naranja: ["#ff9340", "#2b1200"],
      } as const
      const SYSTEM = "system-ui, 'Segoe UI', Roboto, sans-serif"

      const base: Record<string, Record<string, unknown>> = {
        // Plumaje, dark, comodo, amarillo: what an element with no attribute is.
        ".rk-app": {
          containerType: "size",
          containerName: "rk",
          position: "relative",
          colorScheme: "dark",
          fontSize: "var(--rk-fs)",
          lineHeight: "1.45",
          ...surfaces(plumajeDark),
          ...meaning(plumajeDark),
          "--rk-accent": trip(inks.amarillo[0]),
          "--rk-accent-fg": trip(inks.amarillo[1]),
          "--rk-accent-ink": trip(inks.amarillo[0]),
          "--rk-verified": "var(--rk-accent-ink)",
          "--rk-font": "'Instrument Sans', 'Segoe UI', system-ui, sans-serif",
          "--rk-font-display": "'Gabarito', 'Trebuchet MS', system-ui, sans-serif",
          "--rk-r": "11px",
          "--rk-rc": "14px",
          "--rk-rh": "6px",
          "--rk-px": "18px",
          "--rk-py": "14px",
          "--rk-fs": "15px",
        },
        '.rk-app[data-theme="light"]': {
          colorScheme: "light",
          ...surfaces(plumajeLight),
          ...meaning(plumajeLight),
          "--rk-accent-ink": dim42(inks.amarillo[0]),
        },
        // Clásico: the surfaces and shapes of the platform it imitates. The light
        // rule below restores the light surfaces this one overwrites.
        '.rk-app[data-style="clasico"]': {
          ...surfaces(clasicoDark),
          "--rk-link": "var(--rk-accent-ink)",
          "--rk-font": SYSTEM,
          "--rk-font-display": SYSTEM,
          "--rk-r": "999px",
          "--rk-rc": "16px",
          "--rk-rh": "50%",
        },
        '.rk-app[data-style="clasico"][data-theme="light"]': {
          ...surfaces(clasicoLight),
        },
        '.rk-app[data-density="compacto"]': {
          "--rk-px": "14px",
          "--rk-py": "9px",
          "--rk-fs": "14px",
        },
      }
      for (const [name, [ac, ai]] of Object.entries(inks)) {
        base[`.rk-app[data-ink="${name}"]`] = {
          "--rk-accent": trip(ac),
          "--rk-accent-fg": trip(ai),
          "--rk-accent-ink": trip(ac),
        }
        base[`.rk-app[data-ink="${name}"][data-theme="light"]`] = {
          "--rk-accent-ink": dim42(ac),
        }
      }
      addBase({
        ...base,
        ".rk-app ::selection": { background: "rgb(var(--rk-accent) / .3)" },
        // Focus: one scope-root rule, in the accent AS TEXT so it clears 3:1 on
        // every canvas for all five inks.
        ".rk-app :focus-visible": {
          outline: "2px solid rgb(var(--rk-accent-ink))",
          outlineOffset: "2px",
        },
        "@media (prefers-reduced-motion: reduce)": {
          ".rk-app *, .rk-app *::before, .rk-app *::after": {
            animationDuration: "0.01ms !important",
            animationIterationCount: "1 !important",
            transitionDuration: "0.01ms !important",
          },
        },
      })
      addComponents({
        // The reading pane and a battle card measure themselves.
        ".rk-pane": { containerType: "inline-size", containerName: "rkpane" },
        ".rk-bat": { containerType: "inline-size", containerName: "rkbat" },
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
        // The horizontal chip row scrolls but must not show a bar.
        ".rk-rail": { scrollbarWidth: "none" },
        ".rk-rail::-webkit-scrollbar": { display: "none" },
      })
    }),

    // ══════════════════════════════════════════════════════════════════════
    // WIGGLYPOP (SmartRotom) — `.wp-app`  «Chicle»
    // Marketplace in white and plum-pink, light + dark (`data-theme` set by the
    // layout from useRotomMode, like Taxi and Rooker).
    //
    // Tokens are RGB triplets so `<alpha-value>` works on every colour
    // (`border-wp-line/50`) and the component classes below read them with
    // `rgb(var(--wp-x))`. The legacy `--wp-bg/-panel/-fg/...` vars are ALIASES
    // onto the new tokens (see theme.colors.wp) so unmigrated pages keep compiling.
    //
    // LAYOUT answers to the app's own box, not the window: the root is a size
    // container (`wp`) because the app runs inside a 854x480 game webview. The
    // breakpoints are `wpq-*` variants (addVariant, NEVER theme.screens — a raw
    // screen once broke 55 files): wpq-xl >=1900, wpq-mid <=1320, wpq-md <=1179,
    // wpq-sm <=859, wpq-xs <=699, wpq-short height <=560. A container query can
    // not style the container itself — the variants only reach descendants.
    //
    // Component classes (`wp-btn`, `wp-card`, `wp-pane`...) are the design
    // stylesheet ported 1:1, class names prefixed `wp-`; modifiers are `wp-on`,
    // `wp-primary`, `wp-sm`... Scoped with :where(.wp-app) so they sit at
    // specificity 0 and any Tailwind utility on the same element wins.
    // ══════════════════════════════════════════════════════════════════════
    plugin(({ addBase, addComponents, addVariant }) => {
      addVariant("wpq-xl", "@container wp (min-width: 1900px)")
      addVariant("wpq-mid", "@container wp (max-width: 1320px)")
      addVariant("wpq-md", "@container wp (max-width: 1179px)")
      addVariant("wpq-sm", "@container wp (max-width: 859px)")
      addVariant("wpq-xs", "@container wp (max-width: 699px)")
      addVariant("wpq-short", "@container wp (max-height: 560px)")

      addBase({
        ".wp-app": {
          "--wp-page": "250 246 247",
          "--wp-surface": "255 255 255",
          "--wp-sunken": "244 237 241",
          "--wp-line": "233 221 228",
          "--wp-line-2": "214 196 207",
          "--wp-ink": "42 21 38",
          "--wp-ink-2": "95 74 89",
          "--wp-ink-3": "125 104 119",
          "--wp-accent": "200 30 146",
          "--wp-accent-h": "174 22 126",
          "--wp-accent-soft": "251 230 244",
          "--wp-accent-ink": "163 16 122",
          "--wp-on-accent": "255 255 255",
          "--wp-money": "10 122 92",
          "--wp-money-soft": "226 244 236",
          "--wp-warn": "143 84 0",
          "--wp-warn-soft": "255 240 210",
          "--wp-bad": "180 35 28",
          "--wp-bad-soft": "253 232 230",
          "--wp-info": "31 95 175",
          "--wp-info-soft": "229 239 251",
          "--wp-raro": "31 98 184",
          "--wp-epico": "108 54 189",
          "--wp-legend": "138 90 0",
          "--wp-comun": "125 104 119",
          "--wp-gold": "224 161 0",
          "--wp-scrim": "42 21 38",
          "--wp-scrim-a": ".42",
          "--wp-wallmix": "16%",
          "--wp-shadow": "0 1px 2px rgba(42,21,38,.06),0 10px 28px rgba(42,21,38,.10)",
          "--wp-shadow-lg": "0 2px 6px rgba(42,21,38,.10),0 24px 60px rgba(42,21,38,.22)",
          // Legacy aliases onto the tokens above.
          "--wp-bg": "var(--wp-page)",
          "--wp-bg-soft": "var(--wp-page)",
          "--wp-panel": "var(--wp-surface)",
          "--wp-panel-2": "var(--wp-sunken)",
          "--wp-cream": "var(--wp-sunken)",
          "--wp-cream-deep": "var(--wp-line)",
          "--wp-fg": "var(--wp-ink)",
          "--wp-fg-muted": "var(--wp-ink-2)",
          "--wp-fg-subtle": "var(--wp-ink-3)",
          "--wp-accent-strong": "var(--wp-accent-h)",
          "--wp-accent-light": "var(--wp-accent)",
          "--wp-teal": "var(--wp-money)",
          "--wp-teal-deep": "var(--wp-money)",
          "--wp-green": "var(--wp-money)",
          "--wp-violet": "var(--wp-epico)",
          "--wp-violet-strong": "var(--wp-epico)",
          "--wp-amber": "var(--wp-warn)",
          "--wp-rose": "var(--wp-bad)",
          "--wp-teal-ink": "var(--wp-money)",
          "--wp-violet-ink": "var(--wp-epico)",
          "--wp-gold-ink": "var(--wp-legend)",
          "--wp-comun-ink": "var(--wp-comun)",
          "--wp-green-ink": "var(--wp-money)",
          "--wp-amber-ink": "var(--wp-warn)",
          "--wp-rose-ink": "var(--wp-bad)",
          "--wp-rarity-comun": "var(--wp-comun)",
          "--wp-rarity-raro": "var(--wp-raro)",
          "--wp-rarity-epico": "var(--wp-epico)",
          "--wp-rarity-legendario": "var(--wp-legend)",
          position: "relative",
          containerType: "size",
          containerName: "wp",
          background: "rgb(var(--wp-page))",
          color: "rgb(var(--wp-ink))",
          fontFamily: 'Figtree, "Segoe UI", system-ui, sans-serif',
          fontSize: "14px",
          fontWeight: "500",
          lineHeight: "1.45",
          fontVariantNumeric: "tabular-nums",
          "-webkit-font-smoothing": "antialiased",
        },
        '.wp-app[data-theme="dark"]': {
          "--wp-page": "23 14 21",
          "--wp-surface": "33 21 31",
          "--wp-sunken": "27 17 25",
          "--wp-line": "58 40 54",
          "--wp-line-2": "85 60 79",
          "--wp-ink": "247 236 243",
          "--wp-ink-2": "201 180 195",
          "--wp-ink-3": "165 142 158",
          "--wp-accent": "242 108 196",
          "--wp-accent-h": "247 138 209",
          "--wp-accent-soft": "61 26 51",
          "--wp-accent-ink": "249 163 220",
          "--wp-on-accent": "42 10 32",
          "--wp-money": "90 214 168",
          "--wp-money-soft": "18 56 44",
          "--wp-warn": "242 190 92",
          "--wp-warn-soft": "58 42 14",
          "--wp-bad": "255 143 133",
          "--wp-bad-soft": "66 25 23",
          "--wp-info": "141 187 245",
          "--wp-info-soft": "20 40 63",
          "--wp-raro": "141 187 245",
          "--wp-epico": "197 160 245",
          "--wp-legend": "242 197 82",
          "--wp-comun": "165 142 158",
          "--wp-gold": "242 197 82",
          "--wp-scrim": "8 3 7",
          "--wp-scrim-a": ".66",
          "--wp-wallmix": "24%",
          "--wp-shadow": "0 1px 2px rgba(0,0,0,.4),0 10px 28px rgba(0,0,0,.35)",
          "--wp-shadow-lg": "0 2px 6px rgba(0,0,0,.5),0 24px 60px rgba(0,0,0,.6)",
          colorScheme: "dark",
        },
        ":where(.wp-app) button": { textAlign: "inherit" },
        ".wp-app :focus-visible": {
          outline: "3px solid rgb(var(--wp-accent))",
          outlineOffset: "2px",
        },
        // Headings take focus only from script (the listing panel moves the reader there on
        // open); they are never a tab stop, so they show no ring.
        ".wp-app :is(h1,h2,h3)[tabindex='-1']:focus-visible": { outline: "none" },
      })

      addComponents({
        // ── Legacy classes (pre-redesign pages, SmartRotom showcase) ─────────
        // The frosted panel / chrome now read the new surface token.
        ".wp-glass": {
          background: "rgb(var(--wp-panel) / .9)",
          backdropFilter: "blur(8px) saturate(120%)",
          WebkitBackdropFilter: "blur(8px) saturate(120%)",
          border: "1px solid rgb(var(--wp-line) / .8)",
          boxShadow: "0 8px 22px -12px rgba(223,63,137,.22)",
        },
        ".wp-chrome": {
          background: "rgb(var(--wp-panel) / .86)",
          backdropFilter: "blur(18px) saturate(140%)",
          WebkitBackdropFilter: "blur(18px) saturate(140%)",
        },
        // One flat accent now (the gradient is gone with the redesign).
        ".wp-grad-primary": {
          backgroundImage: "linear-gradient(180deg, rgb(var(--wp-accent)), rgb(var(--wp-accent)))",
        },
        ".wp-grad-mark": {
          backgroundImage: "linear-gradient(150deg, #fb8cc0, #ef4f97 62%, #e0418a)",
        },
        // Every price, balance, IV, level and count.
        ".wp-num": { fontVariantNumeric: "tabular-nums", fontWeight: "800" },
        // Sprite backdrops of the pre-redesign cards (literal classes via spriteTheme.ts).
        ".wp-wall": { position: "relative", overflow: "hidden" },
        ".wp-wall::after": {
          content: '""',
          position: "absolute",
          inset: "0",
          background: "radial-gradient(120% 80% at 50% 8%, rgba(255,255,255,.55), transparent 60%)",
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
        ".wp-dots": {
          backgroundImage: "radial-gradient(rgba(60,34,54,.05) 1px, transparent 1.6px)",
          backgroundSize: "18px 18px",
        },
        ".wp-burst-shiny": {
          background: "radial-gradient(60% 60% at 50% 42%, rgba(18,192,176,.26), transparent 70%)",
        },
        ".wp-burst-legend": {
          background: "radial-gradient(60% 60% at 50% 42%, rgba(243,165,31,.26), transparent 72%)",
        },
        ".wp-sprite": {
          imageRendering: "pixelated",
          objectFit: "contain",
          filter: "drop-shadow(0 5px 6px rgba(180,110,150,.35))",
          pointerEvents: "none",
        },
        ".wp-sprite-hero": {
          imageRendering: "pixelated",
          objectFit: "contain",
          filter: "drop-shadow(0 24px 26px rgba(120,70,100,.35))",
        },
        ".wp-scroll::-webkit-scrollbar": { width: "11px", height: "11px" },
        ".wp-scroll::-webkit-scrollbar-track": { background: "transparent" },
        ".wp-scroll::-webkit-scrollbar-thumb": {
          background: "rgb(var(--wp-line-2) / .8)",
          borderRadius: "999px",
          border: "3px solid transparent",
          backgroundClip: "content-box",
        },
        ".wp-scroll::-webkit-scrollbar-thumb:hover": {
          background: "rgb(var(--wp-ink-3) / .6)",
          backgroundClip: "content-box",
        },
        ".wp-noscroll": { scrollbarWidth: "none" },
        ".wp-noscroll::-webkit-scrollbar": { display: "none" },
        // Type colour: set `--wp-tc` for `wp-twall` and the type-tinted bits. Data-driven,
        // so the screens pick the literal class from a map (never `wp-t-${type}`).
        ".wp-t-normal": { "--wp-tc": "#9FA19F" },
        ".wp-t-fire": { "--wp-tc": "#E62829" },
        ".wp-t-water": { "--wp-tc": "#2980EF" },
        ".wp-t-electric": { "--wp-tc": "#E0A800" },
        ".wp-t-grass": { "--wp-tc": "#3FA129" },
        ".wp-t-ice": { "--wp-tc": "#2BB8DD" },
        ".wp-t-fighting": { "--wp-tc": "#F07A00" },
        ".wp-t-poison": { "--wp-tc": "#9141CB" },
        ".wp-t-ground": { "--wp-tc": "#915121" },
        ".wp-t-flying": { "--wp-tc": "#5F9FE0" },
        ".wp-t-psychic": { "--wp-tc": "#EF4179" },
        ".wp-t-bug": { "--wp-tc": "#91A119" },
        ".wp-t-rock": { "--wp-tc": "#A39A6B" },
        ".wp-t-ghost": { "--wp-tc": "#704170" },
        ".wp-t-dragon": { "--wp-tc": "#5060E1" },
        ".wp-t-dark": { "--wp-tc": "#624D4E" },
        ".wp-t-steel": { "--wp-tc": "#4F93AC" },
        ".wp-t-fairy": { "--wp-tc": "#E061E0" },
        ".wp-t-item": { "--wp-tc": "#B08A5A" },
      })

      // The «Chicle» component classes, ported from the design stylesheet.
      addComponents(WP_COMPONENTS)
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
        { ".gb-app": { "--g": "#F3F0E6", "--p": "#FFFDF7", "--i": "#1A1814", "--m": "#57523F", "--h": "#CFC8B4", "--h2": "#E4DECB", "--hv": "#E9E4D4", "--ok": "#1D6B47", "--bad": "#A8322E", "--pend": "#855608", "--live": "#2B5599", "--gold": "#7D6220", "--neu": "#57523F", "--dep-seguridad": "#2B5599", "--dep-justicia": "#862F4E", "--dep-urbanismo": "#9A4E27", "--dep-hacienda": "#1D6B47", "--dep-poblacion": "#476579", "--serif": "'Newsreader',Georgia,serif", "--sans": "'Public Sans',system-ui,sans-serif", "--mono": "'IBM Plex Mono',ui-monospace,monospace", "--pad": "28px", "--rowy": "13px", containerName: "gb", position: "relative" } },
        { ".gb-canvas": { background: "var(--g)", color: "var(--i)", font: "14px/1.4 var(--sans)" } },
        { ".gb-screen": { containerType: "size", height: "100vh", minHeight: "400px", display: "flex", flexDirection: "column", overflow: "hidden" } },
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
        { ".gb-app .areas a": { padding: "9px 2px", borderBottom: "3px solid transparent", color: "var(--m)", textDecoration: "none" } },
        { ".gb-app .areas a:hover": { color: "var(--i)" } },
        { ".gb-app .areas a[aria-current]": { borderColor: "var(--ok)", fontWeight: "700", color: "var(--i)" } },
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
        { ".gb-app .nv": { display: "flex", alignItems: "center", gap: "10px", height: "40px", padding: "0 8px!important", borderRadius: "2px", fontSize: "15px", width: "100%", color: "inherit", textDecoration: "none" } },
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
        { ".gb-app .menu button": { minHeight: "38px", padding: "8px 14px", fontWeight: "600", textAlign: "left", borderBottom: "1px solid var(--h2)" } },
        { ".gb-app .menu button .why": { fontWeight: "400", fontSize: "12.5px", marginTop: "2px" } },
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
        { ".gb-app .adm-chart": {"display":"flex","alignItems":"flex-end","gap":"3px","height":"130px","marginTop":"12px","borderBottom":"1px solid var(--i)","paddingTop":"6px"} },
        { ".gb-app .adm-chart>span": {"flex":"1","minHeight":"3px","minWidth":"0"} },
        { ".gb-app .adm-bar-ok, .gb-app .meter>span.adm-bar-ok": {"background":"var(--i)"} },
        { ".gb-app .adm-bar-warn, .gb-app .meter>span.adm-bar-warn": {"background":"repeating-linear-gradient(135deg,var(--pend) 0 4px,var(--p) 4px 8px)","border":"1px solid var(--pend)"} },
        { ".gb-app .adm-bar-bad, .gb-app .meter>span.adm-bar-bad": {"background":"var(--bad)"} },
        { ".gb-app .adm-key": {"display":"inline-block","width":"12px","height":"12px","border":"1px solid var(--i)","marginRight":"6px","verticalAlign":"-1px"} },
        { ".gb-app .adm-legend": {"display":"flex","gap":"16px","flexWrap":"wrap"} },
        { ".gb-app .adm-mcgrid": {"display":"grid","gridTemplateColumns":"repeat(auto-fill, minmax(36px, 1fr))","gap":"4px"} },
        { ".gb-app .adm-mcsw": {"height":"32px","border":"1px solid rgba(0,0,0,.25)","textAlign":"center","background":"var(--sw)","color":"#fff"} },
        { ".gb-app .adm-mcsw[data-light]": {"color":"#000"} },
        { ".gb-app .adm-game": {"containerType":"inline-size","position":"relative","aspectRatio":"16/9","width":"100%","overflow":"hidden","border":"2px solid var(--i)","background":"linear-gradient(#A9CBD6 0 56%,#6E9A56 56% 78%,#5C8247 78% 100%)","color":"#fff","textShadow":"1px 1px 0 var(--i)"} },
        { ".gb-app .adm-gchat": {"position":"absolute","left":"3%","bottom":"13%","maxWidth":"72%","background":"rgba(26,24,20,.7)","padding":"1.2% 2%","fontSize":"3.1cqw","lineHeight":"1.35","overflowWrap":"anywhere"} },
        { ".gb-app .adm-ghot": {"position":"absolute","right":"3%","bottom":"3%","display":"flex","gap":"3px"} },
        { ".gb-app .adm-ghot span": {"width":"4.4cqw","height":"4.4cqw","border":"1px solid #fff","background":"rgba(26,24,20,.45)"} },
        { ".gb-app .adm-tile": {"width":"36px","height":"36px","display":"grid","placeItems":"center","border":"1px solid var(--i)","background":"var(--p)","font":"600 15px var(--serif)","flex":"none"} },
        { ".gb-app .adm-notif": {"display":"flex","gap":"12px","alignItems":"flex-start","padding":"12px 14px","background":"var(--g)","border":"1px solid var(--h)"} },
        { ".gb-app .adm-jhead": {"padding":"18px 40px 0","flex":"none"} },
        { "@container gb (max-height:560px)": { ".gb-app .adm-chart": {"height":"90px"} } },
        { "@container gb (max-height:560px)": { ".gb-app .adm-jhead": {"padding":"10px 22px 0"} } },
        { "@container gb (max-height:560px)": { ".gb-app .adm-jhead .h64": {"width":"40px","height":"40px"} } },
        { "@container gb (max-height:560px)": { ".gb-app .adm-jhead .facts": {"padding":"6px 0"} } },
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
        { "@container gb (max-height:560px)": { ".gb-app .areas a": { padding: "6px 2px" } } },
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
        { "@container gb (max-width:720px)": { ".gb-app .areas a": { padding: "6px 2px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .areas+.srch": { marginLeft: "auto" } } },
        { "@container gb (max-width:720px)": { ".gb-app .bell": { width: "44px", height: "44px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .notif": { top: "60px", left: "0", right: "0", width: "auto", maxWidth: "none", borderWidth: "1px 0" } } },
        { "@container gb (max-width:720px)": { ".gb-app .body": { flexDirection: "column-reverse" } } },
        { "@container gb (max-width:720px)": { ".gb-app .sum": { width: "auto", flexDirection: "row", alignItems: "stretch", padding: "4px 6px", gap: "2px", borderRight: "0", borderTop: "1px solid var(--i)", overflowX: "auto", scrollbarWidth: "none", background: "var(--g)" } } },
        { "@container gb (max-width:720px)": { ".gb-app .sum .kick, .gb-app .sum .foot, .gb-app .nv .n": { display: "none" } } },
        { "@container gb (max-width:720px)": { ".gb-app .nv": { flexDirection: "column", justifyContent: "center", gap: "2px", width: "auto", minWidth: "64px", height: "52px", padding: "0 6px!important", fontSize: "11px" } } },
        { "@container gb (max-width:720px)": { ".gb-app .nv .lb": { display: "block", whiteSpace: "nowrap" } } },
        // In-game the Catastro map takes the whole pane and the plot ficha slides over from the right (the Mapa tab wraps its split in .gb-slide).
        { "@container gb (max-height:560px)": { ".gb-app .gb-slide .split": { position: "relative" } } },
        { "@container gb (max-height:560px)": { ".gb-app .gb-slide .lst": { width: "100%", borderRight: "0" } } },
        { "@container gb (max-height:560px)": { ".gb-app .gb-slide .det": { position: "absolute", top: "0", right: "0", bottom: "0", width: "340px", maxWidth: "100%", zIndex: "2", borderLeft: "2px solid var(--i)", boxShadow: "-5px 0 0 rgba(26,24,20,.12)", transition: "transform .18s ease, visibility .18s" } } },
        { "@container gb (max-height:560px)": { ".gb-app .gb-slide .split:not(.open) .det": { transform: "translateX(100%)", visibility: "hidden" } } },
        { "@container gb (max-height:560px)": { ".gb-app .gb-slide .back": { display: "inline-flex!important", marginBottom: "10px" } } },
        { "@media (prefers-reduced-motion: reduce)": { ".gb-app .gb-slide .det": { transition: "none" } } },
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
    // PULL&BEWEAR — «Etiqueta» (SmartRotom). Scope root `.pb-app`: a garment label — black ink on white,
    // condensed capitals, hang tags; the clothes are the only colour and `--pb-acc` is the running
    // collection's (set inline per collection). Ported from the approved canvas
    // (.sdd/staging-pullbewear/design/canvas/pb.css), scoped under `.pb-app`; nothing global. Light and
    // dark come from the platform picker (`data-theme`), never an in-app toggle. `.pb-app` is a size
    // container named `pb`, so the window variants are container queries on it, never `theme.screens`
    // (a raw height/media screen kills every min-[]/max-[] variant in the app). Keyframes live in
    // styles/animations.css.
    plugin(
      ({ addBase, addComponents, addVariant }) => {
        addVariant("pbq-short", "@container pb (max-height: 500px)")
        addVariant("pbq-narrow", "@container pb (max-width: 780px)")
        addVariant("pbq-phone", "@container pb (max-width: 480px)")
        const ink = "var(--pb-ink)"
        const dim = "var(--pb-dim)"
        const inv = "var(--pb-inv)"
        const line = "var(--pb-line)"
        const soft = "var(--pb-soft)"
        const paper = "var(--pb-paper)"
        const fd = "var(--pb-fd)"
        const fm = "var(--pb-fm)"
        const ins = (w: string, c: string) => `inset 0 0 0 ${w} ${c}`
        addBase({
          ".pb-app": {
            "--pb-bg": "#F1F1EE", "--pb-paper": "#FFFFFF", "--pb-soft": "#E7E7E3", "--pb-line": "#CDCDC8",
            "--pb-ink": "#111111", "--pb-dim": "#5C5C58", "--pb-inv": "#FFFFFF", "--pb-acc": "#2447D6",
            "--pb-accink": "#FFFFFF", "--pb-ok": "#17663A", "--pb-warn": "#7A4A00", "--pb-bad": "#B3261E",
            "--pb-pic": "#E9E9E5", "--pb-scrim": "rgba(17,17,17,.5)",
            "--pb-fd": '"Barlow Condensed","Arial Narrow",Arial,sans-serif',
            "--pb-fb": 'Barlow,"Helvetica Neue",Arial,sans-serif',
            "--pb-fm": '"JetBrains Mono",ui-monospace,Consolas,monospace',
            containerType: "size",
            containerName: "pb",
            position: "relative",
            colorScheme: "light",
          },
          '.pb-app[data-theme="dark"]': {
            "--pb-bg": "#0D0D0D", "--pb-paper": "#181818", "--pb-soft": "#262626", "--pb-line": "#3D3D3A",
            "--pb-ink": "#F3F3EF", "--pb-dim": "#A8A8A3", "--pb-inv": "#111111", "--pb-acc": "#93A8FF",
            "--pb-accink": "#111111", "--pb-ok": "#7BD39A", "--pb-warn": "#F0C060", "--pb-bad": "#FF8A7C",
            "--pb-pic": "#2E2E2E", "--pb-scrim": "rgba(0,0,0,.68)",
            colorScheme: "dark",
          },
          ":where(.pb-app) *": { boxSizing: "border-box" },
          ":where(.pb-app) :is(h1,h2,h3,p,dl,dd,dt,ul,ol)": { margin: "0", padding: "0" },
          ":where(.pb-app) :is(ul,ol)": { listStyle: "none" },
          ":where(.pb-app) :is(button,input,select,textarea)": { font: "inherit", color: "inherit" },
          ":where(.pb-app) button": { cursor: "pointer", background: "none", border: "0", padding: "0", borderRadius: "0", textAlign: "left" },
          ".pb-app :focus-visible": { outline: `3px solid ${ink}`, outlineOffset: "2px" },
          ".pb-app button:disabled": { cursor: "not-allowed" },
        })
        addComponents([
          { ".pb-app .pb-ic": { width: "20px", height: "20px", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", flex: "none" } },
          { ".pb-app .pb-vh": { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" } },
          { ".pb-sp": { flex: "1" } },
          { ".pb-dim": { color: dim } },
          { ".pb-mono": { font: `500 11px/1.3 ${fm}`, letterSpacing: ".02em", textTransform: "uppercase", color: dim } },
          { ".pb-h1": { font: `700 30px/1 ${fd}`, textTransform: "uppercase", letterSpacing: ".01em" } },
          { ".pb-h2": { font: `700 20px/1.1 ${fd}`, textTransform: "uppercase", letterSpacing: ".02em" } },
          { ".pb-mark": { width: "30px", height: "30px", flex: "none", color: ink } },
          { ".pb-mark .pb-mp": { fill: paper } },
          // top bar
          { ".pb-top": { height: "56px", flex: "none", display: "flex", alignItems: "center", gap: "14px", padding: "0 20px", background: paper, borderBottom: `2px solid ${ink}` } },
          { ".pb-brand": { display: "flex", alignItems: "center", gap: "8px", height: "40px", font: `700 24px/1 ${fd}`, textTransform: "uppercase", letterSpacing: ".02em", whiteSpace: "nowrap" } },
          { ".pb-nav": { display: "flex", gap: "4px", alignSelf: "stretch" } },
          { ".pb-nav a": { padding: "0 12px", font: `600 16px/1 ${fd}`, textTransform: "uppercase", letterSpacing: ".05em", display: "flex", alignItems: "center", gap: "6px", borderBottom: "4px solid transparent", borderTop: "4px solid transparent", color: dim, textDecoration: "none" } },
          { ".pb-nav a:hover": { color: ink } },
          { ".pb-nav a.on": { color: ink, borderBottomColor: ink } },
          { ".pb-count": { minWidth: "18px", height: "18px", padding: "0 5px", background: ink, color: inv, font: `700 11px/1 ${fm}`, display: "inline-flex", alignItems: "center", justifyContent: "center" } },
          { ".pb-search": { flex: "1", minWidth: "110px", maxWidth: "280px", height: "40px", display: "flex", alignItems: "center", gap: "8px", borderBottom: `2px solid ${line}`, marginLeft: "auto" } },
          { ".pb-search:focus-within": { borderColor: ink } },
          { ".pb-search input": { flex: "1", minWidth: "0", border: "0", background: "transparent", outline: "0", height: "100%" } },
          { ".pb-search input::placeholder": { color: dim, opacity: "1" } },
          { ".pb-search input:focus-visible": { outline: "0" } },
          { ".pb-search input::-webkit-search-cancel-button": { filter: "grayscale(1)" } },
          { ".pb-ib": { width: "40px", height: "40px", display: "inline-flex", alignItems: "center", justifyContent: "center", position: "relative", flex: "none" } },
          { ".pb-ib:hover": { background: soft } },
          { ".pb-ib.sm": { width: "32px", height: "32px" } },
          { ".pb-ib:disabled": { opacity: ".4" } },
          { ".pb-ib .pb-count": { position: "absolute", top: "-5px", right: "-7px", zIndex: "1" } },
          { ".pb-ib.on": { background: ink, color: inv } },
          { ".pb-ib.on .pb-ic": { fill: "currentColor" } },
          { ".pb-ib.on .pb-count": { background: inv, color: ink, boxShadow: ins("1px", ink) } },
          { ".pb-heart": { position: "absolute", right: "4px", top: "4px", zIndex: "2", background: paper, boxShadow: ins("1.5px", ink) } },
          { ".pb-saldo": { display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: "1.15", paddingLeft: "14px", borderLeft: `1px dashed ${ink}`, textDecoration: "none" } },
          { ".pb-saldo b": { font: `700 15px/1.2 ${fm}`, whiteSpace: "nowrap" } },
          { ".pb-banner": { flex: "none", display: "flex", alignItems: "center", gap: "10px", padding: "8px 20px", background: ink, color: inv, fontSize: "13px" } },
          { ".pb-banner > span": { flex: "1" } },
          { ".pb-banner .pb-btn": { borderColor: inv, color: inv } },
          { ".pb-banner.soft": { background: soft, color: ink, borderBottom: `1px dashed ${ink}` } },
          { ".pb-banner.soft .pb-btn": { borderColor: ink, color: ink } },
          // buttons
          { ".pb-btn": { height: "40px", padding: "0 16px", border: `2px solid ${ink}`, font: `600 15px/1 ${fd}`, textTransform: "uppercase", letterSpacing: ".06em", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", whiteSpace: "nowrap", textDecoration: "none", color: ink } },
          { ".pb-btn:hover": { background: soft } },
          { ".pb-btn.pri": { background: ink, color: inv } },
          { ".pb-btn.pri:hover": { opacity: ".86", background: ink } },
          { ".pb-btn.sm": { height: "32px", padding: "0 10px", fontSize: "13px" } },
          { ".pb-btn:disabled": { opacity: ".45" } },
          { ".pb-btn.pri:disabled": { opacity: "1", background: line, borderColor: line, color: dim } },
          { ".pb-link": { display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: "600", textDecoration: "underline", textUnderlineOffset: "3px", minHeight: "32px" } },
          { ".pb-link:hover": { textDecorationThickness: "2px" } },
          { ".pb-why": { color: "var(--pb-bad)", fontSize: "13px", fontWeight: "600" } },
          { ".pb-okt": { color: "var(--pb-ok)", fontWeight: "600" } },
          // body
          { ".pb-body": { flex: "1", minHeight: "0", display: "flex", position: "relative" } },
          { ".pb-scroll": { flex: "1", minWidth: "0", overflow: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" } },
          { ".pb-head": { display: "flex", alignItems: "flex-end", gap: "16px", flexWrap: "wrap" } },
          { ".pb-head p": { color: dim, maxWidth: "60ch" } },
          { ".pb-pic": { position: "relative", overflow: "hidden", background: "var(--pb-pic)" } },
          { ".pb-pic img": { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain" } },
          // collection band
          { ".pb-band": { display: "flex", alignItems: "stretch", background: paper, border: `2px solid ${ink}`, minHeight: "150px", flex: "none" } },
          { ".pb-band-t": { flex: "1", padding: "16px 20px", display: "flex", flexDirection: "column", gap: "6px", justifyContent: "center", alignItems: "flex-start" } },
          { ".pb-band-t h2": { font: `700 40px/.95 ${fd}`, textTransform: "uppercase", letterSpacing: ".01em" } },
          { ".pb-band-a": { width: "120px", flex: "none", borderLeft: `1px dashed ${ink}`, background: "var(--pb-acc)", color: "var(--pb-accink)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px" } },
          { ".pb-band-a b": { font: `700 56px/1 ${fd}` } },
          { ".pb-band-a span": { font: `500 11px/1.3 ${fm}`, letterSpacing: ".02em", textTransform: "uppercase" } },
          { ".pb-flag": { display: "inline-flex", alignItems: "center", height: "20px", padding: "0 6px", background: "var(--pb-acc)", color: "var(--pb-accink)", font: `700 11px/1 ${fm}`, letterSpacing: ".04em", textTransform: "uppercase", whiteSpace: "nowrap" } },
          { ".pb-flag.ink": { background: ink, color: inv } },
          { ".pb-flag.line": { background: "transparent", color: ink, boxShadow: ins("1.5px", ink) } },
          { ".pb-row": { display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" } },
          { ".pb-row:empty": { display: "none" } },
          // tools
          { ".pb-tools": { display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", flex: "none" } },
          { ".pb-chips": { display: "flex", gap: "6px", flexWrap: "wrap" } },
          { ".pb-chip": { height: "32px", padding: "0 12px", boxShadow: ins("1.5px", line), font: `600 14px/1 ${fd}`, textTransform: "uppercase", letterSpacing: ".06em", background: paper, whiteSpace: "nowrap" } },
          { ".pb-chip:hover": { boxShadow: ins("1.5px", ink) } },
          { ".pb-chip.on": { background: ink, color: inv, boxShadow: "none" } },
          { ".pb-select": { height: "32px", padding: "0 28px 0 10px", border: "0", boxShadow: ins("1.5px", line), background: paper, borderRadius: "0", fontWeight: "600" } },
          // grid + card
          { ".pb-grid": { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(172px,1fr))", gap: "12px" } },
          { ".pb-card": { position: "relative", background: paper, boxShadow: ins("1px", line), display: "flex", flexDirection: "column" } },
          { ".pb-card:hover": { boxShadow: ins("2px", ink) } },
          { ".pb-hit": { position: "absolute", inset: "0", zIndex: "1" } },
          { ".pb-card .pb-pic": { aspectRatio: "1/1", margin: "1px 1px 0" } },
          { ".pb-card:hover .pb-pic": { margin: "3px 3px 0" } },
          { ".pb-card .pb-flag": { position: "absolute", left: "8px", top: "8px", zIndex: "2" } },
          { ".pb-card-b": { padding: "10px", display: "flex", flexDirection: "column", gap: "2px", borderTop: `1px dashed ${ink}`, flex: "1" } },
          { ".pb-name": { font: `700 18px/1.1 ${fd}`, textTransform: "uppercase", letterSpacing: ".02em" } },
          { ".pb-card-f": { display: "flex", alignItems: "center", gap: "6px", marginTop: "8px", minHeight: "32px" } },
          { ".pb-add": { zIndex: "2", boxShadow: ins("1.5px", ink) } },
          { ".pb-add:hover": { background: ink, color: inv } },
          { ".pb-tag": { position: "relative", display: "inline-flex", alignItems: "center", height: "26px", padding: "0 9px 0 20px", background: ink, color: inv, font: `700 13px/1 ${fm}`, whiteSpace: "nowrap", clipPath: "polygon(9px 0,100% 0,100% 100%,9px 100%,0 50%)" } },
          { ".pb-tag::before": { content: '""', position: "absolute", left: "9px", top: "50%", width: "5px", height: "5px", marginTop: "-2.5px", borderRadius: "50%", background: inv } },
          { ".pb-tag.lg": { height: "34px", fontSize: "17px", padding: "0 12px 0 24px" } },
          { ".pb-own": { display: "inline-flex", alignItems: "center", gap: "4px", height: "26px", padding: "0 8px", boxShadow: ins("1.5px", ink), font: `700 12px/1 ${fm}`, letterSpacing: ".06em" } },
          { ".pb-own .pb-ic": { width: "14px", height: "14px", strokeWidth: "3" } },
          { ".pb-incesta": { display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: "600", color: "var(--pb-ok)", marginTop: "4px" } },
          { ".pb-incesta .pb-ic": { width: "14px", height: "14px", strokeWidth: "3" } },
          { ".pb-stack": { position: "absolute", inset: "0", display: "grid", gridTemplateColumns: "1fr 1fr", alignContent: "center" } },
          { ".pb-stack-c": { position: "relative", aspectRatio: "1/1" } },
          { ".pb-stack-c:last-child:nth-child(odd)": { gridColumn: "1 / -1", width: "50%", justifySelf: "center" } },
          { ".pb-was": { font: `500 12px/1 ${fm}`, color: dim, textDecorationThickness: "1.5px" } },
          { ".pb-li-p": { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "2px" } },
          // skeleton, empty, note
          { ".pb-sk": { display: "block", background: soft, animation: "pb-sk 1.2s ease-in-out infinite alternate" } },
          { ".pb-skc": { background: paper, boxShadow: ins("1px", line), paddingBottom: "12px" } },
          { ".pb-empty": { margin: "auto", padding: "24px", maxWidth: "420px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "10px" } },
          { ".pb-empty .pb-mark": { width: "64px", height: "64px" } },
          { ".pb-empty h2": { font: `700 24px/1.05 ${fd}`, textTransform: "uppercase" } },
          { ".pb-empty p": { color: dim } },
          { ".pb-note": { display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", background: paper, border: `1px dashed ${ink}`, fontSize: "13px", flex: "none" } },
          { ".pb-note > span": { flex: "1" } },
          // side panel
          { ".pb-panel": { width: "392px", flex: "none", borderLeft: `2px solid ${ink}`, background: paper, display: "flex", flexDirection: "column", minHeight: "0", position: "relative", zIndex: "3" } },
          { ".pb-panel-h": { display: "flex", alignItems: "center", gap: "8px", padding: "8px 8px 8px 16px", flex: "none" } },
          { ".pb-panel-s": { flex: "1", minHeight: "0", overflow: "auto", padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: "12px" } },
          { ".pb-panel-f": { flex: "none", padding: "12px 16px", borderTop: `2px solid ${ink}`, display: "flex", flexDirection: "column", gap: "8px" } },
          { ".pb-panel .pb-pic": { height: "250px", flex: "none" } },
          { ".pb-pv": { display: "flex", flexDirection: "column", gap: "12px" } },
          { ".pb-pv-t": { display: "flex", flexDirection: "column", gap: "8px", minWidth: "0" } },
          { ".pb-title": { font: `700 32px/.98 ${fd}`, textTransform: "uppercase", letterSpacing: ".01em" } },
          { ".pb-dl": { display: "grid", gridTemplateColumns: "auto 1fr", gap: "5px 14px", padding: "10px 12px", border: `1px dashed ${ink}`, fontSize: "13px" } },
          { ".pb-dl dt": { font: `500 11px/1.5 ${fm}`, textTransform: "uppercase", color: dim } },
          { ".pb-dl dd": { fontWeight: "600" } },
          { ".pb-spinr": { width: "16px", height: "16px", border: `2.5px solid ${line}`, borderTopColor: ink, borderRadius: "50%", animation: "pb-rot .8s linear infinite", flex: "none" } },
          { ".pb-list": { display: "flex", flexDirection: "column" } },
          { ".pb-li": { display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderTop: `1px dashed ${line}`, position: "relative" } },
          { ".pb-li:first-child": { borderTop: "0" } },
          { ".pb-li-t": { flex: "1", minWidth: "0", display: "flex", flexDirection: "column" } },
          { ".pb-li-t b": { font: `700 16px/1.15 ${fd}`, textTransform: "uppercase", letterSpacing: ".02em" } },
          { ".pb-li-t small": { fontSize: "12px", color: dim } },
          { ".pb-thumb": { width: "52px", height: "52px", flex: "none", position: "relative", overflow: "hidden", background: "var(--pb-pic)" } },
          { ".pb-thumb img": { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain" } },
          { ".pb-sumrow": { display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "13px" } },
          { ".pb-sumrow b": { fontFamily: fm, fontWeight: "700" } },
          { ".pb-sumrow.big": { font: `700 20px/1.1 ${fd}`, textTransform: "uppercase", paddingTop: "8px", borderTop: `2px solid ${ink}` } },
          { ".pb-sumrow.big b": { fontSize: "18px" } },
          { ".pb-sec": { display: "flex", alignItems: "center", gap: "10px", font: `700 18px/1 ${fd}`, textTransform: "uppercase", letterSpacing: ".06em" } },
          { ".pb-sec::after": { content: '""', flex: "1", borderTop: `1px dashed ${ink}` } },
          { ".pb-st": { font: `700 11px/1 ${fm}`, letterSpacing: ".04em", textTransform: "uppercase", display: "inline-flex", alignItems: "center", gap: "4px", color: dim } },
          { ".pb-st.wait": { color: "var(--pb-warn)" } },
          // recogida
          { ".pb-rec": { display: "flex", gap: "20px", alignItems: "flex-start", flexWrap: "wrap" } },
          { ".pb-rec-l": { flex: "999 1 420px", minWidth: "0", background: paper, boxShadow: ins("1px", line), padding: "4px 14px" } },
          { ".pb-rec-r": { flex: "1 1 280px", display: "flex", flexDirection: "column", gap: "12px", padding: "14px", background: paper, border: `2px solid ${ink}` } },
          { ".pb-steps": { display: "flex", flexDirection: "column", gap: "8px", counterReset: "s" } },
          { ".pb-steps li": { display: "flex", gap: "10px", fontSize: "13px" } },
          { ".pb-steps li::before": { counterIncrement: "s", content: "counter(s)", flex: "none", width: "22px", height: "22px", background: ink, color: inv, font: `700 12px/22px ${fm}`, textAlign: "center" } },
          // overlays
          { ".pb-over": { position: "absolute", inset: "0", zIndex: "10", display: "flex", justifyContent: "flex-end" } },
          { ".pb-scrim": { position: "absolute", inset: "0", background: "var(--pb-scrim)" } },
          { ".pb-sheet": { position: "relative", width: "420px", maxWidth: "100%", height: "100%", background: paper, borderLeft: `2px solid ${ink}`, display: "flex", flexDirection: "column", animation: "pb-sheet-in .2s ease-out" } },
          { ".pb-sheet-h": { display: "flex", alignItems: "center", gap: "8px", padding: "8px 8px 8px 16px", borderBottom: `2px solid ${ink}`, flex: "none" } },
          { ".pb-sheet-s": { flex: "1", minHeight: "0", overflow: "auto", padding: "8px 16px 16px", display: "flex", flexDirection: "column", gap: "10px" } },
          { ".pb-sheet-f": { flex: "none", padding: "12px 16px", borderTop: `2px solid ${ink}`, display: "flex", flexDirection: "column", gap: "8px" } },
          // gift sheet: a centred dialog over the shop (above the Cesta), the recipient search and the note
          { ".pb-over.mid": { justifyContent: "center", alignItems: "center", padding: "12px", zIndex: "12" } },
          { ".pb-dlg": { position: "relative", width: "440px", maxWidth: "100%", maxHeight: "100%", background: paper, border: `2px solid ${ink}`, display: "flex", flexDirection: "column", animation: "pb-sheet-in .2s ease-out" } },
          { ".pb-dlg-s": { flex: "1", minHeight: "0", overflow: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "8px" } },
          { ".pb-lbl": { font: `500 11px/1.3 ${fm}`, letterSpacing: ".02em", textTransform: "uppercase", color: dim } },
          { ".pb-inp": { width: "100%", height: "44px", padding: "0 12px", border: `2px solid ${line}`, background: paper, borderRadius: "0" } },
          { ".pb-inp:focus": { borderColor: ink, outline: "0" } },
          { ".pb-inp::placeholder": { color: dim, opacity: "1" } },
          { ".pb-ta": { height: "72px", padding: "8px 12px", resize: "none" } },
          { ".pb-cands": { display: "flex", flexDirection: "column", gap: "4px", flex: "none" } },
          { ".pb-dlg-s > *": { flexShrink: "0" } },
          { ".pb-foot": { fontSize: "12px" } },
          { ".pb-cand": { width: "100%", minHeight: "40px", padding: "6px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", boxShadow: ins("1.5px", line) } },
          { ".pb-cand:hover:not(:disabled)": { boxShadow: ins("2px", ink) } },
          { ".pb-cand.on": { background: ink, color: inv, boxShadow: "none" } },
          { ".pb-cand.on .pb-mono": { color: inv } },
          { ".pb-cand:disabled": { opacity: ".6" } },
          { ".pb-gift": { display: "flex", flexDirection: "column", gap: "4px", marginTop: "6px", padding: "6px 10px", background: "var(--pb-bg)", borderLeft: `3px solid ${ink}`, fontSize: "13px" } },
          { ".pb-gift .pb-row": { gap: "14px" } },
          { ".pb-quote": { padding: "6px 10px", background: "var(--pb-bg)", borderLeft: `3px solid ${ink}`, fontSize: "13px", marginTop: "4px" } },
          // ticket
          { ".pb-ticket": { background: "var(--pb-bg)", padding: "16px", display: "flex", flexDirection: "column", gap: "8px", fontFamily: fm, fontSize: "12px", border: `1px dashed ${ink}` } },
          { ".pb-ticket h3": { font: `700 26px/1 ${fd}`, textTransform: "uppercase", textAlign: "center" } },
          { ".pb-ticket .pb-sumrow": { fontSize: "12px" } },
          { ".pb-ticket hr": { border: "0", borderTop: `1px dashed ${ink}`, margin: "2px 0", width: "100%" } },
          { ".pb-bars": { height: "44px", background: `repeating-linear-gradient(90deg,${ink} 0 2px,transparent 2px 3px,${ink} 3px 4px,transparent 4px 7px,${ink} 7px 10px,transparent 10px 12px,${ink} 12px 13px,transparent 13px 17px)` } },
          { ".pb-toast": { position: "absolute", left: "50%", bottom: "20px", transform: "translateX(-50%)", zIndex: "20", display: "flex", alignItems: "center", gap: "8px", padding: "10px 14px", background: ink, color: inv, fontWeight: "600", fontSize: "13px", maxWidth: "calc(100% - 24px)", animation: "pb-toast .2s ease-out" } },
          // Armario: one section per slot, side by side until the row is full
          { ".pb-wardrobe": { display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "20px 16px" } },
          { ".pb-wardrobe > section": { maxWidth: "100%" } },
          { ".pb-wardrobe .pb-grid": { display: "flex", flexWrap: "wrap", gap: "12px" } },
          { ".pb-wardrobe .pb-card": { width: "172px", flex: "none" } },
          // bottom nav (narrow)
          { ".pb-bot": { display: "none", flex: "none", background: paper, borderTop: `2px solid ${ink}` } },
          { ".pb-bot a": { flex: "1", height: "56px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2px", font: `600 12px/1 ${fd}`, textTransform: "uppercase", letterSpacing: ".06em", color: dim, position: "relative", borderTop: "4px solid transparent", textDecoration: "none" } },
          { ".pb-bot a.on": { color: ink, borderTopColor: ink } },
          { ".pb-bot .pb-count": { position: "absolute", top: "4px", left: "calc(50% + 6px)" } },
          // 3D viewer (garment panel + Probador): the canvas is made by the component; the rest is overlay
          { ".pb-vw": { position: "absolute", inset: "0" } },
          { ".pb-vw-c": { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block", touchAction: "pan-y", cursor: "grab" } },
          { ".pb-vtag": { position: "absolute", left: "8px", top: "8px", zIndex: "2", padding: "3px 6px", background: paper, color: ink, boxShadow: ins("1.5px", ink) } },
          { ".pb-vctl": { position: "absolute", right: "8px", bottom: "8px", zIndex: "2", display: "flex", gap: "4px" } },
          { ".pb-vctl .pb-ib": { background: paper, boxShadow: ins("2px", ink) } },
          { ".pb-vctl .pb-ib:hover": { background: soft } },
          { ".pb-vnote": { position: "absolute", left: "8px", right: "8px", bottom: "8px", zIndex: "2", display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px", background: paper, boxShadow: ins("1.5px", ink), fontSize: "13px", fontWeight: "600" } },
          { ".pb-vnote > span:not(.pb-spinr, .pb-ic)": { flex: "1", minWidth: "0" } },
          { ".pb-vctl ~ .pb-vnote": { right: "92px" } },
          // Probador: figure + slot rows side by side, footer across the bottom
          { ".pb-pro": { flex: "1", minWidth: "0", minHeight: "0", display: "flex", flexDirection: "column" } },
          { ".pb-pro-main": { flex: "1", minHeight: "0", display: "flex" } },
          { ".pb-pro-fig": { flex: "1", minWidth: "0", position: "relative", background: "var(--pb-pic)", overflow: "hidden" } },
          { ".pb-pro-ph": { position: "absolute", inset: "0", display: "grid", placeItems: "center", color: dim } },
          { ".pb-pro-ph .pb-ic": { width: "56px", height: "56px", strokeWidth: "1.5" } },
          { ".pb-pro-side": { width: "clamp(380px, 48%, 620px)", flex: "none", borderLeft: `2px solid ${ink}`, background: paper, display: "flex", flexDirection: "column", minHeight: "0" } },
          { ".pb-pro-bar": { flex: "none", display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px", padding: "12px 16px 4px" } },
          { ".pb-pro-bar .pb-note": { flex: "1 1 220px" } },
          { ".pb-pro-slots": { flex: "1", minHeight: "0", overflow: "auto", padding: "4px 16px 16px", display: "flex", flexDirection: "column", gap: "14px" } },
          { ".pb-slot": { display: "flex", flexDirection: "column", gap: "8px", flex: "none" } },
          { ".pb-slot-h small": { font: "500 13px/1.2 var(--pb-fb)", textTransform: "none", letterSpacing: "0", color: dim } },
          { ".pb-strip": { display: "flex", gap: "8px", overflowX: "auto", padding: "3px 3px 6px" } },
          { ".pb-tile": { width: "92px", flex: "none", display: "flex", flexDirection: "column", gap: "2px", background: paper, boxShadow: ins("1px", line), paddingBottom: "6px", textAlign: "left" } },
          { ".pb-tile:hover": { boxShadow: ins("2px", ink) } },
          { ".pb-tile.on": { boxShadow: ins("3px", ink) } },
          { ".pb-tile.on b": { textDecoration: "underline", textUnderlineOffset: "2px" } },
          { ".pb-tile-p": { display: "block", aspectRatio: "1/1", margin: "1px 1px 0" } },
          { ".pb-tile-none": { display: "grid", placeItems: "center", color: dim } },
          { ".pb-tile b": { font: `700 13px/1.1 ${fd}`, textTransform: "uppercase", letterSpacing: ".02em", padding: "4px 6px 0", minHeight: "3.3em" } },
          { ".pb-tile-s": { padding: "0 6px", color: ink, fontWeight: "700" } },
          { ".pb-pro-foot": { flex: "none", minHeight: "64px", display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap", padding: "8px 20px", background: paper, borderTop: `2px solid ${ink}` } },
          { ".pb-pro-foot .pb-note": { flex: "1 1 280px" } },
          { ".pb-stats": { display: "flex", gap: "20px" } },
          { ".pb-stats dt": { font: `500 11px/1.3 ${fm}`, letterSpacing: ".02em", textTransform: "uppercase", color: dim } },
          { ".pb-stats dd": { font: `700 24px/1 ${fd}` } },
          // in-game window: 854 x 432
          { "@container pb (max-height: 500px)": {
            ".pb-top": { height: "44px", gap: "10px", padding: "0 12px" },
            ".pb-brand": { fontSize: "19px", height: "36px" },
            ".pb-mark": { width: "24px", height: "24px" },
            ".pb-nav a": { padding: "0 8px", fontSize: "14px" },
            ".pb-search": { height: "32px", maxWidth: "150px" },
            ".pb-ib": { width: "36px", height: "36px" },
            ".pb-saldo small": { display: "none" },
            ".pb-scroll": { padding: "12px", gap: "10px" },
            ".pb-grid": { gridTemplateColumns: "repeat(auto-fill,minmax(128px,1fr))", gap: "8px" },
            ".pb-card .pb-pic": { aspectRatio: "4/3" },
            ".pb-card-set": { gridColumn: "span 2" },
            ".pb-card-set .pb-pic": { aspectRatio: "7/2" },
            ".pb-stack": { gridTemplateColumns: "none", gridAutoFlow: "column", gridAutoColumns: "1fr", alignContent: "stretch" },
            ".pb-stack .pb-stack-c, .pb-stack .pb-stack-c:last-child:nth-child(odd)": { aspectRatio: "auto", gridColumn: "auto", width: "auto", justifySelf: "stretch" },
            ".pb-wardrobe .pb-card": { width: "232px", flexDirection: "row" },
            ".pb-wardrobe .pb-card .pb-pic": { width: "72px", height: "72px", aspectRatio: "auto", flex: "none", margin: "1px 0 1px 1px" },
            ".pb-wardrobe .pb-card-b": { borderTop: "0", borderLeft: `1px dashed ${ink}`, minWidth: "0" },
            ".pb-card-b": { padding: "6px 8px 8px" },
            ".pb-name": { fontSize: "15px" },
            ".pb-card-f": { marginTop: "4px" },
            ".pb-panel": { width: "318px" },
            ".pb-pv": { flexDirection: "row", gap: "10px" },
            ".pb-pv-t": { flex: "1" },
            ".pb-panel .pb-pic": { width: "124px", height: "164px" },
            ".pb-panel-h": { padding: "2px 4px 2px 12px" },
            ".pb-panel-f": { gap: "6px", padding: "8px 12px" },
            ".pb-title": { fontSize: "24px" },
            ".pb-panel-s": { gap: "8px", padding: "0 12px 12px" },
            ".pb-btn": { height: "36px" },
            ".pb-h1": { fontSize: "24px" },
            ".pb-sheet": { width: "360px" },
            ".pb-dlg-s": { padding: "6px 12px 8px", gap: "4px" },
            ".pb-cands": { maxHeight: "68px", overflow: "auto" },
            ".pb-dlg .pb-sheet-f": { padding: "8px 12px", gap: "4px" },
            ".pb-foot": { fontSize: "11px" },
            ".pb-inp": { height: "34px" },
            ".pb-ta": { height: "44px" },
            ".pb-cand": { minHeight: "32px", paddingTop: "2px", paddingBottom: "2px" },
            ".pb-banner": { padding: "5px 12px", fontSize: "12px" },
            ".pb-vtag": { left: "4px", top: "4px", fontSize: "10px", padding: "2px 4px" },
            ".pb-vctl": { right: "4px", bottom: "4px" },
            ".pb-vctl .pb-ib": { width: "32px", height: "32px" },
            ".pb-vnote": { left: "4px", right: "4px", bottom: "4px", padding: "4px 6px", fontSize: "11px", gap: "4px" },
            ".pb-vctl ~ .pb-vnote": { right: "4px", bottom: "40px" },
            ".pb-panel .pb-vnote > span:not(.pb-spinr, .pb-ic)": { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" },
            ".pb-panel .pb-vnote.skin": { justifyContent: "space-between" },
            ".pb-pro-side": { width: "clamp(340px, 52%, 460px)" },
            ".pb-pro-bar": { padding: "4px 12px 0" },
            ".pb-pro-foot .pb-note": { fontSize: "12px", padding: "4px 8px" },
            ".pb-pro-slots": { padding: "2px 12px 10px", gap: "8px" },
            ".pb-tile": { width: "76px" },
            ".pb-tile b": { fontSize: "12px", minHeight: "2.4em" },
            ".pb-pro-foot": { minHeight: "52px", padding: "4px 12px", gap: "10px" },
            ".pb-stats dd": { fontSize: "20px" },
          } },
          // narrow window and phone
          { "@container pb (max-width: 780px)": {
            ".pb-top .pb-nav, .pb-saldo small": { display: "none" },
            ".pb-bot": { display: "flex" },
            ".pb-top": { padding: "0 12px", gap: "8px" },
            ".pb-panel": { position: "absolute", inset: "0", width: "auto", borderLeft: "0" },
            ".pb-band-a": { width: "80px", fontSize: "40px" },
            ".pb-band-t h2": { fontSize: "30px" },
            ".pb-pro-main": { flexDirection: "column" },
            ".pb-pro-fig": { flex: "0 0 min(42%, 320px)" },
            ".pb-pro-side": { width: "auto", flex: "1", borderLeft: "0", borderTop: `2px solid ${ink}` },
          } },
          { "@container pb (max-width: 480px)": {
            ".pb-brand span": { display: "none" },
            ".pb-search": { maxWidth: "none" },
            ".pb-scroll": { padding: "12px" },
            ".pb-grid": { gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "8px" },
            ".pb-btn, .pb-ib": { minHeight: "44px" },
            ".pb-ib": { minWidth: "44px" },
            ".pb-ib.sm": { minWidth: "36px", minHeight: "36px" },
            ".pb-chip, .pb-select": { height: "40px" },
            ".pb-sheet": { width: "100%", borderLeft: "0" },
            ".pb-pv": { flexDirection: "column" },
            ".pb-panel .pb-pic": { width: "auto", height: "230px" },
            ".pb-band": { flexDirection: "column" },
            ".pb-band-a": { width: "auto", height: "56px", borderLeft: "0", borderTop: `1px dashed ${ink}`, flexDirection: "row", gap: "8px" },
            ".pb-toast": { bottom: "68px" },
            ".pb-band-a b": { fontSize: "32px" },
            ".pb-wardrobe > section": { flex: "1 1 100%" },
            ".pb-wardrobe .pb-grid": { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "8px" },
            ".pb-wardrobe .pb-card": { width: "auto" },
          } },
          // in-game window height again, after the width rules: the band folds into a strip (name, last day, days left)
          { "@container pb (max-height: 500px)": {
            ".pb-band": { minHeight: "0", height: "30px", alignItems: "center", flexDirection: "row", overflow: "hidden" },
            ".pb-band-t": { flexDirection: "row", alignItems: "center", flexWrap: "nowrap", gap: "10px", padding: "0 8px", minWidth: "0" },
            ".pb-band-t h2": { fontSize: "16px", lineHeight: "1", order: "-1", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: "0" },
            ".pb-band-t .pb-mono": { whiteSpace: "nowrap" },
            ".pb-band-t .pb-row, .pb-band-a": { display: "none" },
          } },
        ])
      },
      {
        theme: {
          extend: {
            colors: {
              pb: {
                bg: "var(--pb-bg)",
                paper: "var(--pb-paper)",
                soft: "var(--pb-soft)",
                line: "var(--pb-line)",
                ink: "var(--pb-ink)",
                dim: "var(--pb-dim)",
                inv: "var(--pb-inv)",
                acc: "var(--pb-acc)",
                accink: "var(--pb-accink)",
                ok: "var(--pb-ok)",
                warn: "var(--pb-warn)",
                bad: "var(--pb-bad)",
                pic: "var(--pb-pic)",
              },
            },
            fontFamily: {
              pb: ["Barlow", "Helvetica Neue", "Arial", "sans-serif"],
              "pb-display": ["Barlow Condensed", "Arial Narrow", "Arial", "sans-serif"],
              "pb-mono": ["JetBrains Mono", "ui-monospace", "Consolas", "monospace"],
            },
          },
        },
      },
    ),
    // BIDKEA — «Tablero» (SmartRotom). Scope root `.bk-app`: birch plywood, charcoal ink, signal red
    // for prices and actions. Ported from the approved canvas (.sdd/staging-bidkea/design/bk.css), but as
    // a colour namespace + three tiny shared classes, not a stylesheet (no new .css file). Light and
    // dark come from the platform picker (`data-theme`), never an in-app toggle; the vars live on the
    // scope class, so anything portaled through ThemedLayer with scope "bk-app" resolves them too.
    // `.bk-app` is a size container named `bk`: the window variants are container queries on it, never
    // `theme.screens` (a raw height/media screen kills every min-[]/max-[] variant in the app).
    // Keyframes (bk-rot, bk-pulse) live in styles/animations.css.
    plugin(
      ({ addBase, addComponents, addVariant }) => {
        addVariant("bkq-mid", "@container bk (max-width: 1100px)")
        // "Under 760" (spec): exactly 760 wide is not narrow, so the range is exclusive.
        addVariant("bkq-narrow", "@container bk (width < 760px)")
        addVariant("bkq-phone", "@container bk (max-width: 520px)")
        addVariant("bkq-short", "@container bk (max-height: 520px)")
        addBase({
          ".bk-app": {
            "--bk-bg": "#EDE3D0", "--bk-paper": "#FAF5EA", "--bk-board": "#E1D3B8", "--bk-line": "#C6B38F",
            "--bk-ink": "#1E1A15", "--bk-dim": "#5A5042", "--bk-red": "#C2261C", "--bk-redink": "#A81F16",
            "--bk-ok": "#1F6B3A", "--bk-warn": "#7A4E00", "--bk-ply1": "#DCCAA6", "--bk-ply2": "#B4925F",
            "--bk-scrim": "rgba(30,26,21,.5)", "--bk-face": "rgba(0,0,0,.1)",
            containerType: "size",
            containerName: "bk",
            position: "relative",
            colorScheme: "light",
          },
          '.bk-app[data-theme="dark"]': {
            "--bk-bg": "#1B1612", "--bk-paper": "#27201A", "--bk-board": "#352B21", "--bk-line": "#5A4B39",
            "--bk-ink": "#F3EADB", "--bk-dim": "#BDB09A", "--bk-red": "#D8392D", "--bk-redink": "#FF8A7C",
            "--bk-ok": "#7BD39A", "--bk-warn": "#F0C060", "--bk-ply1": "#5A4A36", "--bk-ply2": "#3A2E20",
            "--bk-scrim": "rgba(0,0,0,.65)", "--bk-face": "rgba(0,0,0,.22)",
            colorScheme: "dark",
          },
        })
        addComponents({
          // The plywood stripe: a 6px band under the top bar, and the same grain as a panel's left edge.
          ".bk-ply": {
            height: "6px",
            flex: "none",
            backgroundImage: "repeating-linear-gradient(180deg,var(--bk-ply1) 0 2px,var(--bk-ply2) 2px 3px)",
          },
          ".bk-edge": {
            borderLeft: "6px solid transparent",
            borderImage: "repeating-linear-gradient(90deg,var(--bk-ply1) 0 2px,var(--bk-ply2) 2px 3px) 6",
          },
          // Absolutely positioned and clipped to nothing: readable by assistive tech only.
          ".bk-vh": { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" },
        })
      },
      {
        theme: {
          extend: {
            colors: {
              bk: {
                bg: "var(--bk-bg)",
                paper: "var(--bk-paper)",
                board: "var(--bk-board)",
                line: "var(--bk-line)",
                ink: "var(--bk-ink)",
                dim: "var(--bk-dim)",
                red: "var(--bk-red)",
                redink: "var(--bk-redink)",
                ok: "var(--bk-ok)",
                warn: "var(--bk-warn)",
                ply1: "var(--bk-ply1)",
                ply2: "var(--bk-ply2)",
                scrim: "var(--bk-scrim)",
                face: "var(--bk-face)",
              },
            },
            fontFamily: {
              bk: ["Archivo", "Helvetica Neue", "Arial", "sans-serif"],
              "bk-mono": ["IBM Plex Mono", "ui-monospace", "Consolas", "monospace"],
            },
            animation: {
              "bk-rot": "bk-rot .7s linear infinite",
              "bk-pulse": "bk-pulse 1s ease-in-out infinite alternate",
            },
          },
        },
      },
    ),
  ],
}

export default config