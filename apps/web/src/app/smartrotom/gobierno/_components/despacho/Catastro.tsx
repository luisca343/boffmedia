"use client"

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useParcelas, useSubastas, useZonas } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Parcela, Subasta, Zona } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { PLOT_FILL, PLOT_STATUSES, PLOT_TONE, filterPlots, plotKey, townsOf, zonaInk, type PlotKey } from "../../_utils/catastro"
import { townName } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { outcomeOf, sortAuctions } from "../../_utils/subastas"
import { Button, ChipGroup, Empty, LoadError, LoadMore, Row, Rows, Skeleton, Split, Tabs, Tag, Why, type ChipOption, type Tone } from "../boletin"
import { MapaCanvas } from "../mapa/MapaCanvas"
import { useGobRegions } from "../mapa/useGobRegions"
import { useLockText, useShell } from "../shell/ShellContext"
import { ConvokeAuctionDialog } from "./ConvokeAuctionDialog"
import { PlotFicha } from "./PlotFicha"
import { ZonaEditDialog } from "./ZonaEditDialog"

type TabId = "mapa" | "parcelas" | "zonas" | "subastas"
const TABS: TabId[] = ["mapa", "parcelas", "zonas", "subastas"]
const PAGE = 50
const ALL_TOWNS = "todos"

/**
 * Despacho › Catastro: the register of plots and zones. Four tabs (`?tab=`): Mapa and Parcelas show a
 * plot's ficha beside them (`?id=<regionId>`), Zonas edits a zone's name, town, kind and rule, and
 * Subastas lists the plot auctions with «Convocar subasta». Reading is open to every officer; each
 * action is gated by the rank table and prints its reason beside it when it is closed.
 */
export function Catastro() {
  const t = useTranslations("boletin.despacho.catastro")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const plots = useParcelas({ pageSize: 500 })
  const zonas = useZonas()
  const tab: TabId = TABS.find((id) => id === params.get("tab")) ?? "mapa"
  const id = params.get("id")

  const items = useMemo(() => plots.data?.items ?? [], [plots.data])
  const zones = useMemo(() => zonas.data ?? [], [zonas.data])

  const link = (nextTab: TabId, nextId: string | null) => {
    const q = new URLSearchParams()
    if (nextTab !== "mapa") q.set("tab", nextTab)
    if (nextId && (nextTab === "mapa" || nextTab === "parcelas")) q.set("id", nextId)
    const s = q.toString()
    return s ? `${pathname}?${s}` : pathname
  }
  const go = (next: string) => router.push(link(next as TabId, id), { scroll: false })
  const select = (next: string | null) => router.push(link(tab, next), { scroll: false })

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="top">
        <div className="gb-grow">
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub")}</p>
        </div>
      </header>
      <Tabs label={t("tabsLabel")} idBase="gb-catastro" items={TABS.map((x) => ({ id: x, label: t(`tabs.${x}`) }))} value={tab} onChange={go} />
      <div role="tabpanel" id="gb-catastro-panel" aria-labelledby={`gb-catastro-${tab}`} className="flex min-h-0 flex-1 flex-col">
        {plots.isLoading || zonas.isLoading ? (
          <Skeleton />
        ) : plots.isError || zonas.isError ? (
          <LoadError onRetry={() => void Promise.all([plots.refetch(), zonas.refetch()])} onBack={() => router.push(GOBIERNO_ROOT)} />
        ) : tab === "mapa" ? (
          <MapaTab plots={items} zonas={zones} id={id} onSelect={select} />
        ) : tab === "parcelas" ? (
          <ParcelasTab plots={items} zonas={zones} id={id} onSelect={select} />
        ) : tab === "zonas" ? (
          <ZonasTab plots={items} zonas={zones} />
        ) : (
          <SubastasTab />
        )}
      </div>
    </div>
  )
}

/** The ficha of the open plot, or the empty state that says what to press. */
function Ficha({ plots, zonas, id, onBack }: { plots: Parcela[]; zonas: Zona[]; id: string | null; onBack: () => void }) {
  const t = useTranslations("boletin.despacho.catastro.ficha")
  const plot = id ? (plots.find((p) => p.regionId === id) ?? null) : null
  if (plot) return <PlotFicha key={plot.regionId} plot={plot} zona={zonas.find((z) => z.id === plot.zonaId) ?? null} zonas={zonas} onBack={onBack} />
  return (
    <main className="det">
      <Empty title={id ? t("notFoundTitle") : t("noneTitle")} body={id ? t("notFoundBody") : t("noneBody")} />
    </main>
  )
}

