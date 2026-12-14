"use client"

import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useChangeTitular, useParcela, useParcelaHistorial, useUpdateParcela } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Parcela, Zona } from "../../_types"
import { hrefOf } from "../../_utils/boletinNav"
import { PLOT_TONE, plotKey, plotLocks, zonaInk, type PlotLock } from "../../_utils/catastro"
import { townName } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { AreaField, BackButton, Button, DetailPane, Dialog, Facts, Head, LoadError, PersonField, Section, SelectField, Skeleton, Stamp, TextField, Timeline, Why, type TimelineEntry } from "../boletin"
import { useCensusSearch } from "../sede/ReportDialog"
import { useLockText, useShell } from "../shell/ShellContext"
import { ConvokeAuctionDialog } from "./ConvokeAuctionDialog"

/** The seizure reason the server requires. */
const SEIZE_MIN = 10

type Action = { key: "reassign" | "convoke" | "seize" | "free"; label: string; tone?: "pri" | "dan"; off: boolean; why: string | null; run: () => void }

/**
 * One plot of the Catastro: owner, how it was acquired, the zone's rule and the history of owner
 * changes, with the four actions an officer has on it. An action the plot's own state closes stays
 * in the bar, disabled, with the reason printed beside it (never only in a tooltip). Reassign, free
 * and seize ask the game server first: when it does not answer, the dialog says nothing was changed.
 */
