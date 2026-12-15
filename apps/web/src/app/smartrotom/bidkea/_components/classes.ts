/**
 * The canvas's control classes (bk.css `.bk-btn`, `.bk-ib`, `.bk-link`), spelled once as Tailwind
 * strings so every screen draws the same button. Portaled UI (the cesta sheet) uses them too: none
 * of them depends on the `bk` container.
 */

export const FOCUS = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-bk-ink"

const BTN_BASE =
  `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[3px] border-2 font-bold no-underline ` +
  `disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none ${FOCUS}`

/** Outlined ink button, 40 px. */
export const BTN = `${BTN_BASE} h-10 border-bk-ink px-4 text-bk-ink hover:bg-bk-board`

/** The red action button (Pagar, Añadir, Recoger todo, Reintentar). */
export const BTN_PRI = `${BTN_BASE} h-10 border-bk-red bg-bk-red px-4 text-white hover:shadow-[inset_0_0_0_99px_rgba(0,0,0,.12)]`

/** Size modifiers for BTN / BTN_PRI. */
export const LG = "!h-12 !px-5 text-base"
export const SM = "!h-8 !px-2.5 text-[13px]"

/** Borderless text button (Entendido). */
export const GHOST = `${BTN_BASE} h-8 border-transparent px-2.5 text-[13px] text-bk-ink hover:bg-bk-board`

/** Square icon button, 40 px. */
export const IB = `relative inline-flex h-10 w-10 flex-none items-center justify-center rounded-[3px] hover:bg-bk-board disabled:opacity-40 ${FOCUS}`

/** Underlined inline action (Quitar). */
export const LINK = `inline-flex min-h-8 items-center gap-1 font-bold underline underline-offset-[3px] hover:text-bk-redink ${FOCUS}`

/** The ink count bubble; `COUNT_RED` for pieces waiting and the cesta. */
export const COUNT =
  "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[9px] bg-bk-ink px-[5px] text-[11px] font-extrabold leading-none text-bk-paper"
export const COUNT_RED = `${COUNT} !bg-bk-red !text-white`

/** The red price tag. */
export const PRICE = "whitespace-nowrap bg-bk-red px-[7px] py-0.5 text-[15px] font-extrabold tracking-[-.01em] text-white"

/** IBM Plex Mono small print (codes, counts, sizes). */
export const MONO = "font-bk-mono text-xs font-medium tracking-normal text-bk-dim"

/** The piece grid (Catálogo, Guardados): 176 px columns, 150 at in-game height, two on a phone. */
export const GRID =
  "grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-3 bkq-short:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] bkq-short:gap-2 bkq-phone:!grid-cols-2 bkq-phone:gap-2"

/** A section heading row (bk.css `.bk-head`): the title, then its one-line intro, hidden at in-game height. */
export const HEAD = "mb-4 flex flex-wrap items-end gap-x-4 gap-y-1 bkq-short:mb-2.5"
export const H1 = "font-bk text-[26px] font-extrabold leading-[1.1] tracking-[-.02em] bkq-short:text-xl"
export const HEAD_P = "max-w-[60ch] text-bk-dim bkq-short:hidden"
/**
 * The heading row of a page whose title is the highlighted tab (Recogida, Ambientes, Ediciones): at
 * in-game height the intro is hidden and the title would only repeat the tab, so it stays for screen
 * readers only and the row takes no room (the Catálogo does the same). Full title on bigger windows.
 */
export const HEAD_TAB = "mb-4 flex flex-wrap items-end gap-x-4 gap-y-1 bkq-short:mb-0"
export const H1_TAB = `${H1} bkq-short:bk-vh`

