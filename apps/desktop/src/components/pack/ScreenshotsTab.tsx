import { useEffect, useRef, useState } from "react"

import { Button, Empty, Spinner } from "@boffmedia/ui"

import { useT } from "../../i18n"
import { type Screenshot, instanceReveal, instanceScreenshots, screenshotImage } from "../../runtime"
import { formatBytes, formatWhen } from "../../utils/format"
import { ImageViewer } from "./ImageViewer"

// The Screenshots tab: the images Minecraft writes to `screenshots/` on F2.
//
// Thumbnails load one at a time and only once the tile scrolls into view — a
// long-running server can leave hundreds of multi-megabyte PNGs here, and
// base64-ing every one on mount would freeze the tab and spend memory on images
// nobody scrolled to. An IntersectionObserver drives that; the full-size view
// opens on the `data:` URL the thumbnail already fetched and loads the rest
// itself as the player steps through them.

function Thumb({
  slug,
  shot,
  onOpen,
}: {
  slug: string
  shot: Screenshot
  onOpen: (src: string | null) => void
}) {
  const [src, setSrc] = useState<string | null>(null)
  const ref = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    let alive = true
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        void screenshotImage(slug, shot.rel).then((url) => {
          if (alive) setSrc(url)
        })
      },
      { rootMargin: "200px" },
    )
    io.observe(node)
    return () => {
      alive = false
      io.disconnect()
    }
  }, [slug, shot.rel])

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onOpen(src)}
      className="group flex flex-col overflow-hidden border border-solid border-line bg-panel text-left"
    >
      <span className="grid aspect-video w-full place-items-center overflow-hidden bg-base-deep">
        {src ? (
          <img
            src={src}
            alt={shot.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <Spinner size={14} />
        )}
      </span>
      <span className="flex items-center justify-between gap-2 px-2 py-1.5">
        <span className="truncate font-mono text-10 text-txt-dim">{shot.name}</span>
        <span className="shrink-0 font-mono text-10 text-txt-dim">{formatBytes(shot.size)}</span>
      </span>
    </button>
  )
}

const takenAt = (shot: Screenshot) =>
  shot.modified ? formatWhen(new Date(shot.modified).toISOString()) : ""

export function ScreenshotsTab({ slug }: { slug: string }) {
  const t = useT("screenshots")
  const [shots, setShots] = useState<Screenshot[]>([])
  const [loading, setLoading] = useState(true)
  const [viewer, setViewer] = useState<{ index: number; src: string | null } | null>(null)

  useEffect(() => {
    let live = true
    setLoading(true)
    void instanceScreenshots(slug).then((list) => {
      if (!live) return
      setShots(list)
      setLoading(false)
    })
    return () => {
      live = false
    }
  }, [slug])

  if (loading) {
    return (
      <span className="flex items-center gap-2 py-6 font-mono text-11 text-txt-dim">
        <Spinner size={12} /> {t("reading")}
      </span>
    )
  }

  if (shots.length === 0) {
    return <Empty size="panel" icon="camera" title={t("empty")} description={t("emptyDetail")} />
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-11 text-txt-dim">
          {t("count", { count: shots.length })} ·{" "}
          {formatBytes(shots.reduce((sum, s) => sum + s.size, 0))}
        </span>
        <Button size="sm" icon="external" onClick={() => void instanceReveal(slug, "screenshots")}>
          {t("openFolder")}
        </Button>
      </div>

      <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(13.75rem,1fr))]">
        {shots.map((shot, index) => (
          <li key={shot.rel}>
            <Thumb slug={slug} shot={shot} onOpen={(src) => setViewer({ index, src })} />
            <p className="mt-1 truncate font-mono text-10 text-txt-dim">
              {takenAt(shot)}
            </p>
          </li>
        ))}
      </ul>

      {viewer && (
        <ImageViewer
          images={shots.map((shot) => ({ id: shot.rel, title: shot.name, detail: takenAt(shot) }))}
          index={viewer.index}
          initialSrc={viewer.src}
          load={(rel) => screenshotImage(slug, rel)}
          onIndexChange={(index) => setViewer({ index, src: null })}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  )
}
