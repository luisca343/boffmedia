"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { useArcadeInventory, useArcadeUuid, useLootboxConfig } from "../_hooks/queries"
import { albumProgress } from "../_utils/album"
import { objetosStacks, ownedBoxes, resolveBoxes, totalBoxesOwned } from "../_utils/inventory"
import { Icon, Led } from "./ui"

interface Counter {
  href: string
  icon: keyof typeof Icon
  title: string
  sub: string
  value: string
}

/**
 * "Tus premios": three plates under the prize machine, each a link to where that stock
 * lives. Cajas por abrir goes to the box machine, Por entregar to Objetos, Álbum to what the boxes can give. Signed out
 * there is nothing to count, so the figures are dashes, never a made-up 0.
 */
export function PrizeCounters() {
  const t = useTranslations("arcade")
  const signedIn = Boolean(useArcadeUuid())
  const inventory = useArcadeInventory()
  const config = useLootboxConfig()

  const boxes = resolveBoxes(config.data)
  const loaded = signedIn && inventory.isSuccess
  const cajas = totalBoxesOwned(ownedBoxes(inventory.data, boxes))
  const entregar = objetosStacks(inventory.data, boxes)
    .filter((stack) => stack.deliverable)
    .reduce((sum, stack) => sum + stack.remaining, 0)
  const album = albumProgress(boxes, inventory.data)
  const albumReady = loaded && config.isSuccess

  const counters: Counter[] = [
    {
      href: "/smartrotom/arcade/loot",
      icon: "Box",
      title: t("counters.cajas"),
      sub: t("counters.cajasSub"),
      value: loaded ? String(cajas) : "-",
    },
    {
      href: "/smartrotom/arcade/coleccion",
      icon: "Grid",
      title: t("counters.entregar"),
      sub: t("counters.entregarSub"),
      value: loaded ? String(entregar) : "-",
    },
    {
      href: "/smartrotom/arcade/album",
      icon: "Crown",
      title: t("counters.album"),
      sub: t("counters.albumSub"),
      value: albumReady ? `${album.found}/${album.total}` : "-",
    },
  ]

  return (
    <nav aria-label={t("counters.label")} className="grid gap-3 arw-1100:grid-cols-3">
      {counters.map((c) => {
        const Glyph = Icon[c.icon]
        return (
          <Link key={c.href} href={c.href} className="ar-sc no-underline">
            <span aria-hidden className="grid h-10 w-10 place-items-center rounded-lg bg-ar-bg-3 text-ar-acc">
              <Glyph s={22} />
            </span>
            <span className="flex min-w-0 flex-col">
              <b className="font-ar text-[16px] text-ar-ink">{c.title}</b>
              <small className="font-ar text-[13px] text-ar-dim">{c.sub}</small>
            </span>
            <Led value={c.value} aria-label={`${c.title}: ${c.value}`} />
          </Link>
        )
      })}
    </nav>
  )
}
