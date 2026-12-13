"use client"

import { useMemo, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { usePcNames } from "../_hooks/usePcNames"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useBoxGrid, useBulkMark, useMarks, useMons, useSetMark } from "../_hooks/queries"
import { planBulkMove, useMoveQueue } from "../_hooks/useMoveQueue"
import { locId, MAX_COMPARE, usePcUi } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { boxName } from "../_utils/boxMeta"
import { POKEMON_PER_BOX, STAT_KEYS, TOTAL_BOXES } from "../_utils/constants"
import {
  hasItem,
  isFainted,
  isLegendary,
  isNicknamed,
  isShiny,
  ivPct,
  prettyItem,
  statAt,
  typesOf,
} from "../_utils/derive"
import { SUGGESTED_TAGS, markOf } from "../_utils/marks"
import { TONE_ACTIVE, TONE_CHIP, TONE_TEXT } from "../_utils/tones"
import { MovesGrid } from "./MovesGrid"
import { StatBars } from "./StatBars"
import { TagEditor } from "./TagEditor"
import { TypeMatchups } from "./TypeMatchups"
import { Button, Chip, ChipButton, GenderIconFor, Icon, Input, ItemDot, Sprite, TypeBadge, toast } from "./ui"

const MAX_SPRITES = 8

/**
 * The right-hand panel. One Pokémon open: everything about it. A selection: what can
 * be done to all of them. Nothing picked: nothing drawn, so the page decides what the
 * space is. At `pcq-999` it floats over the stage, at `pcq-699` it is a bottom sheet;
 * its parent must be `relative` and the stage's own box.
 *
 * What it does not show is the point: the game payload carries no Poké Ball, OT, met
 * location or friendship, and there is no release endpoint, so no Liberar.
 */
export function Inspector() {
  const t = useTranslations("pc")
  const detail = usePcUi((s) => s.detail)
  const selected = usePcUi((s) => s.selected)
  const setDetail = usePcUi((s) => s.setDetail)
  const clearSelection = usePcUi((s) => s.clearSelection)
  const { mons } = useMons()

  const byLoc = useMemo(() => new Map(mons.map((m) => [locId(m.loc), m])), [mons])
  const picked = useMemo(
    () => [...selected].map((id) => byLoc.get(id)).filter((m): m is Mon => !!m),
    [selected, byLoc],
  )
  const single = detail ? (byLoc.get(locId(detail)) ?? null) : null

  const multi = selected.size > 0 && picked.length > 0
  if (!multi && !single) return null

  const close = () => {
    setDetail(null)
    clearSelection()
  }

  return (
    <aside
      aria-label={t("inspector.aria")}
      className={[
        "flex w-[22rem] bg-pc-panel-solid border border-pc-line-strong flex-none flex-col overflow-y-auto border-y-0 border-r-0",
        "pcq-999:pcig:static pcq-999:pcig:w-[15rem] pcq-999:pcig:shadow-none pcq-999:pcig:pb-14",
        "pcq-999:absolute pcq-999:inset-y-0 pcq-999:right-0 pcq-999:z-20 pcq-999:w-[min(22rem,100%)] pcq-999:shadow-[-24px_0_48px_-24px_rgb(0_0_0_/_.8)]",
        "pcq-699:inset-x-0 pcq-699:inset-y-auto pcq-699:bottom-0 pcq-699:max-h-[48%] pcq-699:w-auto pcq-699:rounded-t-2xl pcq-699:border-x-0 pcq-699:border-t pcq-699:border-pc-line-strong",
      ].join(" ")}
    >
      {multi ? <SelectionView picked={picked} onClose={close} /> : single && <SingleView mon={single} onClose={close} />}
    </aside>
  )
}

function Section({ title, aside, children }: { title: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 border-b border-pc-line px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-pc-display text-[0.8125rem] font-bold text-pc-fg-muted">
          {title}
        </span>
        {aside}
      </div>
      {children}
    </section>
  )
}

function CloseButton({ onClose }: { onClose: () => void }) {
  const t = useTranslations("pc")
  return (
    <Button variant="ghost" size="sm" iconOnly onClick={onClose} aria-label={t("inspector.close")} title={t("inspector.close")}>
      <Icon name="x" size={16} />
    </Button>
  )
}

