"use client"

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { ChevronDownIcon } from "@boffmedia/ui"
import { useRotomRequestGated } from "@/hooks/useRotomRequest"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBoffSession } from "@/services/useBoffSession"
import type { Registry } from "@/types/pokedex"
import { captureStreak, dayKey, registriesWindow, weekActivity, type RegistryRow } from "../_utils/captureLog"
import { useDexBreakdown } from "../_hooks/useDexBreakdown"
import { useFavorites } from "../_hooks/useFavorites"
import { useGoals } from "../_hooks/useGoals"
import { generationLabel, regionName } from "../_utils/generation"
import { milestone } from "../_utils/inicio"
import { DexHomeStyles } from "../_components/DexHomeStyles"
import { CaptureTimeline } from "../_components/CaptureTimeline"
import { GoalsCard } from "../_components/GoalsCard"
import { CaptureCalendar, MilestonesPanel, ProgressFigures, useMilestoneItems } from "./_components/MineJournal"
import { ProgressIndex, type IndexItem } from "./_components/ProgressIndex"
import { RegionPage } from "./_components/RegionPage"
import { FollowingPage } from "./_components/FollowingPage"
import { paginaParam, parsePagina, RESUMEN, samePagina, type FlatPage, type Pagina } from "./_utils/progreso"

/**
 * Progreso: the index on the left (Resumen, the regions with meters, Seguimiento, Diario, Días de captura,
 * Objetivos, Hitos) and the chosen page beside it. The page lives in `?pagina=` (history.replaceState, no
 * navigation) so a region can be linked from Inicio. It fills the area under the band; the index and the
 * page scroll on their own.
 */
export default function MyPokedexPage() {
  return (
    <Suspense fallback={null}>
      <Progreso />
    </Suspense>
  )
}

