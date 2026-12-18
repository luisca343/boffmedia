import { Icon, type IconName } from "@boffmedia/ui"
import { useState } from "react"
import planner from "../assets/tool-icons/long-sword.webp"
import tree from "../assets/tool-icons/charge-blade.webp"
import armor from "../assets/tool-icons/chest.webp"
import wishlist from "../assets/tool-icons/plate-grey.svg"
import bestiary from "../assets/tool-icons/trap-grey.svg"

// The hub is usable before a tool downloads its data pack.
const bundled: Record<string, string> = {
  "mhwilds.planner": planner,
  "mhwilds.tree": tree,
  "mhwilds.armor": armor,
  "mhwilds.wishlist": wishlist,
  "mhwilds.bestiary": bestiary,
}
const glyphs: Record<string, IconName> = {
  "minecraft.seeds": "map",
  "minecraft.schematic-compat": "wrench",
  "minecraft.schematic-viewer": "cube",
  "misc.steamfree": "gamepad2",
}

export function ToolIcon({
  id,
  src,
  icon,
  size = 24,
}: {
  id: string
  src?: string
  icon: IconName
  size?: number
}) {
  const [failed, setFailed] = useState<string>()
  const image = bundled[id] || src
  return image && image !== failed ? (
    <img
      className="object-contain"
      width={size}
      height={size}
      alt=""
      src={image}
      onError={() => setFailed(image)}
    />
  ) : (
    <Icon name={glyphs[id] ?? icon} size={size} />
  )
}
