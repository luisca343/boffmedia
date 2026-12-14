"use client"

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useParcela, useParcelas, useZonas } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Parcela } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { PLOT_FILL, PLOT_TONE, plotKey, townsOf, zonaInk } from "../../_utils/catastro"
import { townName } from "../../_utils/format"
import { Button, ChipGroup, Empty, Head, LoadError, Section, Skeleton, Tag, Why } from "../boletin"
import { MapaCanvas } from "../mapa/MapaCanvas"
import { useGobRegions } from "../mapa/useGobRegions"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { LinkButton } from "./LinkButton"
import { ReportDialog } from "./ReportDialog"

const ALL = "todos"

/**
 * Sede › Mapa: the plan of Teras for any citizen. Real plot polygons, a chip per town, and a panel for
 * the plot picked: its state, owner, zone rule, how it was acquired, its live auction or the reason it
 * was seized, and «Denunciar algo aquí» with the town and number already filled in. The reader's own
 * plot is picked when they arrive without one; `?id=<regionId>` picks any (a notice links to it).
 *
 * In the game window (the short container) the map takes the full width and the plot ficha slides over
 * from the right: it opens when a plot is picked and closes back to the map with its button or Esc, and
 * focus returns to the plot. Elsewhere the ficha stays beside the map.
 */
