import { useEffect, useRef, useState } from "react"

import { IconButton, Modal, Spinner } from "@boffmedia/ui"

import { useT } from "../../i18n"

// The full-screen view shared by the Screenshots and Gallery tabs. It walks the
// whole list, not only the thumbnails already scrolled into view, so it loads
// its own images through `load`.
//
// Each image is a multi-megabyte `data:` URL. Only the one on screen and its two
// neighbours are kept: stepping is instant in either direction and a long
// session never holds the whole folder in memory.

/** Wait before reading an image nobody has loaded yet, so holding an arrow key
 *  down skips through the list without reading every file on the way. */
const SETTLE_MS = 80

export type ViewerImage = {
  /** Stable handle passed back to `load`. */
  id: string
  title: string
  detail?: string
}

export function ImageViewer({
  images,
  index,
  initialSrc,
  load,
  onIndexChange,
  onClose,
}: {
  images: ViewerImage[]
  index: number
  /** The thumbnail's URL for the image the viewer opens on, when it has one. */
  initialSrc?: string | null
  load: (id: string) => Promise<string | null>
  onIndexChange: (index: number) => void
  onClose: () => void
}) {
  const t = useT("imageViewer")
  const last = images.length - 1
  const current = images[index]
  const id = current?.id

  // `null` is a finished load that found nothing; a missing key is still loading.
  const [loaded, setLoaded] = useState<Record<string, string | null>>(() =>
    id && initialSrc ? { [id]: initialSrc } : {},
  )
  const loadedRef = useRef(loaded)
  loadedRef.current = loaded
  const loadRef = useRef(load)
  loadRef.current = load

  const step = (to: number) => {
    const next = Math.min(last, Math.max(0, to))
    if (next !== index) onIndexChange(next)
  }
  const stepRef = useRef(step)
  stepRef.current = step

  const previousId = images[index - 1]?.id
  const nextId = images[index + 1]?.id

  useEffect(() => {
    if (!id) return
    let live = true
    const wanted = [id, nextId, previousId].filter((x): x is string => x !== undefined)

    const run = async () => {
      // In order, so the image on screen never waits behind a neighbour.
      for (const key of wanted) {
        if (key in loadedRef.current) continue
        const src = await loadRef.current(key).catch(() => null)
        if (!live) return
        setLoaded((prev) => ({ ...prev, [key]: src }))
      }
      setLoaded((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([key]) => wanted.includes(key))),
      )
    }
    const timer = setTimeout(() => void run(), SETTLE_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [id, previousId, nextId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
      const to =
        e.key === "ArrowLeft"
          ? index - 1
          : e.key === "ArrowRight"
            ? index + 1
            : e.key === "Home"
              ? 0
              : e.key === "End"
                ? last
                : null
      if (to === null) return
      e.preventDefault()
      stepRef.current(to)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, last])

  if (!current) return null

  const src = loaded[current.id]
  const many = images.length > 1

  // aria-disabled, not disabled: a disabled button drops the focus it holds, and
  // reaching the end of the list would throw the keyboard out of the dialog.
  const arrow = (to: number, name: "chevronLeft" | "chevronRight", label: string) => {
    const end = to < 0 || to > last
    return (
      <IconButton
        name={name}
        aria-label={label}
        aria-disabled={end || undefined}
        onClick={() => step(to)}
        className={end ? "cursor-not-allowed opacity-disabled" : undefined}
      />
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={
        <span className="block truncate font-mono text-12 font-normal normal-case tracking-normal">
          {current.title}
        </span>
      }
      aside={
        <span className="flex shrink-0 items-center gap-3 font-mono text-11 text-txt-dim">
          {current.detail && <span>{current.detail}</span>}
          {many && (
            <span aria-live="polite" className="text-txt">
              {index + 1} / {images.length}
            </span>
          )}
        </span>
      }
      className="h-[calc(100dvh-3rem)] max-w-none"
      bodyClassName="flex flex-1 items-center gap-3 overflow-hidden p-3"
    >
      {many && arrow(index - 1, "chevronLeft", t("previous"))}
      {/* The empty space around the picture closes, as the bare overlay did. */}
      <div
        className="grid h-full min-w-0 flex-1 place-items-center"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        {src ? (
          <img
            key={current.id}
            src={src}
            alt={current.title}
            className="max-h-full max-w-full min-h-0 border border-solid border-line object-contain"
          />
        ) : src === null ? (
          <span className="text-13 text-txt-muted">{t("failed")}</span>
        ) : (
          <Spinner size={18} />
        )}
      </div>
      {many && arrow(index + 1, "chevronRight", t("next"))}
    </Modal>
  )
}
