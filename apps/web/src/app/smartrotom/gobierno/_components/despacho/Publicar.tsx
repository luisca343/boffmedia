"use client"

import { useId, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import {
  useCloseConsulta,
  useConsultas,
  useCreateAnuncio,
  useCreateArticulo,
  useCreateConsulta,
  useCreateEvento,
  useDeleteAnuncio,
  useEventoEspecies,
  useEventoObras,
  useEventos,
  useAnuncios,
  useNormativa,
  useUpdateAnuncio,
  useUpdateArticulo,
  useUpdateEvento,
} from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Anuncio, Articulo, Consulta, Evento, EventoWeights, Titulo } from "../../_types"
import { gate, type Lock } from "../../_utils/locks"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { PHASE_TONE, WEIGHT_KEYS, obraScore, phaseOf, signedWhole, sortEventos, weightsSum, wholeNumber, zoneArea } from "../../_utils/eventos"
import { townName } from "../../_utils/format"
import { CONSULTA_CONTEXT, CONSULTA_OPTION_MAX, CONSULTA_OPTIONS, CONSULTA_QUESTION, hasConsultaErrors, isConsultaOpen, leadingOptions, sharePercent, validateConsulta, type ConsultaErrors } from "../../_utils/consultas"
import { ARTICLE_NAME, ARTICLE_NUMBER_MAX, ARTICLE_SANCTION_MAX, ARTICLE_TEXT, TITLE_NAME, articleNumbers, hasArticleErrors, validateArticle, type ArticleErrors } from "../../_utils/normativa"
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
  SelectField,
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

type TabId = "tablon" | "eventos" | "consultas" | "normativa"
const TABS: TabId[] = ["tablon", "eventos", "consultas", "normativa"]
const KIND_TONE: Record<Anuncio["kind"], Tone> = { anuncio: "neu", alerta: "bad", evento: "live" }
const TITLE_MIN = 6
const BODY_MIN = 10
/** The weights a new hunt starts with: five whole numbers summing 100, edited from the hunt's own page. */
const DEFAULT_WEIGHTS: EventoWeights = { tamano: 30, ivs: 30, shiny: 15, nivel: 10, especie: 15 }

/**
 * Despacho › Publicar: the editing side of the Sede. Four tabs (`?tab=`): the Tablón notices, the
 * events, the consultas and the Normativa. Everything here is the Alcalde's: below that rank the page stays readable, every control
 * is disabled and the server's own sentence sits once beside the tab's primary button, which the tab's other disabled controls point at.
 * Every action confirms with a flash line; there is no undo, so withdrawing and closing ask first.
 */
export function Publicar() {
  const t = useTranslations("boletin.despacho.publicar")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { isLoading } = useGobMe()
  const tab: TabId = TABS.find((id) => id === params.get("tab")) ?? "tablon"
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
        {tab === "tablon" ? <TablonTab /> : tab === "eventos" ? <EventosTab /> : tab === "consultas" ? <ConsultasTab /> : <NormativaTab />}
      </div>
    </div>
  )
}

/** The page-wide lock of a tab: no identity, offline, or below Alcalde. Its reason is printed once, beside the tab's primary button. */
function usePageLock(key: "publicar" | "evento" | "consulta" | "normativa"): { lock: Lock; why: string | null } {
  const { me } = useGobMe()
  const shell = useShell()
  const lockText = useLockText()
  const lock = gate(me, key, { offline: shell.offline, money: true })
  return { lock, why: lockText(lock) }
}

/**
 * The strip every list tab opens with: its kicker and the one primary action. When the tab is locked
 * the reason sits right under that button (once); the other disabled controls of the tab point at it
 * with `aria-describedby`.
 */
