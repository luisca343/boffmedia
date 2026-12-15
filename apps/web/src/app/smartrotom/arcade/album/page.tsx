"use client"

import { Suspense, useState, type ReactNode } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { getItemName } from "@/lib/intlUtils"
import { cn } from "@/lib/utils"
import { useArcadeInventory, useArcadeUuid, useLootboxConfig } from "../_hooks/queries"
import { albumProgress, boxContents, pctFormat } from "../_utils/album"
import { resolveBoxes } from "../_utils/inventory"
import { ItemDialog, type ItemDialogTarget } from "../_components/ItemDialog"
import { artKindOf, ItemArt } from "../_components/ItemArt"
import { PremiosHeader } from "../_components/PremiosHeader"
import { Button, Icon, Panel, ProgressBar, Skeleton } from "../_components/ui"

const ALBUM_HREF = "/smartrotom/arcade/album"
const SIGN_IN_HREF = "/entrar"

/**
 * Álbum: what each box can give and what the player has already got from it. The box is
 * in `?caja=` so the paytable can open the Álbum on its box; an unknown or missing id means
 * the first box. Contents and odds come from the cached config, found counts from the
 * cached inventory: no request of its own.
 */
function AlbumView() {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const format = useFormatter()
  const uuid = useArcadeUuid()
  const config = useLootboxConfig()
  const inventory = useArcadeInventory()
  const cajaParam = useSearchParams().get("caja")
  const [item, setItem] = useState<ItemDialogTarget | null>(null)

  const pct = (v: number) => format.number(v / 100, pctFormat(v))
  const boxes = resolveBoxes(config.data)
  const box = boxes.find((b) => b.id === cajaParam) ?? boxes[0]
  const progress = albumProgress(boxes, inventory.data)

  let body: ReactNode

  if (config.isLoading || (uuid && inventory.isLoading)) {
    body = (
      <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
        <span className="sr-only">{t("common.loading")}</span>
        <Skeleton className="h-12 rounded-xl" />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3.5 arq-699:grid-cols-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[13rem] rounded-xl" />
          ))}
        </div>
      </div>
    )
  } else if (config.isError || (uuid && inventory.isError) || !box) {
    body = (
      <Panel tone="deep">
        <p role="alert" className="font-ar text-[15px] text-ar-bad">
          {t("common.errorLoading")}
        </p>
        <Button
          variant="neutral"
          size="md"
          className="mt-3"
          icon={<Icon.Reset s={14} />}
          onClick={() => {
            void config.refetch()
            if (uuid) void inventory.refetch()
          }}
        >
          {t("common.retry")}
        </Button>
      </Panel>
    )
  } else {
    const contents = boxContents(box, inventory.data)
    const current = progress.boxes.find((b) => b.boxId === box.id) ?? { found: 0, total: contents.items.length }

    body = (
      <div className="flex flex-col gap-4">
        {!uuid && (
          <Panel tone="deep">
            <h2 className="font-ar-display text-[18px] font-normal text-ar-ink">{t("album.gate.title")}</h2>
            <p role="status" className="mt-2 font-ar text-[15px] text-ar-dim">
              {t("album.gate.body")}
            </p>
            <Button variant="accent" size="md" href={SIGN_IN_HREF} className="mt-4">
              {t("claim.signIn")}
            </Button>
          </Panel>
        )}

        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <nav
            aria-label={t("album.boxesLabel")}
            className="inline-flex gap-1 rounded-xl border-2 border-ar-line bg-ar-bg-2 p-1 arq-699:flex arq-699:w-full"
          >
            {boxes.map((b) => {
              const on = b.id === box.id
              const count = progress.boxes.find((p) => p.boxId === b.id)
              return (
                <Link
                  key={b.id}
                  href={`${ALBUM_HREF}?caja=${encodeURIComponent(b.id)}`}
                  replace
                  scroll={false}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 font-ar text-[15px] font-bold no-underline arq-699:min-h-11 arq-699:flex-1 arq-699:px-1.5",
                    on ? "bg-ar-acc text-ar-acc-ink" : "text-ar-ink hover:bg-ar-hover",
                  )}
                >
                  {b.name}
                  {count && (
                    <em className="font-ar-mono text-[12px] not-italic opacity-80">
                      {uuid ? `${count.found}/${count.total}` : count.total}
                    </em>
                  )}
                </Link>
              )
            })}
          </nav>

          <div className="flex min-w-[14rem] flex-col gap-1.5 font-ar text-[14px] text-ar-ink arq-699:w-full">
            <b>
              {uuid
                ? t("album.progress", { found: current.found, total: current.total })
                : t("album.total", { total: current.total })}
            </b>
            <ProgressBar
              value={uuid ? current.found : 0}
              max={current.total}
              label={t("album.progress", { found: current.found, total: current.total })}
            />
          </div>
        </div>

        <p className="font-ar text-[14px] text-ar-dim">{t("album.intro")}</p>

        <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3.5 arq-699:grid-cols-2">
          {contents.items.map((it) => {
            const name = getItemName(tRoot, it.id, it.type)
            const found = uuid ? it.foundCount > 0 : false
            return (
              <li key={it.id} className="min-w-0">
                <button
                  type="button"
                  aria-label={`${name}, ${t(`rarity.${it.rarity}`)}, ${found ? t("album.foundAria") : t("album.notFound")}`}
                  onClick={() => setItem({ id: it.id, type: it.type ?? "item", data: it.data, rarity: it.rarity })}
                  className={cn(
                    "ar-rar flex h-full min-h-11 w-full flex-col items-center gap-1 rounded-xl border-2 bg-ar-bg-2 p-2.5 text-center hover:bg-ar-hover",
                    found ? "border-solid border-ar-line" : "border-dashed border-ar-line",
                  )}
                  data-r={it.level}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid h-[84px] w-full place-items-center rounded-lg border-2 bg-ar-screen",
                      found ? "border-[color:rgb(var(--ar-rc))]" : "border-ar-line opacity-45",
                    )}
                  >
                    <ItemArt kind={artKindOf(it.type ?? "item")} itemId={it.data || it.id} size={52} />
                  </span>
                  <b className={cn("line-clamp-2 min-h-[2.4em] font-ar text-[14px] leading-tight", found ? "text-ar-ink" : "text-ar-dim")}>
                    {name}
                  </b>
                  <small className="font-ar-mono text-[11.5px] text-[color:rgb(var(--ar-rc))]">
                    {t(`rarity.${it.rarity}`)} · {pct(it.pct)}
                  </small>
                  <em className={cn("font-ar text-[12.5px] not-italic", found ? "font-ar-mono font-bold text-ar-ink" : "text-ar-dim")}>
                    {found ? `×${it.foundCount}` : t("album.notFound")}
                  </em>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  return (
    <>
      <PremiosHeader />
      {body}
      <ItemDialog target={item} onClose={() => setItem(null)} />
    </>
  )
}

export default function AlbumPage() {
  return (
    <Suspense fallback={null}>
      <AlbumView />
    </Suspense>
  )
}
