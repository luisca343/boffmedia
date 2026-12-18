import { useEffect, useState } from "react"
import { useCachedImage } from "./useCachedImage"
import { Icon } from "@boffmedia/ui"
import type { PackEntry } from "../services/types"
import { gameArtwork } from "../data/gameArtwork"
import { localPackGalleryImage, localPackGalleryList, localPackIcon } from "../runtime"

type ArtProps = { entry: PackEntry; icon?: boolean; cover?: boolean }

// Let the browser try the next source if a remote asset disappears or fails to decode.
function Artwork({ entry, icon, cover }: ArtProps) {
  const { pack, origin } = entry
  const [local, setLocal] = useState<string | null>(null)
  const [failed, setFailed] = useState<string[]>([])
  const fallback = gameArtwork(pack)
  useEffect(() => {
    if (origin !== "local") return
    let live = true
    async function readLocal() {
      if (icon) return localPackIcon(pack.slug)
      for (const name of await localPackGalleryList(pack.slug)) {
        if (!live) break
        const url = await localPackGalleryImage(pack.slug, name)
        if (url) return url
      }
      return null
    }
    void readLocal()
      .then((url) => {
        if (live) setLocal(url)
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [origin, pack.slug, icon])

  const defaultSrc = icon ? fallback.icon : cover && "cover" in fallback ? fallback.cover : fallback.banner
  const candidates = icon ? [pack.iconUrl] : (pack.gallery ?? []).map((image) => image.url)
  const localSrc = local && !failed.includes(local) ? local : null
  const remote = localSrc ? null : candidates.find((url) => url && !failed.includes(url))
  const cached = useCachedImage(remote)
  const src = localSrc ?? (remote && !cached.failed ? cached.src : null) ?? defaultSrc
  return (
    <span
      aria-hidden="true"
      className={icon ? "game-art game-icon" : "game-art"}
      style={{ backgroundColor: fallback.tint }}
    >
      {src ? (
        <img
          key={src}
          src={src}
          loading="lazy"
          alt=""
          onError={() => {
            if (remote && src === cached.src && src !== remote) cached.onError()
            else if (src !== defaultSrc) setFailed((previous) => [...previous, src])
          }}
        />
      ) : (
        <Icon name={fallback.glyph} size={26} />
      )}
      {cover && src === fallback.banner && (
        <span className="cover-icon">
          <GameArt entry={entry} icon />
        </span>
      )}
    </span>
  )
}

export function GameArt(props: ArtProps) {
  const { pack, origin } = props.entry
  return <Artwork key={[origin, pack.id, pack.slug, props.icon].join(":")} {...props} />
}
