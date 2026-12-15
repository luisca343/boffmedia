"use client"

import { ItemImage } from "@/lib/ItemImage"
import { BoxArt } from "./BoxArt"
import { Icon } from "./ui"

/** The four kinds of thing the arcade shows as a picture. */
export type ArtKind = "box" | "pokemon" | "item" | "money"

/** Art kind of a reward or inventory `type` (a free string server-side). */
export function artKindOf(type: string): ArtKind {
  const kind = String(type).toLowerCase()
  if (kind === "money" || kind === "currency") return "money"
  if (kind === "box" || kind === "crate") return "box"
  if (kind === "pokemon") return "pokemon"
  return "item"
}

export interface ItemArtProps {
  kind: ArtKind
  /** The item id: a box id, a Pokémon id or an item id. Not used for money. */
  itemId?: string
  size?: number
}

/**
 * The one place that decides the artwork for a reward or an item: a box is the lootbox
 * picture (the box glyph in its colour when the picture is missing), a Pokémon its sprite,
 * an item its sprite and money the coin glyph. The parent supplies the dark window or the
 * cream tile it sits in.
 */
export function ItemArt({ kind, itemId = "", size = 40 }: ItemArtProps) {
  if (kind === "money") return <Icon.Coin s={size} />
  if (kind === "box") return <BoxArt boxId={itemId} size={size} />
  return <ItemImage type={kind} itemId={itemId} size={size} />
}
