"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { useArcadeInventory, useArcadeUuid, useLootboxConfig } from "../_hooks/queries"
import { albumProgress } from "../_utils/album"
import { objetosStacks, ownedBoxes, resolveBoxes, totalBoxesOwned } from "../_utils/inventory"
import { ItemArt, type ArtKind } from "./ItemArt"
import { Led, ProgressBar } from "./ui"

interface Counter {
  href: string
  /** The picture of what the counter counts: a box, a potion, a star piece. */
  art: { kind: ArtKind; itemId: string }
  /** Álbum only: found out of total, drawn as a bar under the sub line. */
  progress?: { value: number; max: number }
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
      art: { kind: "box", itemId: "trainer_box" },
      title: t("counters.cajas"),
      sub: t("counters.cajasSub"),
      value: loaded ? String(cajas) : "-",
    },
    {
      href: "/smartrotom/arcade/coleccion",
      art: { kind: "item", itemId: "potion" },
      title: t("counters.entregar"),
      sub: t("counters.entregarSub"),
      value: loaded ? String(entregar) : "-",
    },
    {
      href: "/smartrotom/arcade/album",
      art: { kind: "item", itemId: "star_piece" },
      title: t("counters.album"),
      sub: t("counters.albumSub"),
      value: albumReady ? `${album.found}/${album.total}` : "-",
      progress: albumReady ? { value: album.found, max: album.total } : undefined,
    },
  ]

  return (
    <nav aria-label={t("counters.label")} className="grid gap-3 arw-1100:grid-cols-3">
      {counters.map((c) => {
        return (
          <Link key={c.href} href={c.href} className="ar-sc no-underline">
            <span aria-hidden className="grid h-10 w-10 place-items-center">
              <ItemArt kind={c.art.kind} itemId={c.art.itemId} size={40} />
            </span>
            <span className="flex min-w-0 flex-col">
              <b className="font-ar text-[16px] text-ar-ink">{c.title}</b>
              <small className="font-ar text-[13px] text-ar-dim">{c.sub}</small>
              {c.progress && (
                <span aria-hidden className="mt-1.5 block">
                  <ProgressBar value={c.progress.value} max={c.progress.max} height={6} />
                </span>
              )}
            </span>
            <Led value={c.value} aria-label={`${c.title}: ${c.value}`} />
          </Link>
        )
      })}
    </nav>
  )
}