export function PlotFicha({ plot, zona, zonas, onBack }: { plot: Parcela; zona: Zona | null; zonas?: Zona[]; onBack: () => void }) {
  const t = useTranslations("boletin.despacho.catastro.ficha")
  const tk = useTranslations("boletin.catastro.status")
  const tkind = useTranslations("boletin.catastro.kinds")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const detail = useParcela(plot.regionId)
  const history = useParcelaHistorial(plot.regionId)
  const [moreOpen, setMoreOpen] = useState(false)
  const p = detail.data ?? plot
  const key = plotKey(p)
  const state = plotLocks(p)

  const lock = (action: "parcela" | "subasta", why: PlotLock | null) => {
    const l = gate(me, action, { offline: shell.offline, money: true, state: why ? t(`locks.${why}`) : null })
    return { off: l.off, why: lockText(l) }
  }
  const label = `${t("plotTitle", { number: p.number })} · ${townName(p.town)}`

  const open = (render: (close: () => void) => ReactNode) => shell.openDialog(render)
  const actions: Action[] = [
    {
      key: "reassign",
      label: t("actions.reassign"),
      ...lock("parcela", state.reassign),
      run: () =>
        open((close) => <ReassignDialog plot={p} onClose={close} onDone={(name) => shell.flash(tf("plotReassigned", { number: p.number, name }))} />),
    },
    {
      key: "convoke",
      label: t("actions.convoke"),
      tone: "pri",
      ...lock("subasta", state.convoke),
      run: () =>
        open((close) => (
          <ConvokeAuctionDialog regionId={p.regionId} onClose={close} onDone={(code, name) => shell.flash(tf("auctionConvoked", { code, plot: name }))} />
        )),
    },
    {
      key: "seize",
      label: t("actions.seize"),
      tone: "dan",
      ...lock("parcela", state.seize),
      run: () => open((close) => <SeizeDialog plot={p} onClose={close} onDone={() => shell.flash(tf("plotSeized", { number: p.number }))} />),
    },
    {
      key: "free",
      label: t("actions.free"),
      ...lock("parcela", state.free),
      run: () => open((close) => <FreeDialog plot={p} onClose={close} onDone={() => shell.flash(tf("plotFreed", { number: p.number }))} />),
    },
  ]
  const extra = actions.slice(2)

  const acquiredOn = p.acquiredAt ? ` · ${format.dateTime(new Date(p.acquiredAt), { day: "numeric", month: "short", year: "numeric" })}` : ""

  const zoneGate = gate(me, "parcela", { offline: shell.offline, money: true })
  const zoneWhy = lockText(zoneGate)
  const zoneOptions = (zonas ?? []).filter((z) => z.town === p.town)

  const entries: TimelineEntry[] = (history.data?.items ?? []).map((h) => ({
    id: String(h.id),
    when: format.dateTime(new Date(h.changedAt), { day: "numeric", month: "short", year: "numeric" }),
    who: `${h.previousOwner?.username ?? "—"} → ${h.newOwner?.username ?? "—"}`,
    text: h.reason ?? "",
  }))

  return (
    <DetailPane
      bar={
        <>
          {actions.map((a, i) => (
            <span key={a.key} className={`inline-flex flex-col items-start gap-1${i >= 2 ? " x2" : ""}`}>
              <Button tone={a.tone} disabled={a.off} aria-describedby={a.off && a.why ? `gb-plot-why-${a.key}` : undefined} onClick={a.run}>
                {a.label}
              </Button>
              {a.why && <Why id={`gb-plot-why-${a.key}`}>{a.why}</Why>}
            </span>
          ))}
          <Button className="more" aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)}>
            {t("more")}
          </Button>
          {moreOpen && (
            <div className="menu" role="group" aria-label={t("barLabel")}>
              {extra.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  disabled={a.off}
                  onClick={() => {
                    setMoreOpen(false)
                    a.run()
                  }}
                >
                  {a.label}
                  {a.why && <span className="mut"> · {a.why}</span>}
                </button>
              ))}
            </div>
          )}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <Stamp tone={PLOT_TONE[key]}>{tk(key)}</Stamp>
      <div className="kick" style={{ marginTop: 6, color: zona ? zonaInk(zona.kind) : undefined, fontWeight: 600 }}>
        {zona ? `${zona.name} · ${tkind.has(zona.kind) ? tkind(zona.kind) : zona.kind}` : t("noZone")}
      </div>
      <h2 className="h2" style={{ margin: "8px 0 6px" }}>
        {label}
      </h2>
      {key === "embargada" && p.embargoReason && <p className="mut">{t("seizedLine", { reason: p.embargoReason })}</p>}
      {key === "subasta" && p.liveAuctionCode && (
        <p style={{ marginTop: 4 }}>
          {t("auctionLine", { code: p.liveAuctionCode })}{" "}
          <button type="button" className="plink" onClick={() => router.push(`${hrefOf("despacho/casos")}?id=${encodeURIComponent(p.liveAuctionCode ?? "")}`)}>
            {t("goAuction")}
          </button>
        </p>
      )}

      <Section kicker={t("owner")}>
        {p.owner ? (
          <div className="who" style={{ marginTop: 8 }}>
            <Head name={p.owner.username} size={40} />
            <span className="nm">{p.owner.username}</span>
          </div>
        ) : (
          <p className="mut" style={{ marginTop: 8 }}>
            {t("noOwner")}
          </p>
        )}
      </Section>

      <div className="mt-2 border-t-2 border-[var(--i)]">
        <Facts
          items={[
            { label: t("facts.acquisition"), value: p.owner ? (p.acquisition ? `${p.acquisition}${acquiredOn}` : "—") : t("facts.noAcquisition") },
            { label: t("facts.town"), value: townName(p.town) },
            { label: t("facts.kind"), value: zona ? (tkind.has(zona.kind) ? tkind(zona.kind) : zona.kind) : "—" },
          ]}
        />
      </div>

      <Section kicker={t("zone")}>
        <div style={{ marginTop: 4 }}>
          <Button
            size="sm"
            icon="edit"
            disabled={zoneGate.off}
            aria-describedby={zoneWhy ? "gb-plot-why-zone" : undefined}
            onClick={() =>
              open((close) => <ZoneAssignDialog plot={p} options={zoneOptions} onClose={close} onDone={() => shell.flash(tf("plotZoneSaved", { number: p.number }))} />)
            }
          >
            {t("zoneChange")}
          </Button>
          {zoneWhy && (
            <div style={{ marginTop: 6 }}>
              <Why id="gb-plot-why-zone">{zoneWhy}</Why>
            </div>
          )}
        </div>
      </Section>

      <Section kicker={t("norm")}>
        <p style={{ marginTop: 4 }}>{zona?.description || t("noNorm")}</p>
      </Section>

      <Section kicker={t("history")}>
        {history.isError ? (
          <LoadError onRetry={() => void history.refetch()} />
        ) : history.isLoading ? (
          <Skeleton />
        ) : entries.length === 0 ? (
          <p className="mut">{t("historyNone")}</p>
        ) : (
          <Timeline entries={entries} />
        )}
      </Section>
    </DetailPane>
  )
}

/** The failure line a titular write shows in its dialog: the server's own sentence (it names the game being down), else ours. */
const failure = (e: unknown, fallback: string) => userMessageFrom(e, fallback)

