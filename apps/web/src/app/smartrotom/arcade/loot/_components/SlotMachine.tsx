"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import type { OpenLootBoxResponseDto } from "@boffmedia/shared"
import { userMessageFrom } from "@/services/boffAPI"
import { getItemName } from "@/lib/intlUtils"
import { cn } from "@/lib/utils"
import { useToast } from "../../_hooks/useToast"
import { levelOf, pctFormat, type BoxContents } from "../../_utils/album"
import type { ResolvedBox } from "../../_utils/inventory"
import type { ItemRarity } from "../../_utils/rarity"
import { artKindOf, ItemArt } from "../../_components/ItemArt"
import type { ItemDialogTarget } from "../../_components/ItemDialog"
import { Button } from "../../_components/ui"
import { ReelSkipContext } from "../_hooks/useReelSpin"
import { OPEN_ALL_MAX, runOpenAll } from "../_utils/openAll"
import { buildReel, type Reel, type ReelTile } from "../_utils/reel"
import { BoxPicker, boxSourceKey } from "./BoxPicker"
import { ReelIdle, ReelSpinner } from "./ReelSpinner"

type Phase = "idle" | "opening" | "spinning" | "done"

/** One run of the machine: one box, or up to five with Abrir todas. */
interface Run {
  nonce: number
  results: OpenLootBoxResponseDto[]
  reels: Reel[]
  /** What the player held of each item before the run (by item id). */
  before: Record<string, number>
}

interface Outcome {
  id: string
  type: string
  data?: string
  name: string
  rarity: ItemRarity
  level: number
  pct: number
  /** First time the player gets it. */
  fresh: boolean
  /** How many they hold of it once this prize is in. */
  now: number
}

export interface SlotMachineProps {
  boxes: ResolvedBox[]
  owned: Record<string, number>
  box: ResolvedBox
  contents: BoxContents
  online: boolean
  onSelect: (boxId: string) => void
  /** One request to open a box; the server picks the prize. */
  onOpenOne: (boxId: string) => Promise<OpenLootBoxResponseDto>
  /** The run is over (reels settled, or nothing opened): the page refetches the inventory once. */
  onRunEnd: () => void
  onItem: (target: ItemDialogTarget) => void
  /** The paytable, drawn on the machine under the bandeja. */
  children?: ReactNode
}

const validReel = (reel: Reel) => reel.tiles.length > 0 && reel.winningPosition >= 0

/**
 * Máquina de cajas: the lit sign, the picker, the reel, the LED message line, the buttons
 * and the bandeja. The server decides every prize before a reel moves, so this component
 * only presents it: a failed open spins nothing, and Saltar lands the same state.
 */
