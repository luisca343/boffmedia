"use client"

import { Button } from "@boffmedia/ui"
import { useToolT } from "../../i18n"
import { useWishlist } from "../_utils/wishlist"

const PLANNER_WISHLIST_HREF = "/mhwilds/wishlist"

/** A persistent entry point to the shared crafting target list. A quiet ghost: it is
 *  navigation, not the bar's one primary action. */
export function WishlistLink({ href = PLANNER_WISHLIST_HREF }: { href?: string }) {
  const t = useToolT("tools.mhwilds")
  const { entries } = useWishlist()
  const label = t("build_planner.wishlist.nav", { count: entries.length })

  return (
    <Button voice="quiet" size="sm" variant="ghost" icon="list" href={href} title={label} aria-label={label}>
      <span className="max-md:sr-only">{label}</span>
    </Button>
  )
}
