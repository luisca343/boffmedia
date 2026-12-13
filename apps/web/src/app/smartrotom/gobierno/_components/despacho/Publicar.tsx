"use client"

import { useId, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import {
  useCreateAnuncio,
  useCreateEvento,
  useDeleteAnuncio,
  useEventoEspecies,
  useEventoObras,
  useEventos,
  useAnuncios,
  useUpdateAnuncio,
  useUpdateEvento,
} from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Anuncio, Evento, EventoWeights } from "../../_types"
import { gate, type Lock } from "../../_utils/locks"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { PHASE_TONE, WEIGHT_KEYS, obraScore, phaseOf, signedWhole, sortEventos, weightsSum, wholeNumber, zoneArea } from "../../_utils/eventos"
import { townName } from "../../_utils/format"
import {
  AreaField,
  BackButton,
  Button,
  ChecksField,
  DetailPane,
  Dialog,
  Empty,
  Facts,
  InfoField,
  LoadError,
  Row,
  Rows,
  Section,
  SegField,
  Skeleton,
  Split,
  Stamp,
  Tabs,
  Tag,
  TextField,
  Why,
  type Tone,
} from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"
import { EspeciesDialog, ObraDialog } from "./EventoRegistros"

type TabId = "tablon" | "eventos"
const TABS: TabId[] = ["tablon", "eventos"]
const KIND_TONE: Record<Anuncio["kind"], Tone> = { anuncio: "neu", alerta: "bad", evento: "live" }
const TITLE_MIN = 6
const BODY_MIN = 10
/** The weights a new hunt starts with: five whole numbers summing 100, edited from the hunt's own page. */
const DEFAULT_WEIGHTS: EventoWeights = { tamano: 30, ivs: 30, shiny: 15, nivel: 10, especie: 15 }

/**
 * Despacho › Publicar: the editing side of the Sede. Two tabs (`?tab=`): the Tablón notices and the
 * events. Everything here is the Alcalde's: below that rank the page stays readable, every control
 * is disabled and ONE line at the top says why (the server's own sentence), not one per button.
 * Every action confirms with a flash line; there is no undo, so withdrawing and closing ask first.
 */
export function Publicar() {
  const t = useTranslations("boletin.despacho.publicar")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { isLoading } = useGobMe()
  const tab: TabId = params.get("tab") === "eventos" ? "eventos" : "tablon"
  const go = (id: string) => router.push(id === "tablon" ? pathname : `${pathname}?tab=${id}`, { scroll: false })

  if (isLoading) return <Skeleton />

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="top">
        <div className="gb-grow">
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub")}</p>
        </div>
      </header>
      <Tabs label={t("tabsLabel")} idBase="gb-publicar" items={TABS.map((id) => ({ id, label: t(`tabs.${id}`) }))} value={tab} onChange={go} />
      <div role="tabpanel" id="gb-publicar-panel" aria-labelledby={`gb-publicar-${tab}`} className="flex min-h-0 flex-1 flex-col">
        {tab === "tablon" ? <TablonTab /> : <EventosTab />}
      </div>
    </div>
  )
}

/** The page-wide lock of a tab: no identity, offline, or below Alcalde. Its reason is printed once, at the top. */
function usePageLock(key: "publicar" | "evento"): { lock: Lock; why: string | null } {
  const { me } = useGobMe()
  const shell = useShell()
  const lockText = useLockText()
  const lock = gate(me, key, { offline: shell.offline, money: true })
  return { lock, why: lockText(lock) }
}

// ─── Shared dialogs ───────────────────────────────────────────────────────────

/** Asks before an action with no undo. The reason it failed, if it does, stays inside the dialog. */
function ConfirmDialog({
  kicker,
  title,
  intro,
  okLabel,
  danger,
  failed,
  onConfirm,
  onClose,
}: {
  kicker: string
  title: string
  intro: string
  okLabel: string
  danger?: boolean
  failed: string
  onConfirm: () => Promise<void>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, failed))
      setBusy(false)
    }
  }
  return (
    <Dialog kicker={kicker} title={title} intro={intro} okLabel={okLabel} okTone={danger ? "dan" : "pri"} busy={busy} blockError={error} onOk={() => void submit()} onClose={onClose}>
      {null}
    </Dialog>
  )
}