// ─── Mapa ─────────────────────────────────────────────────────────────────────

function MapaTab({ plots, zonas, id, onSelect }: { plots: Parcela[]; zonas: Zona[]; id: string | null; onSelect: (id: string | null) => void }) {
  const t = useTranslations("boletin.despacho.catastro.mapa")
  const tk = useTranslations("boletin.catastro.status")
  const regions = useGobRegions()
  const open = Boolean(id && plots.some((p) => p.regionId === id))
  // In the game window the ficha slides over the map (.gb-slide): Esc or «Atrás» closes it and focus returns to the plot.
  const root = useRef<HTMLDivElement>(null)
  const focusFicha = useRef(false)
  const backBtn = () => {
    const el = root.current?.querySelector<HTMLElement>(".back")
    return el && el.offsetParent !== null ? el : null
  }
  useEffect(() => {
    if (focusFicha.current && open) backBtn()?.focus()
    focusFicha.current = false
  }, [open, id])
  const close = () => {
    const was = id
    onSelect(null)
    if (was) root.current?.querySelector<SVGGElement>(`[data-plot-id="${CSS.escape(was)}"]`)?.focus()
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape" || !open || e.defaultPrevented || (e.target as HTMLElement).closest('[role="dialog"]') || !backBtn()) return
    e.stopPropagation()
    close()
  }

  return (
    <div ref={root} onKeyDown={onKeyDown} className="gb-slide flex min-h-0 flex-1 flex-col">
    <Split
      open={open}
      listLabel={t("label")}
      header={
        <>
          <div className="lgd">
            {PLOT_STATUSES.map((k) => (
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
          <p className="hint" style={{ margin: "10px 0 12px" }}>
            {t("hint")}
          </p>
        </>
      }
      list={
        <div className="h-[460px] gbq-short:h-[280px]">
          {regions.isLoading ? (
            <Skeleton />
          ) : regions.isError ? (
            <Empty title={t("regionsTitle")} body={t("regionsBody")} action={{ label: t("retry"), onClick: () => void regions.refetch() }} />
          ) : (
            <MapaCanvas
              parcelas={plots}
              regions={regions.data ?? []}
              zonas={zonas}
              selectedPlotId={id}
              onSelectPlot={(p) => {
                focusFicha.current = true
                onSelect(p.regionId)
              }}
            />
          )}
        </div>
      }
      detail={<Ficha plots={plots} zonas={zonas} id={id} onBack={close} />}
    />
    </div>
  )
}

// ─── Parcelas ─────────────────────────────────────────────────────────────────

function ParcelasTab({ plots, zonas, id, onSelect }: { plots: Parcela[]; zonas: Zona[]; id: string | null; onSelect: (id: string | null) => void }) {
  const t = useTranslations("boletin.despacho.catastro.parcelas")
  const tk = useTranslations("boletin.catastro.status")
  const [town, setTown] = useState(ALL_TOWNS)
  const [status, setStatus] = useState<PlotKey | "todas">("todas")
  const [q, setQ] = useState("")
  const [pages, setPages] = useState(1)

  const towns = townsOf(plots)
  const list = useMemo(() => filterPlots(plots, { town, status, q }), [plots, town, status, q])
  const shown = list.slice(0, pages * PAGE)
  const filtered = town !== ALL_TOWNS || status !== "todas" || q.trim() !== ""
  const reset = () => {
    setTown(ALL_TOWNS)
    setStatus("todas")
    setQ("")
    setPages(1)
  }
  const zonaOf = (p: Parcela) => zonas.find((z) => z.id === p.zonaId)

  // Counts follow the other filter, so a chip never promises rows the other chips hide.
  const townOptions: ChipOption[] = [
    { id: ALL_TOWNS, label: t("townAll"), count: filterPlots(plots, { town: ALL_TOWNS, status, q }).length },
    ...towns.map((v) => ({ id: v, label: townName(v), count: filterPlots(plots, { town: v, status, q }).length })),
  ]
  const statusOptions: ChipOption[] = [
    { id: "todas", label: t("statusAll"), count: filterPlots(plots, { town, status: "todas", q }).length },
    ...PLOT_STATUSES.map((k) => ({ id: k, label: tk(k), count: filterPlots(plots, { town, status: k, q }).length })),
  ]

  return (
    <Split
      open={Boolean(id && plots.some((p) => p.regionId === id))}
      listLabel={t("label")}
      header={
        <>
          <ChipGroup label={t("townsLabel")} options={townOptions} value={town} onChange={(v) => { setTown(v); setPages(1) }} />
          <div style={{ marginTop: 6 }}>
            <ChipGroup label={t("statusLabel")} options={statusOptions} value={status} onChange={(v) => { setStatus(v as PlotKey | "todas"); setPages(1) }} />
          </div>
          <input
            className="inp"
            style={{ height: 36, marginTop: 10 }}
            value={q}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            onChange={(e) => {
              setQ(e.target.value)
              setPages(1)
            }}
          />
        </>
      }
      list={
        list.length === 0 ? (
          <Empty
            title={filtered ? t("noMatchTitle") : t("emptyTitle")}
            body={filtered ? t("noMatchBody") : t("emptyBody")}
            action={filtered ? { label: t("clearFilters"), onClick: reset } : undefined}
          />
        ) : (
          <>
            <Rows label={t("label")}>
              {shown.map((p) => {
                const key = plotKey(p)
                const zona = zonaOf(p)
                return (
                  <Row
                    key={p.regionId}
                    id={`Nº ${p.number}`}
                    kind={townName(p.town)}
                    ink={zona ? zonaInk(zona.kind) : undefined}
                    title={p.owner?.username ?? t("noOwner")}
                    meta={zona?.name}
                    status={tk(key)}
                    tone={PLOT_TONE[key]}
                    current={id === p.regionId}
                    onClick={() => onSelect(p.regionId)}
                  />
                )
              })}
            </Rows>
            {list.length > shown.length && <LoadMore count={PAGE} onClick={() => setPages((n) => n + 1)} />}
          </>
        )
      }
      detail={<Ficha plots={plots} zonas={zonas} id={id} onBack={() => onSelect(null)} />}
    />
  )
}

// ─── Zonas ────────────────────────────────────────────────────────────────────

function ZonasTab({ plots, zonas }: { plots: Parcela[]; zonas: Zona[] }) {
  const t = useTranslations("boletin.despacho.catastro.zonas")
  const tkind = useTranslations("boletin.catastro.kinds")
  const tf = useTranslations("boletin.despacho.flash")
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const edit = gate(me, "zona", { offline: shell.offline, money: true })
  const why = lockText(edit)
  const towns = useMemo(() => townsOf([...plots, ...zonas]), [plots, zonas])
  const sorted = useMemo(() => [...zonas].sort((a, b) => a.town.localeCompare(b.town) || a.name.localeCompare(b.name)), [zonas])

  const open = (z: Zona | null) =>
    shell.openDialog((close) => <ZonaEditDialog zona={z} towns={towns} onClose={close} onDone={(name) => shell.flash(tf(z ? "zoneSaved" : "zoneCreated", { name }))} />)

  return (
    <div className="page scroll">
      <div className="in">
        <div className="kick">{t("title")}</div>
        <p className="hint" style={{ margin: "8px 0 4px" }}>
          {t("hint")}
        </p>
        <div style={{ margin: "6px 0" }}>
          <Button size="sm" tone="pri" icon="plus" disabled={edit.off} aria-describedby={why ? "gb-zonas-why" : undefined} onClick={() => open(null)}>
            {t("create")}
          </Button>
        </div>
        {why && (
          <div style={{ margin: "6px 0" }}>
            <Why id="gb-zonas-why">{why}</Why>
          </div>
        )}
        {sorted.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          <div className="tscroll">
            <table className="tb" aria-label={t("title")}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: "26%" }}>{t("zone")}</th>
                  <th scope="col" style={{ width: "34%" }}>{t("rule")}</th>
                  <th scope="col" style={{ width: "14%" }}>{t("kind")}</th>
                  <th scope="col" className="r" style={{ width: "10%" }}>{t("plots")}</th>
                  <th scope="col" style={{ width: "16%" }}>
                    <span className="sr-only">{t("actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((z) => (
                  <tr key={z.id}>
                    <td>
                      <span className="serif gb-b" style={{ fontSize: 16 }}>{z.name}</span>
                      <br />
                      <span className="mut" style={{ fontSize: 13 }}>{townName(z.town)}</span>
                    </td>
                    <td style={{ fontSize: 14 }}>{z.description || <span className="mut">{t("noRule")}</span>}</td>
                    <td>
                      <span className="tag" style={{ color: zonaInk(z.kind) }}>{tkind.has(z.kind) ? tkind(z.kind) : z.kind}</span>
                    </td>
                    <td className="num gb-b r">{plots.filter((p) => p.zonaId === z.id).length}</td>
                    <td>
                      <Button size="sm" icon="edit" disabled={edit.off} aria-describedby={why ? "gb-zonas-why" : undefined} onClick={() => open(z)}>
                        {t("edit")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Subastas ─────────────────────────────────────────────────────────────────

const AUCTION_TONE: Record<"live" | "sold" | "unsold" | "empty" | "cancelled", Tone> = { live: "live", sold: "ok", unsold: "neu", empty: "neu", cancelled: "bad" }

function SubastasTab() {
  const t = useTranslations("boletin.despacho.catastro.subastas")
  const ts = useTranslations("boletin.sede.subastas")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const auctions = useSubastas({ pageSize: 100 })
  const convoke = gate(me, "subasta", { offline: shell.offline, money: true })
  const why = lockText(convoke)
  const list = useMemo(() => sortAuctions<Subasta>(auctions.data?.items ?? []), [auctions.data])

  const money = (n: number) => `${format.number(n)} ₽`
  const when = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  const open = () =>
    shell.openDialog((close) => <ConvokeAuctionDialog onClose={close} onDone={(code, plot) => shell.flash(tf("auctionConvoked", { code, plot }))} />)

  return (
    <div className="page scroll">
      <div className="in">
        <div className="hstack">
          <span className="kick gb-grow">{t("title")}</span>
          <Button size="sm" tone="pri" icon="plus" disabled={convoke.off} aria-describedby={why ? "gb-subastas-why" : undefined} onClick={open}>
            {t("convoke")}
          </Button>
        </div>
        {why && (
          <div style={{ margin: "6px 0" }}>
            <Why id="gb-subastas-why">{why}</Why>
          </div>
        )}
        {auctions.isLoading ? (
          <Skeleton />
        ) : auctions.isError ? (
          <LoadError onRetry={() => void auctions.refetch()} />
        ) : list.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          <div className="tscroll" style={{ marginTop: 8 }}>
            <table className="tb" aria-label={t("title")}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: "32%" }}>{t("case")}</th>
                  <th scope="col" style={{ width: "22%" }}>{t("best")}</th>
                  <th scope="col" style={{ width: "20%" }}>{t("closing")}</th>
                  <th scope="col" style={{ width: "14%" }}>{t("status")}</th>
                  <th scope="col" style={{ width: "12%" }}>
                    <span className="sr-only">{t("actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => {
                  const state = s.status === "live" ? "live" : outcomeOf(s)
                  const tag = state === "live" || state === "sold" || state === "unsold" || state === "empty" || state === "cancelled" ? state : "cancelled"
                  return (
                    <tr key={s.id}>
                      <td>
                        <span className="mono gb-b" style={{ fontSize: 13 }}>{s.code}</span>
                        <br />
                        <span style={{ fontSize: 14.5 }}>{ts("plot", { number: s.number, town: townName(s.town) })}</span>
                      </td>
                      <td className="num">{s.bidder ? `${money(s.currentBid)} · ${s.bidder.username}` : t("noBids", { amount: money(s.startBid) })}</td>
                      <td className="mut" style={{ fontSize: 13.5 }}>{s.status === "live" ? when(s.endsAt) : t("closedOn", { date: when(s.endsAt) })}</td>
                      <td>
                        <Tag tone={AUCTION_TONE[tag]}>{ts(`tag.${tag}`)}</Tag>
                      </td>
                      <td>
                        <Button size="sm" onClick={() => router.push(`${hrefOf("despacho/casos")}?id=${encodeURIComponent(s.code)}`)}>
                          {t("viewCase")}
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
