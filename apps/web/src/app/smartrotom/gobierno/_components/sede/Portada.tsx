"use client"

import { useMemo } from "react"
import { useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "next-intl"
import { GobiernoService } from "@/services/api/smartrotom/gobiernoService"
import { gobKeys, useAnuncios, useBuscados, useConsultas, useEventos, useSubastaBidders, useSubastas } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import { useTramites } from "../../_hooks/useTramites"
import type { Buscado, Paged } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { isConsultaOpen } from "../../_utils/consultas"
import { PHASE_TONE, isOpenPhase, phaseOf, relevantDate, sortEventos } from "../../_utils/eventos"
import { townName } from "../../_utils/format"
import { mapPaged, normalizeBuscado } from "../../_utils/personRef"
import { auctionRef, positionOf, priceOf, takesBids } from "../../_utils/subastas"
import { timeLeft } from "../../_utils/format"
import { Button, Head, LoadError, Skeleton, Tag, Why } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { ReportDialog } from "./ReportDialog"
import { dueAt, headline, isLate } from "./tramiteMeta"

/** The announcement's first paragraph, cut to a standfirst. */
function standfirst(body: string, max = 220): string {
  const first = body.trim().split(/\n\s*\n/)[0]?.replace(/\s+/g, " ") ?? ""
  return first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first
}

/** Orders of capture against this player, from the public wanted list. */
function useWantedAgainstMe(uuid: string | null) {
  const q = { player: uuid ?? "", status: "active", pageSize: 10 }
  return useQuery({
    queryKey: gobKeys.buscados(q),
    enabled: Boolean(uuid),
    queryFn: () => GobiernoService.buscados(q).then((d) => mapPaged(d, normalizeBuscado)) as Promise<Paged<Buscado>>,
  })
}

type Matter = { key: string; title: string; meta: string; cta?: string; civ?: boolean; go?: () => void }

/**
 * Sede › Portada: today's front page. The left column is the Government's own voice (the lead
 * announcement and three briefs); the right is «Tus asuntos», what waits on the player, ordered by
 * rule: an order against them, fines to pay, then reports and appeals they are following. Under the
 * briefs, what is open in Eventos and Consultas today and the top wanted posters tease their screens.
 * A consulta the player has not voted in also waits under «Tus asuntos», and so does an auction they
 * have been outbid in. The open auctions are teased too, soonest closing first.
 */
export function Portada() {
  const t = useTranslations("boletin.sede.portada")
  const tn = useTranslations("boletin.sede.portada.noticeKind")
  const tp = useTranslations("boletin.sede.eventos.phase")
  const te = useTranslations("boletin.sede.eventos")
  const ts = useTranslations("boletin.status")
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me, uuid, balance, isLoading: meLoading } = useGobMe()
  const tramites = useTramites()
  const anuncios = useAnuncios({ audience: "public", pageSize: 6 })
  const wanted = useWantedAgainstMe(uuid)
  const posters = useBuscados({ status: "active", pageSize: 20 })
  const events = useEventos()
  const consultas = useConsultas(uuid)
  const auctions = useSubastas({ status: "live", pageSize: 100 })

  const day = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "short" })
  const money = (n: number) => `${format.number(n)} ₽`

  const notices = useMemo(
    () =>
      [...(anuncios.data?.items ?? [])].sort(
        (a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.publishedAt as unknown as string) - Date.parse(a.publishedAt as unknown as string),
      ),
    [anuncios.data],
  )
  const topPosters = useMemo(() => [...(posters.data?.items ?? [])].filter((b) => b.status === "active").sort((a, b) => b.bounty - a.bounty).slice(0, 3), [posters.data])
  const openEvents = useMemo(() => sortEventos(events.data ?? []).filter((e) => isOpenPhase(phaseOf(e))).slice(0, 3), [events.data])
  const openConsultas = useMemo(
    () => (consultas.data ?? []).filter((c) => isConsultaOpen(c, Date.now())).sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt)),
    [consultas.data],
  )
  const liveAuctions = useMemo(
    () => (auctions.data?.items ?? []).filter((s) => takesBids(s, Date.now())).sort((a, b) => Date.parse(a.endsAt as unknown as string) - Date.parse(b.endsAt as unknown as string)),
    [auctions.data],
  )
  const { bidders } = useSubastaBidders(liveAuctions)
  const lead = notices[0]
  const briefs = notices.slice(1, 4)
  const kicker = (a: (typeof notices)[number]) => `${tn(a.kind)} · ${a.town ? townName(a.town) : t("allTeras")} · ${day(a.publishedAt)}`

  const matters: Matter[] = []
  for (const b of wanted.data?.items ?? []) {
    if (b.status === "active")
      matters.push({ key: `buscado:${b.id}`, title: t("matterWanted"), meta: b.offense, cta: t("view"), go: () => router.push(`${GOBIERNO_ROOT}/se-busca?id=${encodeURIComponent(b.code)}`) })
  }
  for (const i of tramites.items) {
    if (i.kind === "multa" && i.toAct) {
      const due = dueAt(i.raw)
      matters.push({
        key: i.key,
        title: t("matterFine", { amount: money(i.raw.amount) }),
        meta: due ? t(isLate(i.raw) ? "matterFineLate" : "matterFineDue", { code: i.code, date: day(due) }) : t("matterFineNoDue", { code: i.code }),
        cta: t("pay"),
        civ: true,
        go: () => router.push(`${GOBIERNO_ROOT}/tramites?id=${encodeURIComponent(i.code)}`),
      })
    }
  }
  for (const i of tramites.items) {
    const open = i.status === "pending" || i.status === "reviewing"
    if (i.kind === "denuncia" && open) {
      matters.push({ key: i.key, title: t("matterReport", { code: i.code }), meta: `${ts(i.status)} · ${headline(i.raw, 60)}`, cta: t("follow"), go: () => router.push(`${GOBIERNO_ROOT}/tramites?id=${encodeURIComponent(i.code)}`) })
    }
    if (i.kind === "apelacion" && open) {
      matters.push({ key: i.key, title: t("matterAppeal", { code: i.code }), meta: t("matterAppealMeta"), cta: t("view"), go: () => router.push(`${GOBIERNO_ROOT}/tramites?id=${encodeURIComponent(i.code)}`) })
    }
  }

  for (const c of openConsultas) {
    if (c.myVote == null)
      matters.push({ key: `consulta:${c.id}`, title: t("matterConsulta"), meta: c.question, cta: t("vote"), go: () => router.push(`${GOBIERNO_ROOT}/consultas?id=${encodeURIComponent(c.code)}`) })
  }

  for (const s of liveAuctions) {
    if (positionOf(s, uuid, bidders.get(s.id) ?? []) === "outbid")
      matters.push({
        key: `subasta:${s.id}`,
        title: t("matterOutbid", { code: auctionRef(s.id) }),
        meta: t("matterOutbidMeta", { number: s.number, town: townName(s.town), amount: money(s.currentBid) }),
        cta: t("bid"),
        civ: true,
        go: () => router.push(`${GOBIERNO_ROOT}/subastas?id=${s.id}`),
      })
  }

  const report = citizenLock(me, { offline: shell.offline, money: true })
  const reportWhy = lockText(report)
  const openReport = () =>
    shell.openDialog((close) => (
      <ReportDialog
        onClose={close}
        onDone={(code) => {
          shell.flash(t("reported", { code }))
          router.push(`${GOBIERNO_ROOT}/tramites?id=${encodeURIComponent(code)}`)
        }}
      />
    ))

  if (meLoading) return <Skeleton />

  return (
    <div className="page scroll">
      <div className="in grid grid-cols-[minmax(0,2.15fr)_minmax(0,1fr)] gap-x-7 gbq-narrow:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gbq-narrow:gap-x-[22px] gbq-phone:grid-cols-1">
        <div>
          {anuncios.isError ? (
            <LoadError onRetry={() => void anuncios.refetch()} />
          ) : anuncios.isLoading ? (
            <Skeleton />
          ) : lead ? (
            <>
              <article>
                <div className="kick">{kicker(lead)}</div>
                <h1 className="serif mb-3 mt-2 max-w-[17em] text-[46px] font-semibold leading-[1.04] tracking-[-0.02em] [text-wrap:balance] gbq-narrow:text-[38px] gbq-short:mb-1.5 gbq-short:mt-1 gbq-short:text-[27px] gbq-phone:text-[32px]">
                  {lead.title}
                </h1>
                <p className="lead max-w-[62ch] whitespace-pre-line">{lead.body}</p>
                <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="mut">{t("signedBy", { by: lead.author.username, date: day(lead.publishedAt) })}</p>
                  <Button size="sm" onClick={() => router.push(`${GOBIERNO_ROOT}/tablon?id=${lead.id}`)}>
                    {t("readNotice")}
                  </Button>
                </div>
              </article>
              {briefs.length > 0 && (
                <div className="mt-5 grid grid-cols-3 gap-x-6 border-t border-[var(--i)] gbq-narrow:grid-cols-2 gbq-phone:grid-cols-1">
                  {briefs.map((b, i) => (
                    <div
                      key={b.id}
                      className={`flex flex-col gap-1 py-3 gbq-short:py-2 gbq-phone:border-b gbq-phone:border-[var(--h)] ${i === 2 ? "gbq-narrow:hidden gbq-phone:flex" : ""}`}
                    >
                      <span className="kick">{kicker(b)}</span>
                      <span className="serif text-[18px] font-semibold leading-[1.2] gbq-short:text-[15px]">{b.title}</span>
                      <span className="line-clamp-3 text-[13px] text-[var(--m)]">{standfirst(b.body)}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="empty" style={{ padding: "8px 0 24px" }}>
              <h1 className="h1">{t("noLeadTitle")}</h1>
              <p className="mut">{t("noLeadBody")}</p>
            </div>
          )}
          {openEvents.length > 0 && (
            <section className="mt-6 border-t border-[var(--i)] pt-3" aria-label={t("liveTitle")}>
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <h2 className="h3">{t("liveTitle")}</h2>
                  <p className="mut text-[13px]">{t("liveSub")}</p>
                </div>
                <Button size="sm" onClick={() => router.push(`${GOBIERNO_ROOT}/eventos`)}>
                  {t("liveAll")}
                </Button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-x-6 gbq-phone:grid-cols-1">
                {openEvents.map((e) => {
                  const phase = phaseOf(e)
                  const until = relevantDate(e)
                  return (
                    <button
                      key={e.id}
                      type="button"
                      className="flex flex-col items-start gap-1 border-b border-[var(--h)] py-3 text-left gbq-short:py-2"
                      onClick={() => router.push(`${GOBIERNO_ROOT}/eventos?id=${encodeURIComponent(e.code)}`)}
                    >
                      <span className="kick">{te(`type.${e.type}`)}</span>
                      <span className="serif text-[18px] font-semibold leading-[1.2] gbq-short:text-[15px]">{e.title}</span>
                      <span className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--m)]">
                        <Tag tone={PHASE_TONE[phase]}>{tp(phase)}</Tag>
                        {until && t("liveUntil", { date: day(until) })}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}
          {liveAuctions.length > 0 && (
            <section className="mt-6 border-t border-[var(--i)] pt-3" aria-label={t("auctionsTitle")}>
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <h2 className="h3">{t("auctionsTitle")}</h2>
                  <p className="mut text-[13px]">{t("auctionsSub")}</p>
                </div>
                <Button size="sm" onClick={() => router.push(`${GOBIERNO_ROOT}/subastas`)}>
                  {t("auctionsAll")}
                </Button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-x-6 gbq-phone:grid-cols-1">
                {liveAuctions.slice(0, 3).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="flex flex-col items-start gap-1 border-b border-[var(--h)] py-3 text-left gbq-short:py-2"
                    onClick={() => router.push(`${GOBIERNO_ROOT}/subastas?id=${s.id}`)}
                  >
                    <span className="kick">{auctionRef(s.id)}</span>
                    <span className="serif text-[18px] font-semibold leading-[1.2] gbq-short:text-[15px]">{`${townName(s.town)} #${s.number}`}</span>
                    <span className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--m)]">
                      <span className="font-semibold tabular-nums text-[var(--i)]">{s.bidder ? t("auctionBest", { amount: money(priceOf(s)) }) : t("auctionStart", { amount: money(priceOf(s)) })}</span>
                      {t("auctionLeft", { time: timeLeft(s.endsAt) })}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {openConsultas.length > 0 && (
            <section className="mt-6 border-t border-[var(--i)] pt-3" aria-label={t("consultasTitle")}>
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <h2 className="h3">{t("consultasTitle")}</h2>
                  <p className="mut text-[13px]">{t("consultasSub")}</p>
                </div>
                <Button size="sm" onClick={() => router.push(`${GOBIERNO_ROOT}/consultas`)}>
                  {t("consultasAll")}
                </Button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-x-6 gbq-phone:grid-cols-1">
                {openConsultas.slice(0, 3).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="flex flex-col items-start gap-1 border-b border-[var(--h)] py-3 text-left gbq-short:py-2"
                    onClick={() => router.push(`${GOBIERNO_ROOT}/consultas?id=${encodeURIComponent(c.code)}`)}
                  >
                    <span className="kick">{t("consultaKicker")}</span>
                    <span className="serif text-[18px] font-semibold leading-[1.2] gbq-short:text-[15px]">{c.question}</span>
                    <span className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--m)]">
                      <Tag tone={c.myVote != null ? "ok" : "live"}>{t(c.myVote != null ? "consultaVoted" : "consultaOpen")}</Tag>
                      {t("consultaCloses", { date: day(c.expiresAt) })}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {topPosters.length > 0 && (
            <section className="mt-6 border-t border-[var(--i)] pt-3" aria-label={t("wantedTitle")}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="h3">{t("wantedTitle")}</h2>
                <Button size="sm" onClick={() => router.push(`${GOBIERNO_ROOT}/se-busca`)}>
                  {t("wantedAll")}
                </Button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-x-6 gbq-phone:grid-cols-1">
                {topPosters.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="flex items-center gap-3 border-b border-[var(--h)] py-3 text-left gbq-short:py-2"
                    onClick={() => router.push(`${GOBIERNO_ROOT}/se-busca?id=${encodeURIComponent(b.code)}`)}
                  >
                    <Head name={b.player.username} size={40} />
                    <span className="gb-grow min-w-0">
                      <span className="gb-b block truncate">{b.player.username}</span>
                      <span className="block truncate text-[13px] text-[var(--m)]">{b.lastSeen ? t("seenIn", { place: b.lastSeen }) : b.offense}</span>
                      <span className="block text-[13px] font-semibold tabular-nums text-[var(--bad)]">{`${t("reward")} ${money(b.bounty)}`}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="colr self-start gbq-phone:order-first gbq-phone:!mt-0 gbq-phone:!border-t-0 gbq-phone:!pt-0 gbq-phone:mb-5">
          <div className="flex items-baseline justify-between gap-3 border-b border-[var(--i)] pb-2">
            <h2 className="h3">{t("mattersTitle")}</h2>
            {matters.length > 0 && <span className="mono mut">{matters.length}</span>}
          </div>
          {tramites.isError ? (
            <LoadError onRetry={() => void tramites.refetch()} />
          ) : tramites.isLoading ? (
            <Skeleton />
          ) : matters.length === 0 ? (
            <p className="mut py-3">{t("mattersEmpty")}</p>
          ) : (
            matters.map((m) => (
              <div key={m.key} className="flex items-center gap-3 border-b border-[var(--h)] py-[11px] gbq-short:gap-2 gbq-short:py-[7px]">
                <span className="gb-grow">
                  <span className="gb-b">{m.title}</span>
                  <span className="block text-[13px] text-[var(--m)]">{m.meta}</span>
                </span>
                {m.cta && m.go && (
                  <Button size="sm" tone={m.civ ? "civ" : undefined} onClick={m.go}>
                    {m.cta}
                  </Button>
                )}
              </div>
            ))
          )}

          <div className="flex items-baseline justify-between gap-2.5 border-b border-[var(--i)] py-3 gbq-short:py-2">
            <span className="kick">{t("balance")}</span>
            <span className="serif text-[22px] font-semibold tabular-nums gbq-short:text-[18px]">{me?.uuid ? money(balance) : "—"}</span>
          </div>

          <div className="kick" style={{ margin: "18px 0 8px" }}>
            {t("actionsTitle")}
          </div>
          <div className="vstack" style={{ gap: 8 }}>
            <Button tone="pri" icon="plus" style={{ justifyContent: "flex-start" }} disabled={report.off} aria-describedby={reportWhy ? "gb-portada-why" : undefined} onClick={openReport}>
              {t("report")}
            </Button>
            {reportWhy && <Why id="gb-portada-why">{reportWhy}</Why>}
            <Button icon="tramites" style={{ justifyContent: "flex-start" }} onClick={() => router.push(`${GOBIERNO_ROOT}/tramites`)}>
              {t("goTramites")}
            </Button>
            <Button icon="normativa" style={{ justifyContent: "flex-start" }} onClick={() => router.push(`${GOBIERNO_ROOT}/normativa`)}>
              {t("goNormativa")}
            </Button>
          </div>
        </aside>
      </div>
    </div>
  )
}
