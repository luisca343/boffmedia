"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useEventoCapturas, useEventoEspecies, useEventoObras, useEventos, useMiCaptura } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Evento, Obra } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { PHASE_TONE, WEIGHT_KEYS, obraScore, phaseOf, relevantDate, sortEventos, zoneArea } from "../../_utils/eventos"
import { townName } from "../../_utils/format"
import { BackButton, Button, DetailPane, Empty, Facts, Head, LoadError, Rows, Section, Skeleton, Split, Stamp, Tag, Why } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { CapturaDialog } from "./CapturaDialog"
import { ObraVoteDialog } from "./ObraVoteDialog"

/**
 * Sede › Eventos: build challenges and hunts. Any citizen reads. A challenge shows its obras with
 * scores and votes and lets a citizen rate them while the rating window is open; a hunt shows its
 * published weights and species, the two public counters (it is blind until it closes) and lets a
 * signed-in citizen register a capture while it is live. The open event rides in `?id=<code>`.
 */
export function Eventos() {
  const t = useTranslations("boletin.sede.eventos")
  const tp = useTranslations("boletin.sede.eventos.phase")
  const format = useFormatter()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const events = useEventos()

  const items = useMemo(() => sortEventos(events.data ?? []), [events.data])
  const code = params.get("id")
  const select = (next: string | null) => router.push(next ? `${pathname}?id=${encodeURIComponent(next)}` : pathname, { scroll: false })
  const selected = items.find((e) => e.code === code) ?? (code ? null : (items[0] ?? null))

  if (events.isLoading) return <Skeleton />
  if (events.isError) return <LoadError onRetry={() => void events.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const when = (iso: string | null) => (iso ? format.dateTime(new Date(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null)

  return (
    <Split
      open={Boolean(code && selected)}
      listLabel={t("title")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub")}</p>
        </>
      }
      list={
        items.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          <Rows label={t("title")}>
            {items.map((e) => {
              const phase = phaseOf(e)
              const date = when(relevantDate(e))
              return (
                <button key={e.id} type="button" className="row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }} aria-current={selected?.id === e.id ? "true" : undefined} onClick={() => select(e.code)}>
                  <span>
                    <span className="k" style={{ margin: "0 0 3px" }}>
                      {t(`type.${e.type}`)}
                    </span>
                    <span className="t">{e.title}</span>
                    <span className="s">{[e.zone, date && (phase === "closed" ? t("closedOn") : t("closesOn", { date }))].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="r">
                    <Tag tone={PHASE_TONE[phase]}>{tp(phase)}</Tag>
                  </span>
                </button>
              )
            })}
          </Rows>
        )
      }
      detail={
        selected ? (
          <EventoDetail key={selected.id} evento={selected} onBack={() => select(null)} />
        ) : (
          <main className="det">
            <Empty title={t("noneTitle")} body={t("noneBody")} />
          </main>
        )
      }
    />
  )
}

function EventoDetail({ evento: e, onBack }: { evento: Evento; onBack: () => void }) {
  const t = useTranslations("boletin.sede.eventos")
  const tl = useTranslations("boletin.locks")
  const tp = useTranslations("boletin.sede.eventos.phase")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me, uuid } = useGobMe()
  const phase = phaseOf(e)
  const hunt = e.type === "caza"
  const especies = useEventoEspecies(hunt ? e.id : null)
  const capturas = useEventoCapturas(hunt ? e.id : null)
  const mine = useMiCaptura(hunt ? e.id : null, uuid)

  const date = (iso: string | null) => (iso ? format.dateTime(new Date(iso), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : t("noDate"))
  const closes = relevantDate(e)
  const huntOpen = hunt && phase === "live"
  const lock = citizenLock(me, { state: shell.offline ? tl("offlineCapture") : null })
  const why = lockText(lock)
  const best = mine.data?.score

  const register = () =>
    shell.openDialog((close) => (
      <CapturaDialog
        evento={e}
        especies={especies.data?.items ?? []}
        current={mine.data ?? null}
        onClose={close}
        onDone={(c) => shell.flash(!mine.data ? t("flash.captured", { species: c.species, score: c.score }) : c.score > mine.data.score ? t("flash.improved", { species: c.species, score: c.score }) : t("flash.kept", { score: mine.data.score }))}
      />
    ))

  const area = zoneArea(e, t("facts.radius"))
  const zone = [e.zone, area].filter(Boolean).join(" · ")
  const facts = hunt
    ? [
        ...(zone ? [{ label: t("facts.zone"), value: zone }] : []),
        { label: t("facts.prize"), value: e.prize ?? "—" },
        { label: phase === "closed" ? t("facts.state") : t("facts.closes"), value: phase === "closed" ? tp("closed") : date(closes) },
        { label: t("facts.participants"), value: capturas.data?.blind ? String(capturas.data.participants ?? 0) : capturas.data ? String(capturas.data.total ?? 0) : "—" },
      ]
    : [
        ...(zone ? [{ label: t("facts.zone"), value: zone }] : []),
        { label: t("facts.prize"), value: e.prize ?? "—" },
        { label: phase === "closed" ? t("facts.state") : phase === "rating" ? t("facts.ratingCloses") : t("facts.buildCloses"), value: phase === "closed" ? tp("closed") : date(closes) },
      ]

  return (
    <DetailPane
      bar={
        huntOpen ? (
          <>
            <Button tone="pri" icon="plus" disabled={lock.off || especies.isLoading || mine.isLoading} aria-describedby={why ? "gb-eventos-why" : undefined} onClick={register}>
              {t("capture.cta")}
            </Button>
            {why && <Why id="gb-eventos-why">{why}</Why>}
            {best !== undefined && <span className="mut">{t("best", { score: best })}</span>}
          </>
        ) : undefined
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <Stamp tone={PHASE_TONE[phase]}>{tp(phase)}</Stamp>
      <div className="kick" style={{ color: "var(--dep-poblacion)", fontWeight: 600 }}>{`${e.code} · ${t(`type.${e.type}`)}`}</div>
      <h2 className="h2" style={{ margin: "8px 0 8px", maxWidth: 520 }}>
        {e.title}
      </h2>
      {e.brief && <p className="lead max-w-[64ch] whitespace-pre-line">{e.brief}</p>}
      <div className="mt-3.5 border-t-2 border-[var(--i)]">
        <Facts items={facts} />
      </div>
      {hunt ? <HuntBody evento={e} phase={phase} /> : <BuildBody evento={e} phase={phase} />}
    </DetailPane>
  )
}

// ─── Build challenge ──────────────────────────────────────────────────────────

function BuildBody({ evento: e, phase }: { evento: Evento; phase: ReturnType<typeof phaseOf> }) {
  const t = useTranslations("boletin.sede.eventos")
  const obras = useEventoObras(e.id)
  const items = obras.data?.items ?? []
  const winner = e.winnerTown
  const topScore = (list: Obra[]) => list.reduce((best, o) => Math.max(best, obraScore(o) ?? -1), -1)
  // The server names the winning town; its best obra wears the badge.
  const winning = winner ? items.filter((o) => o.town === winner) : []
  const winningObra = winning.find((o) => (obraScore(o) ?? -1) === topScore(winning))

  return (
    <Section kicker={t("obras.title")}>
      {phase === "closed" && <p className="gb-b" style={{ marginTop: 4 }}>{winner ? t("obras.winner", { town: townName(winner), name: winningObra?.buildName ?? "—" }) : t("obras.noWinner")}</p>}
      {phase === "tally" && <p className="mut">{t("obras.tally")}</p>}
      {phase === "upcoming" || phase === "building" ? <p className="mut">{t("obras.notRating")}</p> : null}
      {obras.isError ? (
        <LoadError onRetry={() => void obras.refetch()} />
      ) : obras.isLoading ? (
        <Skeleton />
      ) : items.length === 0 ? (
        <p className="mut" style={{ paddingTop: 8 }}>
          {t("obras.none")}
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
          {items.map((o) => (
            <ObraCard key={o.id} obra={o} eventTitle={e.title} rating={phase === "rating"} winner={phase === "closed" && winningObra?.id === o.id} />
          ))}
        </div>
      )}
    </Section>
  )
}

function ObraCard({ obra: o, eventTitle, rating, winner }: { obra: Obra; eventTitle: string; rating: boolean; winner: boolean }) {
  const t = useTranslations("boletin.sede.eventos.obras")
  const tl = useTranslations("boletin.locks")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  // What this session knows about the player's own vote and the server's refusal (their own town).
  const [rated, setRated] = useState<number | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  const score = obraScore(o)
  const lock = citizenLock(me, { state: shell.offline ? tl("offlineVote") : refused })
  const why = lockText(lock)
  const whyId = `gb-obra-why-${o.id}`

  const open = () =>
    shell.openDialog((close) => (
      <ObraVoteDialog
        obra={o}
        eventTitle={eventTitle}
        onClose={close}
        onDone={(avg) => {
          setRated(avg)
          shell.flash(t("flash.rated", { name: o.buildName, score: format.number(avg, { maximumFractionDigits: 1 }) }))
        }}
        onRefused={setRefused}
      />
    ))

  return (
    <div className="flex flex-col gap-2 border border-[var(--i)] bg-[var(--g)] px-3.5 py-3">
      <div className="hstack" style={{ justifyContent: "space-between" }}>
        <span className="kick">{townName(o.town)}</span>
        {winner && <Tag tone="gold">{t("winnerTag")}</Tag>}
      </div>
      <div className="serif text-[18px] font-semibold leading-[1.2]">{o.buildName}</div>
      {o.builders.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {o.builders.map((b) => (
            <span key={b.uuid} className="inline-flex items-center gap-1.5 text-[13px] text-[var(--m)]">
              <Head name={b.username} size={24} />
              {b.username}
            </span>
          ))}
        </div>
      )}
      <div className="hstack" style={{ alignItems: "baseline", gap: 8 }}>
        <span className="serif text-[26px] font-semibold tabular-nums">{score === null ? "—" : format.number(score, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span>
        <span className="mut" style={{ fontSize: 13 }}>
          {t("votes", { count: o.votes })}
        </span>
      </div>
      {rating && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={lock.off} aria-describedby={why ? whyId : undefined} onClick={open}>
            {rated === null ? t("rate") : t("change")}
          </Button>
          {rated !== null && <span className="gb-b text-[13px] text-[var(--ok)]">{t("mine", { score: format.number(rated, { maximumFractionDigits: 1 }) })}</span>}
        </div>
      )}
      {rating && why && <Why id={whyId}>{why}</Why>}
    </div>
  )
}

// ─── Hunt ─────────────────────────────────────────────────────────────────────

function HuntBody({ evento: e, phase }: { evento: Evento; phase: ReturnType<typeof phaseOf> }) {
  const t = useTranslations("boletin.sede.eventos")
  const tw = useTranslations("boletin.sede.eventos.weights")
  const format = useFormatter()
  const { uuid } = useGobMe()
  const especies = useEventoEspecies(e.id)
  const capturas = useEventoCapturas(e.id)
  const mine = useMiCaptura(e.id, uuid)
  const weights = e.weights
  const podium = phase === "closed" && capturas.data && !capturas.data.blind ? [...(capturas.data.items ?? [])].sort((a, b) => b.score - a.score).slice(0, 3) : []
  const c = mine.data

  return (
    <>
      <div className="cols c2" style={{ marginTop: 4 }}>
        <Section kicker={t("hunt.scoring")}>
          {weights ? (
            WEIGHT_KEYS.map((k) => (
              <div key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-1.5">
                <span>{tw(k)}</span>
                <span className="mono num text-right">{weights[k]} %</span>
                <div className="meter col-span-2">
                  <span style={{ width: `${weights[k]}%` }} />
                </div>
              </div>
            ))
          ) : (
            <p className="mut">{t("hunt.noWeights")}</p>
          )}
        </Section>
        <Section kicker={t("hunt.species")}>
          {especies.isError ? (
            <LoadError onRetry={() => void especies.refetch()} />
          ) : especies.isLoading ? (
            <Skeleton />
          ) : (especies.data?.items.length ?? 0) === 0 ? (
            <p className="mut">{t("hunt.noSpecies")}</p>
          ) : (
            especies.data?.items.map((s) => (
              <div key={s.id} className="line" style={{ gridTemplateColumns: "minmax(0, 1fr) auto 56px", padding: "8px 0" }}>
                <span className="gb-b">{s.name}</span>
                <span className="mut">{s.rarity}</span>
                <span className="mono num" style={{ textAlign: "right" }}>
                  {format.number(s.spawnPct, { maximumFractionDigits: 1 })} %
                </span>
              </div>
            ))
          )}
        </Section>
      </div>
      <Section kicker={t("hunt.mine")}>
        {c ? (
          <div className="log" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.4fr) auto" }}>
            <span className="gb-b">{c.shiny ? t("hunt.shinyOf", { species: c.species }) : c.species}</span>
            <span className="mut">{t("hunt.captureMeta", { level: c.level, ivs: c.ivsTotal, size: c.size === null ? "—" : format.number(c.size, { maximumFractionDigits: 2 }) })}</span>
            <span className="gb-b num">{t("hunt.points", { score: c.score })}</span>
          </div>
        ) : (
          <p className="mut">{phase === "closed" ? t("hunt.noneClosed") : t("hunt.noneYet")}</p>
        )}
        {phase !== "closed" && (
          <p className="mut" style={{ paddingTop: 8 }}>
            {t("hunt.blind", { participants: capturas.data?.participants ?? 0, captures: capturas.data?.capturasRegistradas ?? 0 })}
          </p>
        )}
      </Section>
      {phase === "closed" && (
        <Section kicker={t("hunt.podium")}>
          {capturas.isError ? (
            <LoadError onRetry={() => void capturas.refetch()} />
          ) : podium.length === 0 ? (
            <p className="mut">{t("hunt.noPodium")}</p>
          ) : (
            podium.map((p, i) => (
              <div key={p.id} className="line" style={{ gridTemplateColumns: "32px minmax(0, 1fr) minmax(0, 1.2fr) auto" }}>
                <span className="serif gb-b" style={{ fontSize: 20 }}>
                  {i + 1}
                </span>
                <span className="gb-b ell">{p.player.username}</span>
                <span className="mut ell">{p.shiny ? t("hunt.shinyOf", { species: p.species }) : p.species}</span>
                <span className="gb-b num">{t("hunt.points", { score: p.score })}</span>
              </div>
            ))
          )}
        </Section>
      )}
    </>
  )
}
