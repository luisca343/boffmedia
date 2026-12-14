"use client"

import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useParcela, useSubasta, useSubastaBidders, useSubastas, useZonas } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import { useNow } from "../../_hooks/useNow"
import type { Subasta } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { plotHref } from "../../_utils/catastro"
import { timeLeft, townName } from "../../_utils/format"
import {
  type Chip,
  type Outcome,
  type Position,
  auctionRef,
  chipOfStatus,
  inChip,
  outcomeOf,
  positionOf,
  priceOf,
  sortAuctions,
  takesBids,
} from "../../_utils/subastas"
import { BackButton, Button, ChipGroup, DetailPane, Empty, Facts, GridHead, GridLine, Head, LoadError, Row, Rows, Section, Skeleton, Split, Stamp, Why, type Tone } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { BidDialog } from "./BidDialog"

const CHIPS: readonly Chip[] = ["curso", "mias", "cerradas"]
type TagKey = "leading" | "outbid" | "live" | "closing" | "won" | "sold" | "unsold" | "empty" | "cancelled"
const TAG_TONE: Record<TagKey, Tone> = { leading: "ok", outbid: "bad", live: "live", closing: "pend", won: "ok", sold: "neu", unsold: "neu", empty: "neu", cancelled: "bad" }

/** The word on a row and on the detail stamp: the player's own position first, then how the auction stands. */
function tagOf(s: Subasta, position: Position, now: number): TagKey {
  if (s.status === "live") return position === "leading" ? "leading" : position === "outbid" ? "outbid" : takesBids(s, now) ? "live" : "closing"
  if (position === "won") return "won"
  const outcome: Outcome = outcomeOf(s)
  return outcome === "sold" ? "sold" : outcome === "unsold" ? "unsold" : outcome === "empty" ? "empty" : "cancelled"
}

/**
 * Sede › Subastas: plots put up for auction by Urbanismo. Any citizen reads. The chips are En curso,
 * Con pujas tuyas and Cerradas, each with a count, and every row carries the player's position (Vas
 * ganando, Superado, Adjudicada a ti). The detail shows the leading bid, the closing time and the
 * bid history; «Pujar» opens a dialog that states the balance and the close first. Nothing is
 * charged by a bid: the leader pays once, when the auction closes. The open auction rides in
 * `?id=<numeric id>` (a notice links to it), shown to citizens as S-0004.
 */
