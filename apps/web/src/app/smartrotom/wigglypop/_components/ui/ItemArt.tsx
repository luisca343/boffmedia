"use client"

import { useQuery } from "@tanstack/react-query"
import { cn } from "@/lib/utils"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { Icon } from "./Icon"

/**
 * An item's real sprite (the same `/pokemon/sprite/item/:name` read the Pokédex and
 * Misiones use), keyed by the id without its namespace («cobblemon:rare_candy» →
 * «rare_candy»). Wigglypop-local, as each app's copy is: the shared piece is the service.
 * While it loads, and when the id resolves to nothing, the box glyph stands in, so a
 * missing sprite never shows a broken image.
 */
export function ItemArt({ itemId, size, className }: { itemId: string | undefined; size: number; className?: string }) {
  const name = (itemId ?? "").split(":").pop() ?? ""
  const { data: url } = useQuery({
    queryKey: ["wigglypop", "item-sprite", name],
    queryFn: async () => {
      const res = await PokemonService.getItemSprite(name)
      return (res.success && res.data?.url) || null
    },
    enabled: name !== "",
    staleTime: Infinity,
    retry: false,
  })
  // The glyph reads at about two thirds of a sprite's box (a sprite has transparent margins).
  if (!url) return <Icon name="package" size={Math.round(size * 0.7)} className={cn("relative z-[1] text-wp-ink-3", className)} />
  return (
    <img
      src={url}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className={cn("relative z-[1] [image-rendering:pixelated]", className)}
      // A small wall (a list thumbnail) shrinks the sprite instead of cropping it.
      style={{ width: size, height: size, maxWidth: "72%", maxHeight: "72%", objectFit: "contain" }}
    />
  )
}
