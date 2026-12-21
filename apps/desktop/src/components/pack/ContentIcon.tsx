import { useEffect, useRef, useState } from "react"
import { CatalogIcon } from "@boffmedia/ui"
import { instanceContentIcon } from "../../runtime"
import type { ContentRow } from "./usePackContent"

/** What each archive answered, for this session: a data URL, or `null` for a
 *  jar that carries no icon. Keyed by the file's identity so an update or a
 *  replaced jar is read again, and kept at module level so reopening a pack (or
 *  scrolling a row back into view) draws the icon at once instead of reading
 *  the zip a second time. */
const answers = new Map<string, string | null>()
const keyOf = (slug: string, row: ContentRow) =>
  [slug, row.path, row.versionId ?? "", row.size ?? ""].join("|")

/** The archive's own art comes first: it is on disk, it costs no download, and
 *  it is what the mod author shipped. The catalogue's `iconUrl` is only the
 *  fallback for a jar with no icon inside, so a pack of jars that all carry one
 *  fetches no images at all. Until the archive answers the row shows the
 *  neutral placeholder, never the remote art, so an icon does not swap under
 *  the player a moment after the list appears. */
export function ContentIcon({ slug, row, size = 40 }: { slug: string; row: ContentRow; size?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const readable = row.installed && /\.(jar|zip)$/i.test(row.path)
  const key = keyOf(slug, row)
  const [local, setLocal] = useState<string | null | undefined>(() => (readable ? answers.get(key) : null))
  const [pixelated, setPixelated] = useState(false)

  useEffect(() => {
    if (!readable) {
      setLocal(null)
      return
    }
    if (answers.has(key)) {
      setLocal(answers.get(key))
      return
    }
    setLocal(undefined)
    if (!ref.current) return
    let live = true
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        io.disconnect()
        void instanceContentIcon(slug, row.path)
          .catch(() => null)
          .then((src) => {
            answers.set(key, src ?? null)
            if (live) setLocal(src ?? null)
          })
      },
      { rootMargin: "240px" },
    )
    io.observe(ref.current)
    return () => {
      live = false
      io.disconnect()
    }
  }, [slug, row.path, key, readable])

  return (
    <span ref={ref} className="grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {local ? (
        <img
          alt=""
          className="size-full object-contain"
          // Many jars ship a 16 or 32 px pixel-art icon; smoothing it up to the
          // row size turns it into a blur.
          style={pixelated ? { imageRendering: "pixelated" } : undefined}
          src={local}
          onLoad={(e) => setPixelated(e.currentTarget.naturalWidth < size)}
          onError={() => {
            answers.set(key, null)
            setLocal(null)
          }}
        />
      ) : (
        // `undefined` while the archive is being read: the placeholder, not
        // the remote art. `null` once it has answered "no icon in here".
        <CatalogIcon src={local === null ? row.iconUrl : undefined} size={size} />
      )}
    </span>
  )
}