function Progreso() {
  const t = useTranslations("pokedex")
  const params = useSearchParams()
  const uuid = useRotomUuid()
  const { status } = useBoffSession()
  const signedOut = status === "unauthenticated" || (status === "authenticated" && !uuid)
  const { breakdown } = useDexBreakdown()
  const favorites = useFavorites()
  const [goals] = useGoals()
  // Last 90 days, capped at 500 rows: enough for the calendar, exact week totals and the streak.
  const window90 = useMemo(() => registriesWindow(), [])
  const registriesReq = useRotomRequestGated<Registry[]>(Boolean(uuid), PokemonService.getPokedexRegistries, uuid, window90)
  const registries = registriesReq.data as RegistryRow[] | undefined
  const loading = !signedOut && (status === "loading" || registriesReq.isLoading)
  const week = useMemo(() => weekActivity(registries ?? []), [registries])
  const streak = useMemo(() => captureStreak(registries ?? []), [registries])
  const milestones = useMilestoneItems(breakdown)

  const [pagina, setPagina] = useState<Pagina>(() => parsePagina(params?.get("pagina")))
  // The address may change under us (a link from Inicio, Back): follow it.
  const fromUrl = params?.get("pagina")
  useEffect(() => {
    setPagina((prev) => {
      const next = parsePagina(fromUrl)
      return samePagina(prev, next) ? prev : next
    })
  }, [fromUrl])

  const select = useCallback((next: Pagina) => {
    setPagina(next)
    const url = new URL(window.location.href)
    if (samePagina(next, RESUMEN)) url.searchParams.delete("pagina")
    else url.searchParams.set("pagina", paginaParam(next))
    const href = `${url.pathname}${url.search}${url.hash}`
    if (href !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(window.history.state, "", href)
  }, [])

  const captureDays = useMemo(() => new Set((registries ?? []).filter((r) => r.caughtAt).map((r) => dayKey(new Date(r.caughtAt as string | number)))).size, [registries])
  const flat = (page: FlatPage): Pagina => ({ kind: "flat", page })

  const top: IndexItem[] = [{ pagina: flat("resumen"), label: t("progreso.resumen") }]
  const regions: IndexItem[] = (breakdown?.gens ?? []).map((g) => {
    const region = regionName(t, g.gen) ?? generationLabel(t, g.gen)
    return {
      pagina: { kind: "region", gen: g.gen },
      label: region,
      count: `${g.caught}/${g.total}`,
      meter: g.total > 0 ? Math.min(100, (g.caught / g.total) * 100) : 0,
      aria: t("you.regionAria", { region, caught: g.caught, total: g.total }),
    }
  })
  const rest: IndexItem[] = [
    { pagina: flat("seguimiento"), label: t("progreso.seguimiento"), count: favorites.length },
    { pagina: flat("diario"), label: t("progreso.diario"), count: registries ? registries.length : undefined },
    { pagina: flat("dias"), label: t("progreso.dias"), count: registries ? captureDays : undefined },
    { pagina: flat("objetivos"), label: t("progreso.objetivos"), count: goals.length },
    { pagina: flat("hitos"), label: t("progreso.hitos"), count: breakdown ? milestones.filter((m) => m.done).length : undefined },
  ]

  // A region the catalogue does not know reads as Resumen (the address is left alone).
  const knownRegion = pagina.kind === "region" && breakdown?.gens.some((g) => g.gen === pagina.gen)
  const shown: Pagina = pagina.kind === "region" && breakdown && !knownRegion ? RESUMEN : pagina

  let body: ReactNode
  if (shown.kind === "flat" && shown.page === "seguimiento") body = <FollowingPage />
  else if (signedOut) body = <p className="m-0 text-[14px] text-pk-tx-2">{t("sidebar.progressSignedOut")}</p>
  else if (shown.kind === "region") body = breakdown ? <RegionPage gen={shown.gen} breakdown={breakdown} /> : <Loading label={t("progreso.loading")} />
  else {
    switch (shown.page) {
      case "diario":
        body = (
          <Block id="prog-diario" title={t("progreso.diario")}>
            <CaptureTimeline registries={registries} loading={loading} signedOut={signedOut} maxRows={24} />
          </Block>
        )
        break
      case "dias":
        body = (
          <Block id="prog-dias" title={t("progreso.dias")}>
            <CaptureCalendar registries={registries} loading={loading} />
          </Block>
        )
        break
      case "objetivos":
        body = (
          <Block id="prog-objetivos" title={t("progreso.objetivos")}>
            <GoalsCard breakdown={breakdown} week={week} streak={streak.days} />
          </Block>
        )
        break
      case "hitos":
        body = (
          <Block id="prog-hitos" title={t("progreso.hitos")}>
            {breakdown ? <MilestonesPanel items={milestones} /> : <Loading label={t("progreso.loading")} />}
          </Block>
        )
        break
      default: {
        const next = breakdown ? milestone(breakdown.species.caught, breakdown.species.total) : null
        body = (
          <Block id="prog-resumen" title={t("progreso.resumen")}>
            <ProgressFigures breakdown={breakdown} registries={registries} streakDays={streak.days} />
            <p className="m-0 min-h-5 text-[14px] text-pk-tx-2">
              {next === "complete" ? t("you.complete") : next ? t("you.milestone", { left: next.left, goal: next.goal }) : ""}
            </p>
            {/* The page's lower half: what the player caught last, with the way to the whole diary. */}
            <section aria-labelledby="prog-latest" className="flex min-w-0 flex-col gap-3">
              <div className="flex items-baseline justify-between gap-4 border-b border-pk-ln-2 pb-2">
                <h3 id="prog-latest" className="m-0 font-pc-display text-[16px] font-bold text-pk-tx-1">
                  {t("progreso.latest")}
                </h3>
                <button type="button" onClick={() => select(flat("diario"))} className="pk-link text-[13px] font-semibold">
                  {t("progreso.seeDiary")}
                </button>
              </div>
              <CaptureTimeline registries={registries} loading={loading} signedOut={signedOut} maxRows={4} />
            </section>
          </Block>
        )
      }
    }
  }

  return (
    <div className="dex-scope grid h-full min-h-0 grid-cols-[15.5rem_minmax(0,1fr)] pk-compact:grid-cols-[12.5rem_minmax(0,1fr)]">
      <DexHomeStyles />
      <IndexScroller current={shown}>
        <h1 className="m-0 px-2.5 font-pc-display text-[22px] font-bold text-pk-tx-1">{t("mine.title")}</h1>
        <ProgressIndex current={shown} top={top} regions={regions} rest={rest} onSelect={select} />
      </IndexScroller>
      <div className="min-h-0 min-w-0 overflow-auto p-5 pk-compact:p-4">{body}</div>
    </div>
  )
}

/**
 * The index column: it scrolls on its own, a fade and a chevron say there is more below, and the open
 * page's item is brought into view when the page changes (only this scroller moves, never the app frame).
 */
function IndexScroller({ current, children }: { current: Pagina; children: ReactNode }) {
  const t = useTranslations("pokedex")
  const box = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  const measure = useCallback(() => {
    const el = box.current
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4)
  }, [])

  useLayoutEffect(() => {
    const el = box.current
    const active = el?.querySelector<HTMLElement>('[aria-current="page"]')
    if (el && active) {
      const a = active.getBoundingClientRect()
      const c = el.getBoundingClientRect()
      if (a.bottom > c.bottom - 24) el.scrollTop += a.bottom - c.bottom + 24
      else if (a.top < c.top + 8) el.scrollTop -= c.top - a.top + 8
    }
    measure()
  }, [current, measure])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [measure])

  return (
    <div className="relative min-h-0 border-r border-pk-ln-1">
      <div ref={box} onScroll={measure} className={`flex h-full min-h-0 flex-col gap-3 overflow-auto p-4 pk-compact:p-3 [scrollbar-width:thin] ${more ? "[mask-image:linear-gradient(to_bottom,#000_calc(100%-2.75rem),transparent)]" : ""}`}>
        {children}
      </div>
      {more && (
        <div aria-hidden="true" data-more className="pointer-events-none absolute inset-x-0 bottom-1 flex justify-center text-pk-tx-2" title={t("progreso.more")}>
          <ChevronDownIcon className="h-4 w-4" />
        </div>
      )}
    </div>
  )
}

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-4">
      <h2 id={id} className="m-0 font-pc-display text-[22px] font-bold text-pk-tx-1">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="pk-sk block h-40" />
    </div>
  )
}