export function Subastas() {
  const t = useTranslations("boletin.sede.subastas")
  const format = useFormatter()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const auctions = useSubastas({ pageSize: 100 })
  const { me, uuid, balance } = useGobMe()
  const now = useNow(30_000)
  const [picked, setPicked] = useState<Chip | null>(null)

  const items = useMemo(() => sortAuctions(auctions.data?.items ?? []), [auctions.data])
  const { bidders } = useSubastaBidders(items)
  const positions = useMemo(() => new Map(items.map((s) => [s.id, positionOf(s, uuid, bidders.get(s.id) ?? [])])), [items, uuid, bidders])
  const positionFor = (s: Subasta): Position => positions.get(s.id) ?? "none"

  const idParam = Number(params.get("id"))
  const linked = Number.isInteger(idParam) && idParam > 0 ? (items.find((s) => s.id === idParam) ?? null) : null
  // A link to a closed auction opens under Cerradas, one to a live one under En curso, until the reader picks a chip.
  const chip: Chip = picked ?? (linked ? chipOfStatus(linked) : "curso")
  const counts = Object.fromEntries(CHIPS.map((c) => [c, items.filter((s) => inChip(c, s, positionFor(s))).length])) as Record<Chip, number>
  const list = items.filter((s) => inChip(chip, s, positionFor(s)))
  // With no ?id the open auction is the first of the list, but a chip switch keeps the one already open while it is still listed.
  const [seen, setSeen] = useState<number | null>(null)
  const selected = linked ?? (params.get("id") ? null : (list.find((s) => s.id === seen) ?? list[0] ?? null))
  const selectedId = selected?.id ?? null
  useEffect(() => {
    if (!params.get("id") && selectedId != null) setSeen(selectedId)
  }, [params, selectedId])
  const select = (next: number | null) => router.push(next ? `${pathname}?id=${next}` : pathname, { scroll: false })

  if (auctions.isLoading) return <Skeleton />
  if (auctions.isError) return <LoadError onRetry={() => void auctions.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const money = (n: number) => `${format.number(n)} ₽`
  const when = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  const sub = uuid ? t("subBalance", { amount: money(balance) }) : me ? t("subNoIdentity") : ""
  const empty = {
    curso: { title: t("emptyCursoTitle"), body: t("emptyCursoBody") },
    mias: { title: t("emptyMiasTitle"), body: t("emptyMiasBody") },
    cerradas: { title: t("emptyCerradasTitle"), body: t("emptyCerradasBody") },
  }[chip]

  return (
    <Split
      open={Boolean(params.get("id") && selected)}
      listLabel={t("title")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          {sub && <p className="sub">{sub}</p>}
          <div style={{ marginTop: 12 }}>
            <ChipGroup label={t("chipsLabel")} options={CHIPS.map((id) => ({ id, label: t(`chips.${id}`), count: counts[id] }))} value={chip} onChange={(id) => setPicked(id as Chip)} />
          </div>
        </>
      }
      list={
        list.length === 0 ? (
          <Empty title={empty.title} body={empty.body} action={chip !== "curso" && counts.curso > 0 ? { label: t("seeLive"), onClick: () => setPicked("curso") } : undefined} />
        ) : (
          <Rows label={t("title")}>
            {list.map((s) => {
              const tag = tagOf(s, positionFor(s), now)
              const live = s.status === "live"
              return (
                <Row
                  key={s.id}
                  id={auctionRef(s.id)}
                  kind={t("kind")}
                  ink="var(--dep-urbanismo)"
                  title={t("plot", { number: s.number, town: townName(s.town) })}
                  meta={`${s.bidder ? t("metaBest", { amount: money(s.currentBid) }) : t("metaStart", { amount: money(s.startBid) })} · ${live ? t("closesOn", { date: when(s.endsAt) }) : t("closedOn", { date: when(s.endsAt) })}`}
                  status={t(`tag.${tag}`)}
                  tone={TAG_TONE[tag]}
                  wait={live && takesBids(s, now) ? timeLeft(s.endsAt) : undefined}
                  current={selected?.id === s.id}
                  onClick={() => select(s.id)}
                />
              )
            })}
          </Rows>
        )
      }
      detail={
        selected ? (
          <SubastaDetail key={selected.id} subasta={selected} position={positionFor(selected)} now={now} onBack={() => select(null)} />
        ) : (
          <main className="det">
            <Empty title={t("noneTitle")} body={t("noneBody")} />
          </main>
        )
      }
    />
  )
}

/** One auction: the figure to beat, who leads and when it closes, the facts and the bid history. The bar holds «Pujar». */
function SubastaDetail({ subasta, position, now, onBack }: { subasta: Subasta; position: Position; now: number; onBack: () => void }) {
  const t = useTranslations("boletin.sede.subastas")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me, uuid } = useGobMe()
  const router = useRouter()
  const detail = useSubasta(subasta.id)
  // The zone of the plot: the plot's own read says which, the zones list names it.
  const plot = useParcela(subasta.regionId)
  const zonas = useZonas()
  // The detail read carries the bid history; the list row is what shows until it lands.
  const s = detail.data ?? subasta
  const bids = detail.data?.recentBids ?? []
  const zona = zonas.data?.find((z) => z.id === plot.data?.zonaId) ?? null

  const money = (n: number) => `${format.number(n)} ₽`
  const date = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
  const live = s.status === "live"
  const open = takesBids(s, now)
  const outcome = outcomeOf(s)
  const tag = tagOf(s, position, now)
  const name = (b: { uuid: string; username?: string | null }) => (b.uuid === uuid ? t("bidsYou", { name: b.username ?? "—" }) : (b.username ?? "—"))

  const state = position === "leading" ? t("locks.leading") : !live ? t("locks.closed") : !open ? t("locks.ended") : null
  const lock = citizenLock(me, { offline: shell.offline, money: true, state })
  const why = lockText(lock)
  const bid = () =>
    shell.openDialog((close) => (
      <BidDialog subasta={s} onClose={close} onDone={(amount) => shell.flash(t("flash.bid", { amount: money(amount), code: auctionRef(s.id) }))} />
    ))

  const outcomeLine =
    outcome === "sold" && s.bidder
      ? position === "won"
        ? t("outcome.won", { amount: money(s.currentBid) })
        : t("outcome.sold", { name: s.bidder.username, amount: money(s.currentBid) })
      : outcome === "unsold" || outcome === "empty" || outcome === "cancelled"
        ? t(`outcome.${outcome}`)
        : null

  return (
    <DetailPane
      bar={
        live ? (
          <>
            <Button tone="civ" icon="subastas" disabled={lock.off} aria-describedby={why ? "gb-subasta-why" : undefined} onClick={bid}>
              {t("bid")}
            </Button>
            {why && <Why id="gb-subasta-why">{why}</Why>}
          </>
        ) : undefined
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <Stamp tone={TAG_TONE[tag]}>{t(`tag.${tag}`)}</Stamp>
      <div className="kick" style={{ color: "var(--dep-urbanismo)", fontWeight: 600, marginTop: 6 }}>
        {t("detailKicker", { code: auctionRef(s.id) })}
      </div>
      <h2 className="h2" style={{ margin: "8px 0 6px" }}>
        {t("plot", { number: s.number, town: townName(s.town) })}
      </h2>
      <div className="mt-3.5 flex flex-wrap items-start justify-between gap-4 border-2 border-[var(--i)] bg-[var(--p)] px-[18px] py-4">
        <div>
          <div className="kick">{live ? (s.bidder ? t("priceBest") : t("priceStart")) : outcome === "sold" ? t("priceFinal") : s.bidder ? t("priceBest") : t("priceStart")}</div>
          <div className="serif text-[34px] font-semibold leading-none tabular-nums gbq-short:text-[26px]">{money(priceOf(s))}</div>
          {s.bidder && (
            <div className="hstack" style={{ marginTop: 8, gap: 8 }}>
              <Head name={s.bidder.username} size={24} />
              <span className="gb-b">{name(s.bidder)}</span>
            </div>
          )}
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="gb-b">{live ? t("closes", { date: date(s.endsAt) }) : t("closed", { date: date(s.endsAt) })}</div>
          {live && <div className="mono mut" style={{ fontSize: 12.5 }}>{open ? t("left", { time: timeLeft(s.endsAt) }) : t("overdue")}</div>}
        </div>
      </div>
      {outcomeLine && <p className="gb-b" style={{ marginTop: 12, maxWidth: "68ch" }}>{outcomeLine}</p>}
      <div className="mt-4 border-t-2 border-[var(--i)]">
        <Facts
          items={[
            { label: t("facts.plot"), value: t("plot", { number: s.number, town: townName(s.town) }) },
            { label: t("facts.zone"), value: zona?.name ?? "—" },
            { label: t("facts.start"), value: money(s.startBid) },
            { label: t("facts.pay"), value: t("facts.payValue") },
            ...(s.reason ? [{ label: t("facts.reason"), value: s.reason }] : [{ label: t("facts.bids"), value: String(s.bids) }]),
          ]}
        />
      </div>
      <div style={{ marginTop: 12 }}>
        <Button size="sm" icon="mapa" onClick={() => router.push(plotHref(s.regionId))}>
          {t("seeOnMap")}
        </Button>
      </div>
      <Section kicker={t("bidsTitle")}>
        {bids.length === 0 ? (
          <p className="mut">{s.bids > 0 && detail.isLoading ? "…" : t("bidsNone")}</p>
        ) : (
          <>
            <div role="table" aria-label={t("bidsTitle")}>
              <GridHead columns="minmax(0, 1.2fr) minmax(0, 1.4fr) auto">
                <span>{t("bidsWhen")}</span>
                <span>{t("bidsWho")}</span>
                <span style={{ textAlign: "right" }}>{t("bidsAmount")}</span>
              </GridHead>
              {bids.map((b) => (
                <GridLine key={b.id} columns="minmax(0, 1.2fr) minmax(0, 1.4fr) auto">
                  <span className="mut">{date(b.createdAt)}</span>
                  <span className="gb-b ell">{name(b.bidder)}</span>
                  <span className="gb-b num" style={{ textAlign: "right" }}>
                    {money(b.amount)}
                  </span>
                </GridLine>
              ))}
            </div>
            {s.bids > bids.length && <p className="mut" style={{ marginTop: 6 }}>{t("bidsLast", { count: bids.length })}</p>}
          </>
        )}
      </Section>
    </DetailPane>
  )
}
