/** Caption recipe: the mono uppercase small label (the boards' `.m` class,
 *  .sdd/current/boards/*.dc.html). Exported as strings so they compose through
 *  cn(), where tailwind-merge can override one part. */

/** 10px, wide tracking: stat labels, table headers, badges, kickers. */
export const CAPTION = "font-mono text-10 font-semibold uppercase leading-none tracking-caps-wide"

/** 11px, regular caps tracking: field labels, seg, chips, crumbs. */
export const CAPTION_11 = "font-mono text-11 font-semibold uppercase leading-none tracking-caps"

export function caption(size: 10 | 11 = 10): string {
  return size === 11 ? CAPTION_11 : CAPTION
}
