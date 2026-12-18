import { useEffect, useRef, useState } from "react"
import { CatalogIcon } from "@boffmedia/ui"
import { instanceContentIcon } from "../../runtime"
import type { ContentRow } from "./usePackContent"

export function ContentIcon({ slug, row, size = 40 }: { slug: string; row: ContentRow; size?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [local, setLocal] = useState<string | null>(null)
  useEffect(() => {
    setLocal(null)
    if (!row.installed || !/\.(jar|zip)$/i.test(row.path) || !ref.current) return
    let live = true
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        io.disconnect()
        void instanceContentIcon(slug, row.path).then((src) => {
          if (live) setLocal(src)
        })
      },
      { rootMargin: "240px" },
    )
    io.observe(ref.current)
    return () => {
      live = false
      io.disconnect()
    }
  }, [slug, row.path, row.versionId, row.size, row.installed])
  return (
    <span ref={ref} className="grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {local ? (
        <img alt="" className="size-full object-contain" src={local} onError={() => setLocal(null)} />
      ) : (
        <CatalogIcon src={row.iconUrl} size={size} />
      )}
    </span>
  )
}