export function Mapa() {
  const t = useTranslations("boletin.sede.mapa")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { uuid } = useGobMe()
  const plots = useParcelas({ pageSize: 500 })
  const zonas = useZonas()
  const regions = useGobRegions()
  const [town, setTown] = useState(ALL)
  const [panelOpen, setPanelOpen] = useState(() => Boolean(params.get("id")))
  const wrapRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const focusPanel = useRef(false)

  const items = useMemo(() => plots.data?.items ?? [], [plots.data])
  const idParam = params.get("id")
  const mine = uuid ? items.find((p) => p.owner?.uuid === uuid) : undefined
  const selected = (idParam ? items.find((p) => p.regionId === idParam) : mine) ?? null
  // A picked plot always shows: a chip for another town gives way to «Todo Teras».
  const shownTown = town !== ALL && selected && selected.town !== town ? ALL : town
  const shown = shownTown === ALL ? items : items.filter((p) => p.town === shownTown)
  const towns = townsOf(items)

  const select = (p: Parcela) => {
    focusPanel.current = true
    setPanelOpen(true)
    router.push(`${pathname}?id=${encodeURIComponent(p.regionId)}`, { scroll: false })
  }

  // A link that arrives with a plot (a notice, the Registro) shows its ficha.
  useEffect(() => {
    if (idParam) setPanelOpen(true)
  }, [idParam])

  // The close button only has a box where the ficha slides over, so a box tells us which layout we are in.
  const slideOver = () => closeRef.current !== null && closeRef.current.offsetParent !== null
  useEffect(() => {
    if (focusPanel.current && panelOpen && slideOver()) closeRef.current?.focus()
    focusPanel.current = false
  }, [panelOpen, selected?.regionId])

  const closePanel = () => {
    const id = selected?.regionId
    setPanelOpen(false)
    if (id) wrapRef.current?.querySelector<SVGGElement>(`[data-plot-id="${CSS.escape(id)}"]`)?.focus()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && panelOpen && slideOver()) {
      e.stopPropagation()
      closePanel()
    }
  }

  if (plots.isLoading || zonas.isLoading || regions.isLoading) return <Skeleton />
  if (plots.isError || zonas.isError) {
    return <LoadError onRetry={() => void Promise.all([plots.refetch(), zonas.refetch()])} onBack={() => router.push(GOBIERNO_ROOT)} />
  }

  return (
    <>
      <header className="top">
        <div className="gb-grow">
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub")}</p>
        </div>
        {towns.length > 1 && (
          <ChipGroup
            label={t("chipsLabel")}
            value={shownTown}
            onChange={setTown}
            options={[{ id: ALL, label: t("chipAll"), count: items.length }, ...towns.map((id) => ({ id, label: townName(id), count: items.filter((p) => p.town === id).length }))]}
          />
        )}
      </header>
      <div className="page scroll" style={{ paddingTop: 0 }}>
        <div ref={wrapRef} onKeyDown={onKeyDown} className="in relative grid items-start gap-6 grid-cols-[minmax(0,1fr)_340px] gbq-short:grid-cols-1 gbq-phone:grid-cols-1">
          <div className="min-w-0">
            <div className="relative h-[540px] border border-[var(--i)] gbq-short:h-[320px]" role="group" aria-label={t("mapLabel")}>
              {regions.isError ? (
                <Empty title={t("regionsTitle")} body={t("regionsBody")} action={{ label: t("retry"), onClick: () => void regions.refetch() }} />
              ) : (
                <MapaCanvas parcelas={shown} regions={regions.data ?? []} zonas={zonas.data ?? []} selectedPlotId={selected?.regionId ?? null} onSelectPlot={select} />
              )}
            </div>
            <Legend />
          </div>
          <aside
            className={`min-w-0 border border-[var(--i)] bg-[var(--p)] p-[18px] gbq-short:absolute gbq-short:inset-y-0 gbq-short:right-0 gbq-short:z-10 gbq-short:w-[340px] gbq-short:max-w-full gbq-short:overflow-y-auto gbq-short:border-2 gbq-short:p-3.5 gbq-short:shadow-[-5px_0_0_rgba(26,24,20,.12)] gbq-short:transition-[transform,visibility] gbq-short:motion-reduce:transition-none ${panelOpen ? "" : "gbq-short:invisible gbq-short:translate-x-full"}`}
            aria-label={t("panelLabel")}
          >
            <div className="mb-2 hidden justify-end gbq-short:flex">
              <button ref={closeRef} type="button" className="btn sm" onClick={closePanel}>
                {t("closeFicha")}
              </button>
            </div>
            {selected ? (
              <PlotPanel key={selected.regionId} plot={selected} mine={Boolean(uuid) && selected.owner?.uuid === uuid} />
            ) : idParam ? (
              <>
                <h2 className="h3">{t("notFoundTitle")}</h2>
                <p className="mut" style={{ marginTop: 6 }}>
                  {t("notFoundBody")}
                </p>
              </>
            ) : (
              <>
                <h2 className="h3">{t("noneTitle")}</h2>
                <p className="mut" style={{ marginTop: 6 }}>
                  {t("noneBody")}
                </p>
              </>
            )}
          </aside>
        </div>
      </div>
    </>
  )
}

/** The four plot states by their tint, and the dashed zone outline. */
function Legend() {
  const t = useTranslations("boletin.sede.mapa")
  const tk = useTranslations("boletin.catastro.status")
  return (
    <div className="lgd" style={{ marginTop: 10 }}>
      {(["ocupada", "vacante", "subasta", "embargada"] as const).map((k) => (
        <span key={k}>
          <i style={{ background: PLOT_FILL[k], borderStyle: k === "vacante" ? "dashed" : undefined }} />
          {tk(k)}
        </span>
      ))}
      <span>
        <i style={{ background: "transparent", borderStyle: "dashed" }} />
        {t("legendZone")}
      </span>
    </div>
  )
}

