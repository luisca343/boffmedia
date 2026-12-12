import type { MouseEvent } from "react";

/**
 * In the game's browser a `target="_blank"` link may open nothing, so a card link
 * (`a.nt-card-link`, always a same-site Pokédex route) opens in this window instead.
 * Used as an `onClickCapture` on the Notas roots so it runs before the editor sees the click.
 */
export function openCardLinkInPlace(e: MouseEvent, inGame: boolean, go: (href: string) => void) {
  if (!inGame) return;
  const link = (e.target as Element | null)?.closest?.("a.nt-card-link");
  const href = link?.getAttribute("href");
  if (!href || !href.startsWith("/smartrotom/pokedex/")) return;
  e.preventDefault();
  e.stopPropagation();
  go(href);
}