function DateTimeField({ label, value, onChange, error, hint }: { label: string; value: string; onChange: (v: string) => void; error?: string | null; hint?: string }) {
  const id = useId()
  return (
    <div className="fld">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="datetime-local" className="inp" value={value} aria-invalid={error ? true : undefined} onChange={(e) => onChange(e.target.value)} />
      {hint && <span className="hint">{hint}</span>}
      {error && (
        <span className="err" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}

// ─── Tablón tab ───────────────────────────────────────────────────────────────

function TablonTab() {
  const t = useTranslations("boletin.despacho.publicar.tablon")
  const tk = useTranslations("boletin.sede.portada.noticeKind")
  const format = useFormatter()
  const shell = useShell()
  const notices = useAnuncios({ audience: "public", pageSize: 100 })
  const update = useUpdateAnuncio()
  const remove = useDeleteAnuncio()
  const { lock, why } = usePageLock("publicar")

  const list = useMemo(
    () => [...(notices.data?.items ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.publishedAt as unknown as string) - Date.parse(a.publishedAt as unknown as string)),
    [notices.data],
  )

  const compose = (notice?: Anuncio) => shell.openDialog((close) => <AnuncioDialog notice={notice} onClose={close} />)
  const pin = async (a: Anuncio) => {
    try {
      await update.mutateAsync({ id: a.id, pinned: !a.pinned })
      shell.flash(t(a.pinned ? "flash.unpinned" : "flash.pinned", { title: a.title }))
    } catch (e) {
      shell.flash(userMessageFrom(e, t("flash.failed")))
    }
  }
  const withdraw = (a: Anuncio) =>
    shell.openDialog((close) => (
      <ConfirmDialog
        kicker={t("withdraw.kicker")}
        title={t("withdraw.title")}
        intro={t("withdraw.intro", { title: a.title })}
        okLabel={t("withdraw.ok")}
        danger
        failed={t("flash.failed")}
        onConfirm={async () => {
          await remove.mutateAsync(a.id)
          shell.flash(t("flash.withdrawn", { title: a.title }))
        }}
        onClose={close}
      />
    ))

  return (
    <div className="page scroll">
      <div className="in">
        {why && <Why>{why}</Why>}
        <div className="mt-2 flex items-center gap-3 border-b border-[var(--i)] pb-2">
          <span className="kick gb-grow">{t("kicker")}</span>
          <Button tone="pri" size="sm" icon="plus" disabled={lock.off} onClick={() => compose()}>
            {t("new")}
          </Button>
        </div>
        {notices.isError ? (
          <LoadError onRetry={() => void notices.refetch()} />
        ) : notices.isLoading ? (
          <Skeleton />
        ) : list.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          list.map((a) => (
            <article key={a.id} className="border-b border-[var(--h)] py-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <Tag tone={KIND_TONE[a.kind]}>{tk(a.kind)}</Tag>
                <span className="mut" style={{ fontSize: 13 }}>
                  {`${a.town ? townName(a.town) : t("allTeras")} · ${format.dateTime(new Date(a.publishedAt), { day: "numeric", month: "short", year: "numeric" })} · ${a.author.username}`}
                </span>
                {a.pinned && <Tag tone="gold">{t("pinnedTag")}</Tag>}
              </div>
              <h3 className="h3" style={{ marginTop: 10, fontSize: 24 }}>
                {a.title}
              </h3>
              <p className="lead whitespace-pre-line" style={{ marginTop: 6 }}>
                {a.standfirst}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" icon={a.pinned ? "unpin" : "pin"} disabled={lock.off || update.isPending} onClick={() => void pin(a)}>
                  {a.pinned ? t("unpin") : t("pin")}
                </Button>
                <Button size="sm" icon="edit" disabled={lock.off} onClick={() => compose(a)}>
                  {t("edit")}
                </Button>
                <Button size="sm" tone="dan" icon="trash" disabled={lock.off} onClick={() => withdraw(a)}>
                  {t("withdraw.cta")}
                </Button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  )
}

/** Compose or edit a notice. The first paragraph of the text is its standfirst (the server derives it). */
function AnuncioDialog({ notice, onClose }: { notice?: Anuncio; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.publicar.tablon.form")
  const tk = useTranslations("boletin.sede.portada.noticeKind")
  const tf = useTranslations("boletin.despacho.publicar.tablon.flash")
  const shell = useShell()
  const create = useCreateAnuncio()
  const update = useUpdateAnuncio()
  const [kind, setKind] = useState<Anuncio["kind"]>(notice?.kind ?? "anuncio")
  const [title, setTitle] = useState(notice?.title ?? "")
  const [body, setBody] = useState(notice?.body ?? "")
  const [town, setTown] = useState(notice?.town ?? "")
  const [pinned, setPinned] = useState<string[]>(notice?.pinned ? ["pin"] : [])
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({})
  const [blockError, setBlockError] = useState<string | null>(null)
  const busy = create.isPending || update.isPending

  const submit = async () => {
    setBlockError(null)
    const next: typeof errors = {}
    if (title.trim().length < TITLE_MIN) next.title = t("titleShort", { min: TITLE_MIN })
    if (body.trim().length < BODY_MIN) next.body = t("bodyShort", { min: BODY_MIN })
    setErrors(next)
    if (next.title || next.body) return
    const payload = { kind, title: title.trim(), body: body.trim(), pinned: pinned.includes("pin") }
    try {
      if (notice) {
        await update.mutateAsync({ id: notice.id, ...payload, town: town.trim() || null })
        shell.flash(tf("saved", { title: payload.title }))
      } else {
        await create.mutateAsync({ ...payload, ...(town.trim() ? { town: town.trim() } : {}) })
        shell.flash(tf("published", { title: payload.title }))
      }
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, tf("failed")))
    }
  }

  return (
    <Dialog
      kicker={notice ? t("kickerEdit") : t("kickerNew")}
      title={notice ? t("titleEdit") : t("titleNew")}
      intro={t("intro")}
      okLabel={notice ? t("okEdit") : t("okNew")}
      busy={busy}
      blockError={blockError}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <SegField label={t("kind")} value={kind} onChange={(v) => setKind(v as Anuncio["kind"])} options={(["anuncio", "alerta", "evento"] as const).map((k) => ({ value: k, label: tk(k) }))} />
      <TextField label={t("titleLabel")} value={title} onChange={setTitle} maxLength={255} placeholder={t("titlePlaceholder")} error={errors.title} />
      <AreaField label={t("body")} value={body} onChange={setBody} placeholder={t("bodyPlaceholder")} hint={t("bodyHint")} error={errors.body} />
      <TextField label={t("town")} value={town} onChange={setTown} maxLength={64} hint={t("townHint")} />
      <ChecksField label={t("pinLabel")} value={pinned} onChange={setPinned} options={[{ value: "pin", label: t("pin"), note: t("pinNote") }]} />
    </Dialog>
  )
}

// ─── Eventos tab ──────────────────────────────────────────────────────────────

function EventosTab() {
  const t = useTranslations("boletin.despacho.publicar.eventos")
  const tp = useTranslations("boletin.sede.eventos.phase")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const shell = useShell()
  const events = useEventos()
  const { lock, why } = usePageLock("evento")

  const items = useMemo(() => sortEventos(events.data ?? []), [events.data])
  const code = params.get("id")
  const base = `${pathname}?tab=eventos`
  const select = (next: string | null) => router.push(next ? `${base}&id=${encodeURIComponent(next)}` : base, { scroll: false })
  const selected = items.find((e) => e.code === code) ?? (code ? null : (items[0] ?? null))

  const create = () =>
    shell.openDialog((close) => (
      <EventoDialog
        onClose={close}
        onDone={(e) => {
          shell.flash(t("flash.created", { code: e.code }))
          router.push(`${base}&id=${encodeURIComponent(e.code)}`, { scroll: false })
        }}
      />
    ))

  if (events.isLoading) return <Skeleton />
  if (events.isError) return <LoadError onRetry={() => void events.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  return (
    <Split
      open={Boolean(code && selected)}
      listLabel={t("title")}
      header={
        <>
          <div className="hstack">
            <span className="kick gb-grow">{t("title")}</span>
            <Button size="sm" icon="plus" disabled={lock.off} onClick={create}>
              {t("new")}
            </Button>
          </div>
          {why && (
            <div style={{ marginTop: 8 }}>
              <Why>{why}</Why>
            </div>
          )}
        </>
      }
      list={
        items.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          <Rows label={t("title")}>
            {items.map((e) => {
              const phase = phaseOf(e)
              return <Row key={e.id} id={e.code} kind={t(`type.${e.type}`)} title={e.title} meta={e.zone ?? undefined} status={tp(phase)} tone={PHASE_TONE[phase]} current={selected?.id === e.id} onClick={() => select(e.code)} />
            })}
          </Rows>
        )
      }
      detail={
        selected ? (
          <EventoPanel key={selected.id} evento={selected} locked={lock.off} onBack={() => select(null)} />
        ) : (
          <main className="det">
            <Empty title={t("noneTitle")} body={t("noneBody")} />
          </main>
        )
      }
    />
  )
}

/** Create an event: the type decides which close time it takes. It starts «Próximamente»; the Alcalde opens it from its own page. */
function EventoDialog({ evento, onClose, onDone }: { evento?: Evento; onClose: () => void; onDone: (e: Evento) => void }) {
  const t = useTranslations("boletin.despacho.publicar.eventos.form")
  const create = useCreateEvento()
  const update = useUpdateEvento()
  const editing = Boolean(evento)
  const [type, setType] = useState<Evento["type"]>(evento?.type ?? "construccion")
  const [title, setTitle] = useState(evento?.title ?? "")
  const [zone, setZone] = useState(evento?.zone ?? "")
  const [prize, setPrize] = useState(evento?.prize ?? "")
  const [closes, setCloses] = useState("")
  const [brief, setBrief] = useState(evento?.brief ?? "")
  const [cx, setCx] = useState(evento?.coordsX != null ? String(evento.coordsX) : "")
  const [cz, setCz] = useState(evento?.coordsZ != null ? String(evento.coordsZ) : "")
  const [radius, setRadius] = useState(evento?.radius != null ? String(evento.radius) : "")
  const [errors, setErrors] = useState<Partial<Record<"title" | "zone" | "prize" | "closes" | "cx" | "cz" | "radius", string>>>({})
  const [blockError, setBlockError] = useState<string | null>(null)

  const submit = async () => {
    setBlockError(null)
    const next: typeof errors = {}
    if (title.trim().length < TITLE_MIN) next.title = t("titleShort", { min: TITLE_MIN })
    if (zone.trim().length < 4) next.zone = t("zoneShort", { min: 4 })
    if (!prize.trim()) next.prize = t("prizeRequired")
    const at = closes ? new Date(closes) : null
    if (!editing && (!at || Number.isNaN(at.getTime()))) next.closes = t("closesRequired")
    const hunt = type === "caza"
    const x = cx.trim() ? signedWhole(cx) : undefined
    const z = cz.trim() ? signedWhole(cz) : undefined
    const r = radius.trim() ? wholeNumber(radius) : undefined
    if (hunt && x === null) next.cx = t("coordWhole")
    if (hunt && z === null) next.cz = t("coordWhole")
    if (hunt && r === null) next.radius = t("radiusWhole")
    setErrors(next)
    if (Object.keys(next).length > 0 || (!editing && !at)) return
    const common = { title: title.trim(), zone: zone.trim(), prize: prize.trim(), brief: brief.trim() }
    const area = hunt ? { ...(x != null ? { coordsX: x } : {}), ...(z != null ? { coordsZ: z } : {}), ...(r != null ? { radius: r } : {}) } : {}
    try {
      if (evento) {
        const saved = await update.mutateAsync({ id: evento.id, ...common, ...area })
        onDone(saved)
        onClose()
        return
      }
      const fresh = { type, ...common, brief: common.brief || undefined, ...area }
      const created = await create.mutateAsync(type === "construccion" ? { ...fresh, buildClosedAt: at?.toISOString() } : { ...fresh, closesAt: at?.toISOString(), weights: DEFAULT_WEIGHTS })
      onDone(created)
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker")}
      title={editing ? t("editTitle") : t("title")}
      intro={editing ? t("editIntro") : t("intro")}
      okLabel={editing ? t("okEdit") : t("ok")}
      busy={create.isPending || update.isPending}
      blockError={blockError}
      onOk={() => void submit()}
      onClose={onClose}
    >
      {!editing && (
      <SegField
        label={t("type")}
        value={type}
        onChange={(v) => setType(v as Evento["type"])}
        options={[
          { value: "construccion", label: t("construccion") },
          { value: "caza", label: t("caza") },
        ]}
      />
      )}
      <TextField label={t("titleLabel")} value={title} onChange={setTitle} maxLength={255} placeholder={t("titlePlaceholder")} error={errors.title} />
      <TextField label={t("zone")} value={zone} onChange={setZone} maxLength={128} placeholder={t("zonePlaceholder")} error={errors.zone} />
      <TextField label={t("prize")} value={prize} onChange={setPrize} maxLength={255} placeholder={t("prizePlaceholder")} error={errors.prize} />
      {!editing && <DateTimeField label={type === "construccion" ? t("closesBuild") : t("closesHunt")} value={closes} onChange={setCloses} error={errors.closes} />}
      <AreaField label={t("brief")} value={brief} onChange={setBrief} placeholder={t("briefPlaceholder")} hint={t("briefHint")} />
      {type === "caza" && (
        <>
          <TextField label={t("coordX")} value={cx} onChange={setCx} error={errors.cx} />
          <TextField label={t("coordZ")} value={cz} onChange={setCz} error={errors.cz} />
          <TextField label={t("radius")} value={radius} onChange={setRadius} hint={t("areaHint")} error={errors.radius} />
        </>
      )}
    </Dialog>
  )
}

function EventoPanel({ evento: e, locked, onBack }: { evento: Evento; locked: boolean; onBack: () => void }) {
  const t = useTranslations("boletin.despacho.publicar.eventos")
  const tp = useTranslations("boletin.sede.eventos.phase")
  const format = useFormatter()
  const shell = useShell()
  const update = useUpdateEvento()
  const phase = phaseOf(e)
  const hunt = e.type === "caza"
  const obras = useEventoObras(hunt ? null : e.id)
  const especies = useEventoEspecies(hunt ? e.id : null)

  const date = (iso: string | null) => (iso ? format.dateTime(new Date(iso), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "—")
  const list = obras.data?.items ?? []
  const best = list.reduce((top, o) => Math.max(top, obraScore(o) ?? -1), -1)
  const noObras = !hunt && !obras.isLoading && list.length === 0

  const act = (body: Record<string, unknown>, message: (saved: Evento) => string) => async () => {
    const saved = await update.mutateAsync({ id: e.id, ...body })
    shell.flash(message(saved))
  }
  const confirm = (key: "open" | "openRating" | "closeRating" | "closeHunt", body: Record<string, unknown>, message: (saved: Evento) => string) =>
    shell.openDialog((close) => (
      <ConfirmDialog
        kicker={t("confirm.kicker", { code: e.code })}
        title={t(`confirm.${key}.title`)}
        intro={t(`confirm.${key}.intro`)}
        okLabel={t(`confirm.${key}.ok`)}
        failed={t("flash.failed")}
        onConfirm={act(body, message)}
        onClose={close}
      />
    ))

  // One primary action per phase: the next step the Alcalde can take.
  const next: { label: string; off?: string | null; run: () => void } | null =
    phase === "upcoming"
      ? { label: t(hunt ? "actions.openHunt" : "actions.openBuild"), run: () => confirm("open", { status: "live" }, () => t("flash.opened", { code: e.code })) }
      : phase === "building"
        ? { label: t("actions.openRating"), run: () => confirm("openRating", { ratingOpensAt: new Date().toISOString() }, () => t("flash.ratingOpened", { code: e.code })) }
        : phase === "rating" || phase === "tally"
          ? {
              label: t("actions.closeRating"),
              off: noObras ? t("locks.noObras") : null,
              run: () =>
                confirm("closeRating", { status: "closed" }, (s) => (s.winnerTown ? t("flash.ratingClosed", { town: townName(s.winnerTown) }) : t("flash.ratingClosedNone"))),
            }
          : phase === "live"
            ? { label: t("actions.closeHunt"), run: () => confirm("closeHunt", { status: "closed" }, () => t("flash.huntClosed", { code: e.code })) }
            : null

  const editWeights = () => shell.openDialog((close) => <PesosDialog evento={e} onClose={close} />)
  const editBases = () => shell.openDialog((close) => <EventoDialog evento={e} onClose={close} onDone={(saved) => shell.flash(t("flash.edited", { code: saved.code }))} />)
  const addObra = () => shell.openDialog((close) => <ObraDialog evento={e} onClose={close} />)
  const editEspecies = () => shell.openDialog((close) => <EspeciesDialog evento={e} especies={especies.data?.items ?? []} onClose={close} />)
  const area = zoneArea(e, t("facts.radius"))
  const weights = e.weights
  const total = weights ? weightsSum(weights) : 0

  const facts = hunt
    ? [
        { label: t("facts.prize"), value: e.prize ?? "—" },
        { label: t("facts.closes"), value: date(e.closesAt) },
        { label: t("facts.zone"), value: [e.zone, area].filter(Boolean).join(" · ") || "—" },
        { label: t("facts.species"), value: especies.data ? String(especies.data.total ?? especies.data.items.length) : "—" },
      ]
    : [
        { label: t("facts.prize"), value: e.prize ?? "—" },
        { label: t("facts.closes"), value: date(e.buildClosedAt) },
        { label: t("facts.zone"), value: e.zone ?? "—" },
        { label: t("facts.obras"), value: obras.data ? String(obras.data.total ?? list.length) : "—" },
      ]

  return (
    <DetailPane
      bar={
        <>
          {next && (
            <>
              <Button tone="pri" disabled={locked || Boolean(next.off) || update.isPending} aria-describedby={next.off ? "gb-publicar-ev-why" : undefined} onClick={next.run}>
                {next.label}
              </Button>
              {next.off && <Why id="gb-publicar-ev-why">{next.off}</Why>}
            </>
          )}
          {phase === "closed" && <span className="mut">{t("closedNote")}</span>}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <Stamp tone={PHASE_TONE[phase]}>{tp(phase)}</Stamp>
      <div className="kick" style={{ fontWeight: 600 }}>{`${e.code} · ${t(`type.${e.type}`)}${e.zone ? ` · ${e.zone}` : ""}`}</div>
      <h2 className="h2" style={{ margin: "8px 0 16px", maxWidth: 520 }}>
        {e.title}
      </h2>
      <Facts items={facts} />
      {phase !== "closed" && (
        <Button size="sm" icon="edit" style={{ marginTop: 10 }} disabled={locked} onClick={editBases}>
          {t("editBases")}
        </Button>
      )}
      {e.brief && (
        <Section kicker={t("bases")}>
          <p className="max-w-[64ch] whitespace-pre-line text-[15px]">{e.brief}</p>
        </Section>
      )}
      {!hunt ? (
        <Section kicker={t("obras.title")}>
          {phase === "closed" && <p className="gb-b" style={{ margin: "6px 0" }}>{e.winnerTown ? t("obras.winner", { town: townName(e.winnerTown) }) : t("obras.noWinner")}</p>}
          {obras.isError ? (
            <LoadError onRetry={() => void obras.refetch()} />
          ) : obras.isLoading ? (
            <Skeleton />
          ) : list.length === 0 ? (
            <p className="mut" style={{ padding: "8px 0" }}>
              {t("obras.none")}
            </p>
          ) : (
            <div className="tscroll">
              <table className="tb" aria-label={t("obras.title")}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "30%" }}>{t("obras.name")}</th>
                    <th scope="col" style={{ width: "26%" }}>{t("obras.builders")}</th>
                    <th scope="col" style={{ width: "16%" }}>{t("obras.town")}</th>
                    <th scope="col" className="r" style={{ width: "14%" }}>{t("obras.score")}</th>
                    <th scope="col" className="r" style={{ width: "14%" }}>{t("obras.votes")}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((o) => {
                    const score = obraScore(o)
                    return (
                      <tr key={o.id}>
                        <td>
                          <span className="gb-b">{o.buildName}</span>
                          {score !== null && score === best && phase !== "building" && phase !== "upcoming" && (
                            <>
                              {" "}
                              <Tag tone="ok">{t("obras.top")}</Tag>
                            </>
                          )}
                        </td>
                        <td className="mut" style={{ fontSize: 13.5 }}>{o.builders.map((b) => b.username).join(", ") || "—"}</td>
                        <td>{townName(o.town)}</td>
                        <td className="num gb-b r">{score === null ? "—" : format.number(score, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td>
                        <td className="num r">{o.votes}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {phase !== "closed" && (
            <Button size="sm" icon="plus" style={{ marginTop: 10 }} disabled={locked} onClick={addObra}>
              {t("obras.add")}
            </Button>
          )}
        </Section>
      ) : (
        <>
          <Section kicker={t("weights.title")}>
            {weights ? (
              <>
                {WEIGHT_KEYS.map((k) => (
                  <div key={k} className="line" style={{ gridTemplateColumns: "minmax(0, 1fr) 90px", padding: "7px 0" }}>
                    <span>{t(`weights.${k}`)}</span>
                    <span className="num gb-b" style={{ textAlign: "right" }}>
                      {weights[k]} %
                    </span>
                  </div>
                ))}
                <p className="mono mut" style={{ fontSize: 12.5, paddingTop: 6 }}>
                  {t("weights.total", { total })}
                </p>
              </>
            ) : (
              <p className="mut">{t("weights.none")}</p>
            )}
            {phase !== "closed" && (
              <Button size="sm" icon="edit" style={{ marginTop: 10 }} disabled={locked} onClick={editWeights}>
                {t("weights.edit")}
              </Button>
            )}
          </Section>
          <Section kicker={t("species.title")}>
            {especies.isError ? (
              <LoadError onRetry={() => void especies.refetch()} />
            ) : especies.isLoading ? (
              <Skeleton />
            ) : (especies.data?.items.length ?? 0) === 0 ? (
              <p className="mut" style={{ padding: "8px 0" }}>
                {t("species.none")}
              </p>
            ) : (
              especies.data?.items.map((s) => (
                <div key={s.id} className="line" style={{ gridTemplateColumns: "minmax(0, 1fr) 150px 80px", padding: "7px 0" }}>
                  <span className="gb-b">{s.name}</span>
                  <span className="mut">{s.rarity}</span>
                  <span className="num" style={{ textAlign: "right" }}>
                    {t("species.pts", { pts: s.rarityPts })}
                  </span>
                </div>
              ))
            )}
            {phase !== "closed" && (
              <Button size="sm" icon="edit" style={{ marginTop: 10 }} disabled={locked || especies.isLoading || especies.isError} onClick={editEspecies}>
                {t("species.edit")}
              </Button>
            )}
          </Section>
        </>
      )}
    </DetailPane>
  )
}

/** Edit a hunt's five weights. Whole numbers that must add up to 100; the running total is on screen and the server refuses any other sum too. */
function PesosDialog({ evento, onClose }: { evento: Evento; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.publicar.eventos.pesos")
  const tw = useTranslations("boletin.despacho.publicar.eventos.weights")
  const shell = useShell()
  const update = useUpdateEvento()
  const start = evento.weights ?? DEFAULT_WEIGHTS
  const [values, setValues] = useState<Record<keyof EventoWeights, string>>({
    tamano: String(start.tamano),
    ivs: String(start.ivs),
    shiny: String(start.shiny),
    nivel: String(start.nivel),
    especie: String(start.especie),
  })
  const [errors, setErrors] = useState<Partial<Record<keyof EventoWeights, string>>>({})
  const [blockError, setBlockError] = useState<string | null>(null)

  const parsed = WEIGHT_KEYS.map((k) => wholeNumber(values[k]))
  const sum = parsed.reduce<number>((acc, n) => acc + (n ?? 0), 0)
  const valid = parsed.every((n) => n !== null && n <= 100)

  const submit = async () => {
    setBlockError(null)
    const next: typeof errors = {}
    WEIGHT_KEYS.forEach((k, i) => {
      const n = parsed[i]
      if (n === null || n > 100) next[k] = t("whole")
    })
    if (Object.keys(next).length === 0 && sum !== 100) next[WEIGHT_KEYS[0]] = t("sum", { sum })
    setErrors(next)
    if (Object.keys(next).length > 0) return
    const weights = Object.fromEntries(WEIGHT_KEYS.map((k, i) => [k, parsed[i] as number])) as EventoWeights
    try {
      await update.mutateAsync({ id: evento.id, weights })
      shell.flash(t("saved", { code: evento.code }))
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker", { code: evento.code })} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={update.isPending} blockError={blockError} onOk={() => void submit()} onClose={onClose}>
      {WEIGHT_KEYS.map((k) => (
        <TextField
          key={k}
          label={`${tw(k)} (%)`}
          value={values[k]}
          onChange={(v) => {
            setValues((s) => ({ ...s, [k]: v }))
            setErrors({})
          }}
          error={errors[k]}
        />
      ))}
      <InfoField label={t("total")}>
        <span style={{ color: valid && sum === 100 ? "var(--ok)" : "var(--bad)" }}>{t("running", { sum })}</span>
      </InfoField>
    </Dialog>
  )
}
