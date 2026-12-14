import { ASSET, staticAsset } from "@/lib/assets"

interface ItemIconProps {
  /** The reward's itemId, e.g. "minecraft:diamond". The art is named after the part after the colon. */
  itemId: string
  /** The item's name. It is the image's alt text unless `alt` overrides it. */
  name: string
  /** Rendered as an unfound silhouette: black, with a cream halo. */
  shadow?: boolean
  /** Pass "" when a visible label next to the icon already names the item. */
  alt?: string
  className?: string
}

const SHADOW_FILTER = "brightness(0) drop-shadow(0 0 1px #cdb999) drop-shadow(0 0 3px #cdb999)"

/** A Mina reward's pixel art. Size comes from the surrounding `.mn-*` rule (`.mn-ico` is 40px). */
export function ItemIcon({ itemId, name, shadow = false, alt, className }: ItemIconProps) {
  const file = itemId.includes(":") ? itemId.split(":")[1] : itemId
  return (
    <img
      className={className ? `mn-ico ${className}` : "mn-ico"}
      src={staticAsset(ASSET.smartrotom.img, "apps/mina/recompensas", `${file}.png`)}
      alt={alt ?? name}
      draggable={false}
      style={shadow ? { filter: SHADOW_FILTER, opacity: 0.9 } : undefined}
    />
  )
}