function SingleView({ mon, onClose }: { mon: Mon; onClose: () => void }) {
  const t = useTranslations("pc")
  const names = usePcNames()
  const speciesByDex = usePokemonStore((s) => s.pokemonByDex)
  const compare = usePcUi((s) => s.compare)
  const toggleCompare = usePcUi((s) => s.toggleCompare)
  const setHand = usePcUi((s) => s.setHand)
  const busy = usePcUi((s) => s.queue !== null)
  const { data: marks } = useMarks()
  const setMark = useSetMark()

  const p = mon.pokemon
  const mark = markOf(marks ?? {}, mon.key)
  const id = locId(mon.loc)
  const inCompare = compare.includes(id)
  const types = typesOf(p, speciesByDex)
  const fainted = isFainted(p)
  const evTotal = STAT_KEYS.reduce((sum, k) => sum + statAt(p.evs, k), 0)

  const where =
    mon.loc.kind === "party"
      ? t("inspector.locParty", { slot: mon.loc.index + 1 })
      : t("inspector.locBox", { box: (mon.loc.box ?? 0) + 1, slot: mon.loc.index + 1 })

  const onCompare = () => {
    const error = toggleCompare(id)
    if (error) toast(t(error, { max: MAX_COMPARE }), "info")
  }

  return (
    <>
      <Section title={where} aside={<CloseButton onClose={onClose} />}>
        <div className="flex gap-3.5">
          <div className="flex h-[6.5rem] w-[6.5rem] flex-none items-center justify-center rounded-xl border border-pc-line bg-white/[.04] pcq-999:pcig:h-14 pcq-999:pcig:w-14">
            <Sprite
              dex={p.dex}
              form={p.form}
              palette={p.palette}
              className={`h-[5.5rem] w-[5.5rem] pcq-999:pcig:h-12 pcq-999:pcig:w-12 ${fainted ? "grayscale" : ""}`}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h2 className="flex items-center gap-1.5 font-pc-display text-xl font-bold leading-tight text-pc-fg pcq-999:pcig:text-[1rem]">
              <span className="truncate">{names.pokemonName(p)}</span>
              <GenderIconFor pokemon={p} size={16} />
              {isShiny(p) && (
                <>
                  <Icon name="sparkles" size={16} fill="currentColor" className={TONE_TEXT.warn} />
                  <span className="sr-only">{t("slot.shiny")}</span>
                </>
              )}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-pc-fg-muted">
              <span className="font-pc-mono">#{String(p.dex).padStart(3, "0")}</span>
              {isNicknamed(p) && <span>{names.speciesName(p.species)}</span>}
              <Chip className="font-pc-mono">
                {t("detail.level")} {p.level}
              </Chip>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {types.map((ty) => (
                <TypeBadge key={ty} type={ty} />
              ))}
            </div>
            {(isLegendary(p) || fainted) && (
              <div className="flex flex-wrap gap-1.5">
                {isLegendary(p) && <Chip className={TONE_CHIP.warn}>{t("filters.statusToggles.legendary")}</Chip>}
                {fainted && <Chip className={TONE_CHIP.bad}>{t("inspector.fainted")}</Chip>}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button variant="accent" size="sm" disabled={busy} onClick={() => setHand(mon.loc)}>
            <Icon name="hand" size={14} />
            {t("inspector.pick")}
          </Button>
          <Button
            variant="neutral"
            size="sm"
            aria-pressed={mark.favorite}
            active={mark.favorite}
            activeClass={TONE_ACTIVE.bad}
            disabled={setMark.isPending}
            onClick={() => setMark.mutate({ key: mon.key, patch: { favorite: !mark.favorite } })}
          >
            <Icon name="heart" size={14} fill={mark.favorite ? "currentColor" : "none"} />
            {t("filters.statusToggles.favorite")}
          </Button>
          <Button
            variant="neutral"
            size="sm"
            aria-pressed={inCompare}
            active={inCompare}
            activeClass={TONE_ACTIVE.info}
            onClick={onCompare}
            className="pcq-699:hidden"
          >
            <Icon name="layers" size={14} />
            {t("inspector.compare")}
          </Button>
        </div>
      </Section>

      <Section title={t("inspector.summary")}>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-[0.8125rem]">
          <Fact label={t("detail.nature")}>{names.nature(p.nature)}</Fact>
          <Fact label={t("filters.ability")}>{names.ability(p.ability)}</Fact>
          <Fact label={t("detail.item")}>
            {hasItem(p) ? (
              <span className="flex items-center gap-1.5">
                <ItemDot pokemon={p} />
                {prettyItem(p.item)}
              </span>
            ) : (
              <span className="text-pc-fg-subtle">{t("detail.none")}</span>
            )}
          </Fact>
          <Fact label={t("inspector.ivTotal")}>
            <span className={`font-pc-mono ${ivPct(p) > 80 ? "text-pc-green" : ""}`}>{ivPct(p)}%</span>
          </Fact>
        </dl>
      </Section>

      <Section
        title={t("detail.stats")}
        aside={<span className="font-pc-mono text-[0.6875rem] text-pc-fg-subtle">{t("inspector.evTotal", { n: evTotal })}</span>}
      >
        <StatBars pokemon={p} />
      </Section>

      <Section title={t("detail.moves")}>
        <MovesGrid moves={p.moves} />
      </Section>

      <Section title={t("filters.types")}>
        <TypeMatchups types={types} />
      </Section>

      <Section title={t("inspector.tags")}>
        <TagEditor monKey={mon.key} />
      </Section>
    </>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.6875rem] text-pc-fg-subtle">{label}</dt>
      <dd className="truncate font-semibold text-pc-fg">{children}</dd>
    </div>
  )
}

function SelectionView({ picked, onClose }: { picked: Mon[]; onClose: () => void }) {
  const t = useTranslations("pc")
  const boxMeta = usePcUi((s) => s.boxMeta)
  const compare = usePcUi((s) => s.compare)
  const toggleCompare = usePcUi((s) => s.toggleCompare)
  const clearSelection = usePcUi((s) => s.clearSelection)
  const { mons } = useMons()
  const boxes = useBoxGrid(mons)
  const { data: marks } = useMarks()
  const bulkMark = useBulkMark()
  const { run, isRunning } = useMoveQueue()
  const [tag, setTag] = useState("")

  const n = picked.length
  const keys = picked.map((m) => m.key)
  const busy = isRunning || bulkMark.isPending
  const allFavorite = marks ? keys.every((k) => markOf(marks, k).favorite) : false

  const favorite = () => {
    if (busy) return
    bulkMark.mutate({ keys, favorite: !allFavorite })
  }

  const addTag = (raw: string) => {
    const clean = raw.trim()
    setTag("")
    if (!clean || busy) return
    bulkMark.mutate({ keys, addTags: [clean] })
    toast(`${t("filters.tag")} «${clean}» · ${n}`, "success")
  }

  const compareAll = () => {
    for (const m of picked) {
      const id = locId(m.loc)
      if (compare.includes(id)) continue
      const error = toggleCompare(id)
      if (error) {
        toast(t(error, { max: MAX_COMPARE }), "info")
        return
      }
    }
  }

  const moveTo = async (box: number) => {
    if (busy) return
    const { moves, placed, overflow } = planBulkMove(picked, box, boxes[box])
    if (!moves.length) {
      toast(t("toast.boxFull"), "error")
      return
    }
    const ok = await run(moves, `${t("bulk.moveTo")} ${boxName(boxMeta, box)}`)
    if (!ok) return
    toast(
      overflow > 0
        ? t("toast.movedOverflow", { count: placed, overflow })
        : t("toast.moved", { count: placed }),
      overflow > 0 ? "info" : "success",
    )
    clearSelection()
  }

  return (
    <>
      <Section title={t("inspector.selection")} aside={<CloseButton onClose={onClose} />}>
        <h2 className="font-pc-display text-xl font-bold text-pc-fg">{t("bulk.selected", { count: n })}</h2>
        <div className="flex flex-wrap items-center gap-0.5">
          {picked.slice(0, MAX_SPRITES).map((m) => (
            <Sprite key={locId(m.loc)} dex={m.pokemon.dex} form={m.pokemon.form} palette={m.pokemon.palette} className="h-9 w-9" />
          ))}
          {n > MAX_SPRITES && <Chip className="font-pc-mono">{t("inspector.more", { n: n - MAX_SPRITES })}</Chip>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="neutral" size="sm" disabled={busy} onClick={favorite}>
            <Icon name="heart" size={14} fill={allFavorite ? "currentColor" : "none"} />
            {allFavorite ? t("inspector.unfavoriteAll") : t("inspector.favoriteAll")}
          </Button>
          <Button variant="neutral" size="sm" disabled={n < 2} onClick={compareAll} className="pcq-699:hidden">
            <Icon name="layers" size={14} />
            {t("inspector.compare")}
          </Button>
        </div>
      </Section>

      <Section title={t("inspector.moveToBox")}>
        <div className="flex max-h-[15rem] flex-col overflow-y-auto rounded-pc-sm border border-pc-line p-1">
          {Array.from({ length: TOTAL_BOXES }, (_, i) => {
            const free = POKEMON_PER_BOX - (boxes[i]?.filter(Boolean).length ?? 0)
            return (
              <Button
                key={i}
                variant="ghost"
                size="sm"
                disabled={free === 0 || busy}
                onClick={() => void moveTo(i)}
                className="w-full justify-between"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="font-pc-mono text-[0.6875rem] text-pc-fg-subtle">{i + 1}</span>
                  <span className="truncate">{boxName(boxMeta, i)}</span>
                </span>
                <span className="flex-none text-[0.6875rem] text-pc-fg-subtle">{t("inspector.boxFree", { n: free })}</span>
              </Button>
            )
          })}
        </div>
        <p className="text-xs text-pc-fg-subtle">{t("inspector.moveHint")}</p>
      </Section>

      <Section title={t("inspector.tagSelection")}>
        <div className="flex gap-1.5">
          <Input
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addTag(tag)
            }}
            placeholder={t("inspector.newTag")}
            aria-label={t("inspector.newTag")}
            className="flex-1"
          />
          <Button variant="neutral" disabled={!tag.trim() || busy} onClick={() => addTag(tag)}>
            {t("inspector.add")}
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_TAGS.map((s) => (
            <ChipButton key={s} disabled={busy} onClick={() => addTag(s)}>
              <Icon name="plus" size={11} />
              {s}
            </ChipButton>
          ))}
        </div>
      </Section>

      <div className="px-4 py-3.5">
        <Button variant="ghost" size="sm" onClick={clearSelection}>
          {t("inspector.clearSelection")}
        </Button>
      </div>
    </>
  )
}