function TabStrip({ kicker, label, icon, tone, lock, why, whyId, onClick }: { kicker: string; label: string; icon: "plus"; tone?: "pri"; lock: Lock; why: string | null; whyId: string; onClick: () => void }) {
  return (
    <div className="mt-2 flex items-center gap-3 border-b border-[var(--i)] pb-2">
      <span className="kick gb-grow">{kicker}</span>
      <span className="inline-flex flex-col items-end gap-1">
        <Button tone={tone} size="sm" icon={icon} disabled={lock.off} aria-describedby={why ? whyId : undefined} onClick={onClick}>
          {label}
        </Button>
        {why && <Why id={whyId}>{why}</Why>}
      </span>
    </div>
  )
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
        <TabStrip kicker={t("kicker")} label={t("new")} icon="plus" tone="pri" lock={lock} why={why} whyId="gb-publicar-why-tablon" onClick={() => compose()} />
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
                <Button size="sm" icon={a.pinned ? "unpin" : "pin"} disabled={lock.off || update.isPending} aria-describedby={why ? "gb-publicar-why-tablon" : undefined} onClick={() => void pin(a)}>
                  {a.pinned ? t("unpin") : t("pin")}
                </Button>
                <Button size="sm" icon="edit" disabled={lock.off} aria-describedby={why ? "gb-publicar-why-tablon" : undefined} onClick={() => compose(a)}>
                  {t("edit")}
                </Button>
                <Button size="sm" tone="dan" icon="trash" disabled={lock.off} aria-describedby={why ? "gb-publicar-why-tablon" : undefined} onClick={() => withdraw(a)}>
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
            <span className="inline-flex flex-col items-end gap-1">
              <Button size="sm" icon="plus" disabled={lock.off} aria-describedby={why ? "gb-publicar-why-evento" : undefined} onClick={create}>
                {t("new")}
              </Button>
              {why && <Why id="gb-publicar-why-evento">{why}</Why>}
            </span>
          </div>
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

// ─── Consultas tab ────────────────────────────────────────────────────────────

function ConsultasTab() {
  const t = useTranslations("boletin.despacho.publicar.consultas")
  const ts = useTranslations("boletin.sede.consultas")
  const format = useFormatter()
  const shell = useShell()
  const { uuid } = useGobMe()
  const consultas = useConsultas(uuid)
  const close = useCloseConsulta()
  const { lock, why } = usePageLock("consulta")

  const list = useMemo(() => [...(consultas.data ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [consultas.data])

  const compose = () => shell.openDialog((closeDialog) => <ConsultaDialog onClose={closeDialog} />)
  const closeEarly = (c: Consulta) =>
    shell.openDialog((closeDialog) => (
      <ConfirmDialog
        kicker={t("close.kicker", { code: c.code })}
        title={t("close.title")}
        intro={t("close.intro")}
        okLabel={t("close.ok")}
        failed={t("flash.failed")}
        onConfirm={async () => {
          await close.mutateAsync(c.id)
          shell.flash(t("flash.closed", { code: c.code }))
        }}
        onClose={closeDialog}
      />
    ))

  return (
    <div className="page scroll">
      <div className="in">
        <TabStrip kicker={t("kicker")} label={t("new")} icon="plus" tone="pri" lock={lock} why={why} whyId="gb-publicar-why-consulta" onClick={compose} />
        {consultas.isError ? (
          <LoadError onRetry={() => void consultas.refetch()} />
        ) : consultas.isLoading ? (
          <Skeleton />
        ) : list.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          list.map((c) => {
            const open = isConsultaOpen(c, Date.now())
            const total = c.totalVotes ?? 0
            const leaders = open ? [] : leadingOptions(c)
            return (
              <article key={c.id} className="border-b border-[var(--h)] py-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="mono gb-b text-[13px]">{c.code}</span>
                  <Tag tone={open ? "live" : "neu"}>{ts(open ? "status.open" : "status.closed")}</Tag>
                  <span className="mut right text-[13px]">
                    {t(open ? "closesAt" : "closedAt", { date: format.dateTime(new Date(c.expiresAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })}
                  </span>
                </div>
                <h3 className="h3" style={{ marginTop: 8 }}>
                  {c.question}
                </h3>
                <p className="mut whitespace-pre-line" style={{ marginTop: 4, maxWidth: "70ch" }}>
                  {c.context}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-3 gbq-phone:grid-cols-1">
                  {c.options.map((o) => {
                    const pct = sharePercent(o.votes ?? 0, total)
                    return (
                      <div key={o.index} className={`border p-2.5 ${leaders.includes(o.index) ? "border-[var(--i)] shadow-[inset_0_0_0_1px_var(--i)]" : "border-[var(--h)]"}`}>
                        <div className="flex items-baseline gap-2">
                          <span className="gb-grow gb-b">{o.label}</span>
                          <span className="mono num text-[13px]">{`${o.votes ?? 0} · ${pct} %`}</span>
                        </div>
                        <div className="meter mt-1.5">
                          <span style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <span className="mut text-[13.5px]">{t("participation", { count: total })}</span>
                  {!open && leaders.length > 0 && <span className="gb-b right text-[14px]">{t("winner", { option: leaders.map((i) => c.options[i]?.label).join(" · ") })}</span>}
                  {open && (
                    <Button size="sm" className="right" disabled={lock.off || close.isPending} aria-describedby={why ? "gb-publicar-why-consulta" : undefined} onClick={() => closeEarly(c)}>
                      {t("close.cta")}
                    </Button>
                  )}
                </div>
              </article>
            )
          })
        )}
      </div>
    </div>
  )
}

/** Publish a consulta: a question, its context, three distinct options and a close time in the future. */
function ConsultaDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("boletin.despacho.publicar.consultas.form")
  const tf = useTranslations("boletin.despacho.publicar.consultas.flash")
  const shell = useShell()
  const create = useCreateConsulta()
  const [question, setQuestion] = useState("")
  const [context, setContext] = useState("")
  const [options, setOptions] = useState<string[]>(() => Array.from({ length: CONSULTA_OPTIONS }, () => ""))
  const [closes, setCloses] = useState("")
  const [errors, setErrors] = useState<ConsultaErrors | null>(null)
  const [blockError, setBlockError] = useState<string | null>(null)

  const setOption = (i: number, v: string) => setOptions((o) => o.map((x, j) => (j === i ? v : x)))

  const submit = async () => {
    setBlockError(null)
    const found = validateConsulta({ question, context, options, closes }, Date.now())
    setErrors(found)
    if (hasConsultaErrors(found)) return
    try {
      const created = await create.mutateAsync({
        question: question.trim(),
        context: context.trim(),
        options: options.map((o) => o.trim()),
        expiresAt: new Date(closes).toISOString(),
      })
      shell.flash(tf("published", { code: created.code }))
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, tf("failed")))
    }
  }

  const optionError = (i: number) => {
    const e = errors?.options[i]
    return e ? t(`option.${e}`, { max: CONSULTA_OPTION_MAX }) : null
  }

  return (
    <Dialog kicker={t("kicker")} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={create.isPending} blockError={blockError} onOk={() => void submit()} onClose={onClose}>
      <TextField
        label={t("questionLabel")}
        value={question}
        onChange={setQuestion}
        maxLength={CONSULTA_QUESTION.max}
        placeholder={t("questionPlaceholder")}
        error={errors?.question ? t(`question.${errors.question}`, { min: CONSULTA_QUESTION.min }) : null}
      />
      <AreaField
        label={t("contextLabel")}
        value={context}
        onChange={setContext}
        maxLength={CONSULTA_CONTEXT.max}
        placeholder={t("contextPlaceholder")}
        error={errors?.context ? t(`context.${errors.context}`, { min: CONSULTA_CONTEXT.min }) : null}
      />
      {options.map((o, i) => (
        <TextField key={i} label={t("optionLabel", { n: i + 1 })} value={o} onChange={(v) => setOption(i, v)} maxLength={CONSULTA_OPTION_MAX} placeholder={t(`optionPlaceholder.${i}`)} error={optionError(i)} />
      ))}
      <DateTimeField label={t("closes")} value={closes} onChange={setCloses} hint={t("closesHint")} error={errors?.closes ? t(`closesError.${errors.closes}`) : null} />
    </Dialog>
  )
}

// ─── Normativa tab ────────────────────────────────────────────────────────────

const NEW_TITLE = "new"

function NormativaTab() {
  const t = useTranslations("boletin.despacho.publicar.normativa")
  const shell = useShell()
  const normativa = useNormativa()
  const { lock, why } = usePageLock("normativa")
  const titles = normativa.data?.titles ?? []

  const add = (title: Titulo | null) => shell.openDialog((close) => <ArticuloDialog titles={titles} initialTitle={title ? String(title.number) : NEW_TITLE} onClose={close} />)
  const edit = (a: Articulo) => shell.openDialog((close) => <ArticuloDialog titles={titles} article={a} initialTitle={String(a.titleNumber)} onClose={close} />)

  return (
    <div className="page scroll">
      <div className="in">
        <TabStrip kicker={t("kicker", { count: normativa.data?.articleCount ?? 0 })} label={t("newTitle")} icon="plus" lock={lock} why={why} whyId="gb-publicar-why-normativa" onClick={() => add(null)} />
        {normativa.isError ? (
          <LoadError onRetry={() => void normativa.refetch()} />
        ) : normativa.isLoading ? (
          <Skeleton />
        ) : titles.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          titles.map((title) => (
            <section key={title.number} style={{ marginTop: 22 }}>
              <div className="flex items-center gap-3 border-b border-[var(--i)] pb-2">
                <span className="kick gb-grow">{t("titleLine", { number: title.number, name: title.name, count: title.articles.length })}</span>
                <Button size="sm" icon="plus" disabled={lock.off} aria-describedby={why ? "gb-publicar-why-normativa" : undefined} onClick={() => add(title)}>
                  {t("add")}
                </Button>
              </div>
              {title.articles.map((a) => (
                <div key={a.id} className="line items-start py-3" style={{ gridTemplateColumns: "56px minmax(0, 1fr) 170px auto" }}>
                  <span className="mono gb-b text-[13px]">{a.number}</span>
                  <span>
                    <span className="gb-b block text-[15px]">{a.name}</span>
                    <span className="block text-[14px] text-[var(--m)]">{a.text}</span>
                  </span>
                  <span className="num text-[13.5px]">{a.sanction || t("noSanction")}</span>
                  <Button size="sm" disabled={lock.off} aria-describedby={why ? "gb-publicar-why-normativa" : undefined} onClick={() => edit(a)}>
                    {t("edit")}
                  </Button>
                </div>
              ))}
            </section>
          ))
        )}
      </div>
    </div>
  )
}

/**
 * Add or edit an article. The number is fixed once published (fines cite it), so editing changes
 * only name, text and sanction. A new title needs its number and name.
 */
function ArticuloDialog({ titles, article, initialTitle, onClose }: { titles: Titulo[]; article?: Articulo; initialTitle: string; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.publicar.normativa.form")
  const tf = useTranslations("boletin.despacho.publicar.normativa.flash")
  const shell = useShell()
  const create = useCreateArticulo()
  const update = useUpdateArticulo()
  const [title, setTitle] = useState(initialTitle)
  const [titleNumber, setTitleNumber] = useState(() => String(titles.reduce((n, x) => Math.max(n, x.number), 0) + 1))
  const [titleName, setTitleName] = useState("")
  const [number, setNumber] = useState(article?.number ?? "")
  const [name, setName] = useState(article?.name ?? "")
  const [text, setText] = useState(article?.text ?? "")
  const [sanction, setSanction] = useState(article?.sanction ?? "")
  const [errors, setErrors] = useState<ArticleErrors & { titleNumber?: "invalid" | "taken" }>({})
  const [blockError, setBlockError] = useState<string | null>(null)
  const isNew = title === NEW_TITLE
  const busy = create.isPending || update.isPending

  const submit = async () => {
    setBlockError(null)
    const found: typeof errors = validateArticle({ number, name, text, sanction, titleName }, articleNumbers(titles), { edit: Boolean(article), newTitle: !article && isNew })
    if (!article && isNew) {
      const n = Number(titleNumber)
      if (!Number.isInteger(n) || n < 1) found.titleNumber = "invalid"
      else if (titles.some((x) => x.number === n)) found.titleNumber = "taken"
    }
    setErrors(found)
    if (hasArticleErrors(found) || found.titleNumber) return
    try {
      if (article) {
        await update.mutateAsync({ id: article.id, name: name.trim(), text: text.trim(), sanction: sanction.trim() || null })
        shell.flash(tf("saved", { number: article.number }))
      } else {
        await create.mutateAsync({
          titleNumber: isNew ? Number(titleNumber) : Number(title),
          ...(isNew ? { titleName: titleName.trim() } : {}),
          number: number.trim(),
          name: name.trim(),
          text: text.trim(),
          ...(sanction.trim() ? { sanction: sanction.trim() } : {}),
        })
        shell.flash(tf("added", { number: number.trim() }))
      }
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, tf("failed")))
    }
  }

  const err = (group: string, code?: string, vars?: Record<string, number>) => (code ? t(`${group}.${code}`, vars) : null)

  return (
    <Dialog
      kicker={t("kicker")}
      title={article ? t("titleEdit", { number: article.number }) : t("titleNew")}
      intro={article ? t("introEdit") : t("introNew")}
      okLabel={article ? t("okEdit") : t("okNew")}
      busy={busy}
      blockError={blockError}
      onOk={() => void submit()}
      onClose={onClose}
    >
      {article ? (
        <InfoField label={t("title")}>{`${article.titleNumber} · ${article.titleName} · ${t("articleNo", { number: article.number })}`}</InfoField>
      ) : (
        <>
          <SelectField
            label={t("title")}
            value={title}
            onChange={setTitle}
            options={[...titles.map((x) => ({ value: String(x.number), label: t("titleOption", { number: x.number, name: x.name })})), { value: NEW_TITLE, label: t("newTitleOption") }]}
          />
          {isNew && (
            <>
              <TextField label={t("titleNumber")} value={titleNumber} onChange={setTitleNumber} maxLength={4} error={err("titleNumberError", errors.titleNumber)} />
              <TextField label={t("titleName")} value={titleName} onChange={setTitleName} maxLength={TITLE_NAME.max} error={err("titleNameError", errors.titleName, { min: TITLE_NAME.min })} />
            </>
          )}
          <TextField label={t("number")} value={number} onChange={setNumber} maxLength={ARTICLE_NUMBER_MAX} placeholder="2.7" hint={t("numberHint")} error={err("numberError", errors.number)} />
        </>
      )}
      <TextField label={t("name")} value={name} onChange={setName} maxLength={ARTICLE_NAME.max} error={err("nameError", errors.name, { min: ARTICLE_NAME.min })} />
      <AreaField label={t("text")} value={text} onChange={setText} maxLength={ARTICLE_TEXT.max} placeholder={t("textPlaceholder")} error={err("textError", errors.text, { min: ARTICLE_TEXT.min })} />
      <TextField label={t("sanction")} value={sanction} onChange={setSanction} maxLength={ARTICLE_SANCTION_MAX} placeholder="500 – 1.500 ₽" hint={t("sanctionHint")} error={errors.sanction ? t("sanctionError", { max: ARTICLE_SANCTION_MAX }) : null} />
    </Dialog>
  )
}
