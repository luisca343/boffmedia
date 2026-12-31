import Image from "next/image"
import { useState } from "react"
import { ASSET, staticAsset } from "@/lib/assets"
import { AppPlate } from "../apps/App"

export function Plate({
  name,
  url,
  off = false,
  size = 44,
}: {
  name: string
  url: string | null
  off?: boolean
  size?: number
}) {
  const [failed, setFailed] = useState("")
  const source =
    url && /^[a-z0-9_-]+$/i.test(url)
      ? ["trabajos", "alquileres"].includes(url)
        ? `/smartrotom/img/movilidad/${url}.svg`
        : staticAsset(ASSET.smartrotom.img, "apps", `${url}.webp`)
      : ""
  return (
    <span aria-hidden className="block shrink-0" style={{ width: size, height: size }}>
      <AppPlate
        tone={off ? "origin" : "idle"}
        className={
          off ? "h-full w-full [&_polygon]:stroke-sr-txt-muted" : "h-full w-full [&_polygon]:fill-[#c5d2df]"
        }
      >
        {source && failed !== source ? (
          <Image
            src={source}
            alt=""
            width={size}
            height={size}
            unoptimized
            onError={() => setFailed(source)}
            className={`relative size-[78%] object-contain ${off ? "opacity-55 grayscale" : ""}`}
          />
        ) : (
          <b className="relative">{name.slice(0, 1)}</b>
        )}
      </AppPlate>
    </span>
  )
}