/** One plot: the list row has the basics; the single read adds acquisition, embargo reason and the live auction. */
function PlotPanel({ plot, mine }: { plot: Parcela; mine: boolean }) {
  const t = useTranslations("boletin.sede.mapa")
  const tk = useTranslations("boletin.catastro.status")
  const tkind = useTranslations("boletin.catastro.kinds")
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const zonas = useZonas()
  const detail = useParcela(plot.regionId)
  const p = detail.data ?? plot
  const key = plotKey(p)
  const zona = zonas.data?.find((z) => z.id === p.zonaId) ?? null

  const report = citizenLock(me, { offline: shell.offline, money: true })
  const reportWhy = lockText(report)
  const openReport = () =>
    shell.openDialog((close) => (
      <ReportDialog
        initialTown={p.town}
        initialPlot={p.number}
        onClose={close}
        onDone={(code) => {
          shell.flash(t("flash.reported", { code }))
          router.push(`${hrefOf("tramites")}?id=${encodeURIComponent(code)}`)
        }}
      />
    ))

  return (
    <>
      <div className="hstack" style={{ alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <div className="kick">{townName(p.town)}</div>
          <h2 className="h2" style={{ marginTop: 4 }}>
            {t("plotTitle", { number: p.number })}
          </h2>
        </div>
        <Tag tone={PLOT_TONE[key]}>{tk(key)}</Tag>
      </div>

      <Section kicker={t("owner")}>
        {p.owner ? (
          <div className="who" style={{ marginTop: 8 }}>
            <Head name={p.owner.username} size={40} />
            <span>
              <Link className="nm plink text-[var(--i)]" href={`${hrefOf("registro")}?id=${encodeURIComponent(p.owner.uuid ?? "")}`}>
                {p.owner.username}
              </Link>
              {mine && (
                <>
                  <br />
                  <span className="nt">{t("mine")}</span>
                </>
              )}
            </span>
          </div>
        ) : (
          <div className="fv">{t("govOwner")}</div>
        )}
      </Section>

      <Section kicker={t("zone")}>
        {zona ? (
          <>
            <div className="fv">
              <span style={{ color: zonaInk(zona.kind) }}>{zona.name}</span> · {tkind(zona.kind)}
            </div>
            {zona.description && (
              <p className="mut" style={{ marginTop: 4 }}>
                {zona.description}
              </p>
            )}
          </>
        ) : (
          <div className="fv">{t("noZone")}</div>
        )}
      </Section>

      {p.owner && p.acquisition && (
        <Section kicker={t("acquisition")}>
          <div className="fv">
            {p.acquisition}
            {p.acquiredAt && <span className="mut"> · {format.dateTime(new Date(p.acquiredAt), { day: "numeric", month: "short", year: "numeric" })}</span>}
          </div>
          <p className="mut" style={{ marginTop: 4 }}>
            {t("acquisitionOnce")}
          </p>
        </Section>
      )}

      {key === "subasta" && (
        <Callout kicker={t("auctionKick")}>
          <p>{p.liveAuctionCode ? t("auctionText", { code: p.liveAuctionCode }) : t("auctionTextBare")}</p>
          {p.liveAuctionId != null && (
            <LinkButton tone="civ" size="sm" icon="subastas" className="mt-2" href={`${hrefOf("subastas")}?id=${p.liveAuctionId}`}>
              {t("goAuction")}
            </LinkButton>
          )}
        </Callout>
      )}
      {key === "vacante" && (
        <Callout kicker={t("vacantKick")}>
          <p>{t("vacantText")}</p>
        </Callout>
      )}
      {key === "embargada" && (
        <Callout kicker={t("seizedKick")}>
          {p.embargoReason && <p>{t("seizedReason", { reason: p.embargoReason })}</p>}
          <p>{t("seizedText")}</p>
        </Callout>
      )}

      <div className="hstack" style={{ marginTop: 16, flexWrap: "wrap" }}>
        <Button disabled={report.off} aria-describedby={reportWhy ? "gb-mapa-why" : undefined} onClick={openReport}>
          {t("report")}
        </Button>
        {reportWhy && <Why id="gb-mapa-why">{reportWhy}</Why>}
      </div>
    </>
  )
}

function Callout({ kicker, children }: { kicker: string; children: ReactNode }) {
  return (
    <div className="mt-3 border-l-[3px] border-[var(--i)] bg-[var(--hv)] px-3.5 py-3">
      <div className="kick">{kicker}</div>
      {children}
    </div>
  )
}