export function SlotMachine({
  boxes,
  owned,
  box,
  contents,
  online,
  onSelect,
  onOpenOne,
  onRunEnd,
  onItem,
  children,
}: SlotMachineProps) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const format = useFormatter()
  const toast = useToast()

  const [phase, setPhase] = useState<Phase>("idle")
  const [run, setRun] = useState<Run | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [skipped, setSkipped] = useState(false)
  const [revealed, setRevealed] = useState(0)
  const [fiesta, setFiesta] = useState(false)

  const endRef = useRef(onRunEnd)
  useEffect(() => {
    endRef.current = onRunEnd
  })
  // A run that spun but was not closed yet still owes the page its refetch (the player left).
  const owesRefetch = useRef(false)
  const finish = useCallback(() => {
    owesRefetch.current = false
    endRef.current()
  }, [])
  useEffect(
    () => () => {
      if (owesRefetch.current) endRef.current()
    },
    [],
  )

  const have = owned[box.id] ?? 0
  const busy = phase === "opening" || phase === "spinning"
  const canOpen = online && have > 0 && !busy
  const allCount = Math.min(have, OPEN_ALL_MAX)
  const needed = run ? run.reels.filter(validReel).length : 0

  const onRevealed = useCallback(() => setRevealed((n) => n + 1), [])

  useEffect(() => {
    if (phase !== "spinning" || !run || revealed < needed) return
    setPhase("done")
    setFiesta(true)
    toast.show(run.results.length > 1 ? t("toast.boxesOpened", { count: run.results.length }) : t("toast.boxOpened"))
    finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `toast` and `t` change identity per render; the phase flip is the trigger
  }, [phase, run, revealed, needed])

  useEffect(() => {
    if (!fiesta) return
    const id = window.setTimeout(() => setFiesta(false), 2000)
    return () => window.clearTimeout(id)
  }, [fiesta])

  const start = async (all: boolean) => {
    if (!canOpen) return
    const count = all ? allCount : 1
    setError(null)
    setRun(null)
    setSkipped(false)
    setRevealed(0)
    setPhase("opening")
    setProgress({ done: 0, total: count })
    // Pin the box: when the run empties it, the page must keep showing it, not the next one.
    onSelect(box.id)
    const before = Object.fromEntries(contents.items.map((i) => [i.id, i.foundCount]))
    const res = await runOpenAll({
      owned: count,
      openOne: () => onOpenOne(box.id),
      onProgress: (done, total) => setProgress({ done, total }),
    })
    setProgress(null)
    const reels = res.opened.map((r) => buildReel(r, box))
    if (res.error) setError(userMessageFrom(res.error, t("loot.boxOpenError")))
    else if (reels.some((r) => !validReel(r))) setError(t("loot.reelNoServer"))
    if (res.opened.length === 0) {
      // Nothing opened: no reel spins, and the counts are refetched so they are true.
      setPhase("idle")
      finish()
      return
    }
    owesRefetch.current = true
    setRun((prev) => ({ nonce: (prev?.nonce ?? 0) + 1, results: res.opened, reels, before }))
    setPhase("spinning")
  }

  const select = (id: string) => {
    if (busy || id === box.id) return
    setRun(null)
    setPhase("idle")
    setError(null)
    onSelect(id)
  }

  // What each opened box gave, with the odds and whether the player had it already.
  const outcomes: Outcome[] =
    run?.results.flatMap((r, i) => {
      const item = r.item
      if (!item) return []
      const amount = item.amount && item.amount > 0 ? item.amount : 1
      const earlier = run.results
        .slice(0, i)
        .reduce((sum, x) => (x.item?.id === item.id ? sum + (x.item.amount && x.item.amount > 0 ? x.item.amount : 1) : sum), 0)
      const before = (run.before[item.id] ?? 0) + earlier
      const rarity = (item.rarity ?? "common") as ItemRarity
      return [
        {
          id: item.id,
          type: item.type,
          data: item.data,
          name: getItemName(tRoot, item.id, item.type),
          rarity,
          level: levelOf(rarity),
          pct: contents.items.find((c) => c.id === item.id)?.pct ?? 0,
          fresh: before === 0,
          now: before + amount,
        },
      ]
    }) ?? []
  const multi = (run?.results.length ?? 0) > 1
  const best = [...outcomes].sort((a, b) => b.level - a.level || a.pct - b.pct)[0]
  const pct = (v: number) => format.number(v / 100, pctFormat(v))

  let message: string
  let sub: string
  if (phase === "spinning" || phase === "opening") {
    message = t("slot.opening")
    sub = progress && progress.total > 1 ? t("cajas.progress", progress) : t("slot.serverDecided")
  } else if (phase === "done" && multi && best) {
    message = t("slot.multiMsg", { count: run?.results.length ?? 0 })
    sub = t("slot.bestSub", { name: best.name, rarity: t(`rarity.${best.rarity}`), pct: pct(best.pct) })
  } else if (phase === "done" && best) {
    message = t("slot.resultMsg", { name: best.name.toUpperCase() })
    sub = t("slot.resultSub", {
      rarity: t(`rarity.${best.rarity}`),
      pct: pct(best.pct),
      fresh: best.fresh ? "yes" : "no",
      now: best.now,
    })
  } else if (!online) {
    message = t("slot.offline")
    sub = t("slot.offlineSub")
  } else if (have <= 0) {
    message = t("slot.none")
    sub = t(boxSourceKey(box.id))
  } else {
    message = t("slot.press")
    sub = t("slot.have", { count: have })
  }

  const idleTiles: ReelTile[] = box.items.map((i) => ({
    key: i.id,
    id: i.id,
    rarity: (i.rarity ?? "common") as ItemRarity,
    type: i.type,
    data: i.data,
    amount: i.amount,
  }))
  const done = phase === "done"

  return (
    <section
      aria-label={t("slot.aria")}
      className={cn(
        "ar-mach flex flex-col gap-3.5 px-[22px] pb-[22px] pt-[18px] arq-1099:px-4 arq-699:px-3 arq-699:pb-4",
        fiesta && "ar-fiesta",
      )}
    >
      <div className="flex items-center gap-3">
        <i aria-hidden className="ar-bulbs hidden flex-1 arw-1100:block" />
        <div className="ar-mq-s mx-auto">
          <h2 className="ar-mq-t font-ar-display text-[30px] font-normal leading-none arq-699:text-[22px]">{box.name}</h2>
          {box.description && <p className="ar-mq-b font-ar text-[14px] font-bold">{box.description}</p>}
        </div>
        <i aria-hidden className="ar-bulbs hidden flex-1 arw-1100:block" />
      </div>

      <BoxPicker boxes={boxes} owned={owned} selectedId={box.id} onSelect={select} disabled={busy} />

      <ReelSkipContext.Provider value={skipped}>
        {run && (phase === "spinning" || phase === "done") ? (
          <div className="flex flex-col gap-2">
            {run.reels.map((reel, i) =>
              validReel(reel) ? (
                <ReelSpinner
                  key={`${run.nonce}-${i}`}
                  tiles={reel.tiles}
                  winningPosition={reel.winningPosition}
                  onRevealed={onRevealed}
                  small={multi}
                  index={i}
                />
              ) : null,
            )}
          </div>
        ) : (
          <ReelIdle tiles={idleTiles} label={t("slot.reelIdle", { name: box.name })} />
        )}
      </ReelSkipContext.Provider>

      <div className="flex flex-wrap items-stretch gap-3.5">
        <div className="ar-ledline min-w-0 flex-1 basis-[320px]" role="status">
          <b className="ar-led-n break-words font-ar-mono text-[25px] !whitespace-normal arq-699:text-[19px]">{message}</b>
          <small className="font-ar text-[13.5px] text-[#f3d5ae]">{sub}</small>
        </div>
        <div className="flex flex-wrap items-center gap-3 arq-699:basis-full arq-699:[&>*]:flex-1">
          {!(done && have <= 0) && (
            <Button variant="accent" size="lg" disabled={!canOpen} onClick={() => void start(false)}>
              {done ? t("slot.openAnother") : t("slot.open")}
            </Button>
          )}
          {have > 1 && (
            <Button variant="amber" size="lg" disabled={!canOpen} onClick={() => void start(true)}>
              {t("slot.openAll", { count: allCount })}
            </Button>
          )}
          {phase === "spinning" && !skipped && (
            <Button variant="neutral" size="md" onClick={() => setSkipped(true)}>
              {t("cajas.skip")}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="font-ar text-[14px] font-bold text-ar-bad">
          {error}
        </p>
      )}

      <div className="ar-hatch gap-4 arq-699:flex-col arq-699:items-stretch" data-full={done && outcomes.length > 0} aria-live="polite">
        {done && outcomes.length > 0 ? (
          <>
            <div className="ar-hatch-in flex flex-wrap gap-2">
              {outcomes.map((o, i) => (
                <button
                  key={`${o.id}-${i}`}
                  type="button"
                  onClick={() => onItem({ id: o.id, type: o.type, data: o.data, rarity: o.rarity })}
                  className="ar-rar flex w-[126px] flex-col items-center gap-0.5 overflow-hidden rounded-lg border-2 border-ar-tile-line bg-ar-tile px-2 pt-2 text-center text-[#2a1512] arq-699:w-[calc(50%-4px)]"
                  data-r={o.level}
                >
                  <span className="grid h-[52px] w-full place-items-center rounded bg-ar-screen">
                    <ItemArt kind={artKindOf(o.type)} itemId={o.data || o.id} size={40} />
                  </span>
                  <b className="grid flex-1 place-items-center font-ar text-[13px] leading-[1.15]">{o.name}</b>
                  <small className="font-ar text-[11.5px] text-ar-tile-sub">
                    {o.fresh ? t("slot.noteNew") : t("slot.noteHave", { count: o.now })}
                  </small>
                  <em className="-mx-2 mt-0.5 self-stretch bg-[color:var(--ar-rcd)] py-[3px] font-ar text-[11.5px] font-bold not-italic text-white">
                    {t(`rarity.${o.rarity}`)}
                  </em>
                </button>
              ))}
            </div>
            <div className="flex min-w-0 flex-col items-start gap-1 font-ar text-[14px] arq-699:items-stretch">
              <b>{multi ? t("slot.savedAll") : t("slot.saved")}</b>
              <p>{t("slot.remaining", { count: have })}</p>
              <Button variant="neutral" size="sm" href="/smartrotom/arcade/coleccion">
                {t("slot.viewItems")}
              </Button>
            </div>
          </>
        ) : (
          <p>{busy ? t("slot.dropping") : t("slot.hatchEmpty")}</p>
        )}
      </div>

      {children}
    </section>
  )
}
