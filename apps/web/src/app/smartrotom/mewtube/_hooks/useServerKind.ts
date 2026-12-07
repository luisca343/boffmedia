"use client"

import { useCallback } from "react"
import { useTranslations } from "next-intl"
import type { ServerVideoDto } from "@boffmedia/shared"

/**
 * The sentence-case label that marks a video of the server, by what the source
 * is: a replay says "Replay del servidor", a guide says "Guía del servidor".
 * A tag never claims more than the source kind says (D-42).
 */
export function useServerKind() {
  const t = useTranslations("mewtube.server")
  return useCallback(
    (kind: string): string => (kind === "guides" ? t("guide") : kind === "creator" ? t("creator") : t("replay")),
    [t],
  )
}

/** Every server video once, replays and guides first, then creators. The featured one is already among them or stands alone. */
export function allServerVideos(rails: {
  featured?: ServerVideoDto | null
  replays: ServerVideoDto[]
  guides: ServerVideoDto[]
  creators: ServerVideoDto[]
}): ServerVideoDto[] {
  const seen = new Set<string>()
  const out: ServerVideoDto[] = []
  for (const v of [...(rails.featured ? [rails.featured] : []), ...rails.replays, ...rails.guides, ...rails.creators]) {
    if (seen.has(v.videoId)) continue
    seen.add(v.videoId)
    out.push(v)
  }
  return out
}