/** «Reasignar titular»: the new owner (a known player who is not the current one) and an optional note kept in the history. */
function ReassignDialog({ plot, onClose, onDone }: { plot: Parcela; onClose: () => void; onDone: (name: string) => void }) {
  const t = useTranslations("boletin.despacho.catastro.dialogs.reassign")
  const change = useChangeTitular()
  const [query, setQuery] = useState("")
  const [person, setPerson] = useState<{ uuid: string; name: string } | null>(null)
  const [note, setNote] = useState("")
  const [personError, setPersonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const census = useCensusSearch(query)
  const results = (census.data?.items ?? []).filter((c) => c.uuid !== plot.owner?.uuid)

  const submit = async () => {
    setError(null)
    if (!person) {
      setPersonError(t("personRequired"))
      return
    }
    setPersonError(null)
    try {
      await change.mutateAsync({ regionId: plot.regionId, action: "reassign", ownerUuid: person.uuid, ...(note.trim() && { reason: note.trim() }) })
      onDone(person.name)
      onClose()
    } catch (e) {
      setError(failure(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { number: plot.number })}
      title={t("title")}
      intro={plot.owner ? t("introOwned", { name: plot.owner.username }) : t("intro")}
      okLabel={t("ok")}
      busy={change.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <PersonField
        label={t("person")}
        selected={person?.name ?? null}
        query={query}
        onQueryChange={setQuery}
        results={results.map((c) => ({ name: c.username }))}
        onPick={(name) => {
          const hit = results.find((c) => c.username === name)
          if (hit) setPerson({ uuid: hit.uuid, name: hit.username })
        }}
        onClear={() => setPerson(null)}
        placeholder={t("personPlaceholder")}
        error={personError}
      />
      <TextField label={t("note")} value={note} onChange={setNote} maxLength={255} hint={t("noteHint")} />
    </Dialog>
  )
}

/** «Embargar»: a written reason of at least 10 characters, shown on the ficha and on the public Mapa. */
function SeizeDialog({ plot, onClose, onDone }: { plot: Parcela; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("boletin.despacho.catastro.dialogs.seize")
  const change = useChangeTitular()
  const [reason, setReason] = useState("")
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (reason.trim().length < SEIZE_MIN) {
      setReasonError(t("reasonShort", { min: SEIZE_MIN }))
      return
    }
    setReasonError(null)
    try {
      await change.mutateAsync({ regionId: plot.regionId, action: "seize", reason: reason.trim() })
      onDone()
      onClose()
    } catch (e) {
      setError(failure(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { number: plot.number })}
      title={t("title")}
      intro={plot.owner ? t("introOwned", { name: plot.owner.username }) : t("intro")}
      okLabel={t("ok")}
      okTone="dan"
      busy={change.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <AreaField label={t("reason")} value={reason} onChange={setReason} maxLength={255} placeholder={t("reasonPlaceholder")} hint={t("reasonHint")} error={reasonError} />
    </Dialog>
  )
}

/** «Liberar»: the plot loses its owner and is left vacant, ready to auction. Asks first: there is no undo. */
function FreeDialog({ plot, onClose, onDone }: { plot: Parcela; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("boletin.despacho.catastro.dialogs.free")
  const change = useChangeTitular()
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    try {
      await change.mutateAsync({ regionId: plot.regionId, action: "free" })
      onDone()
      onClose()
    } catch (e) {
      setError(failure(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { number: plot.number })}
      title={t("title", { number: plot.number })}
      intro={plot.owner ? t("introOwned", { name: plot.owner.username }) : t("intro")}
      okLabel={t("ok")}
      okTone={plot.owner ? "dan" : "pri"}
      busy={change.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      {null}
    </Dialog>
  )
}

/** «Zona»: the zone of this plot's town the plot belongs to, or none. Zones group plots for the register; they do not move the plot. */
function ZoneAssignDialog({ plot, options, onClose, onDone }: { plot: Parcela; options: Zona[]; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("boletin.despacho.catastro.dialogs.assignZone")
  const tkind = useTranslations("boletin.catastro.kinds")
  const update = useUpdateParcela()
  const [zonaId, setZonaId] = useState(plot.zonaId != null ? String(plot.zonaId) : "")
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    try {
      await update.mutateAsync({ regionId: plot.regionId, zonaId: zonaId ? Number(zonaId) : null })
      onDone()
      onClose()
    } catch (e) {
      setError(failure(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker", { number: plot.number })} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={update.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <SelectField
        label={t("zone")}
        value={zonaId}
        onChange={setZonaId}
        options={[{ value: "", label: t("none") }, ...options.map((z) => ({ value: String(z.id), label: `${z.name} · ${tkind.has(z.kind) ? tkind(z.kind) : z.kind}` }))]}
      />
    </Dialog>
  )
}
