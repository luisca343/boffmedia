"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, Icon, IconButton, Modal, Select, toast } from "@boffmedia/ui"
import { TmMonCard } from "@/components/boffmedia/ui/tournaments"
import { TournamentsService, type TnMonApi } from "@/services/api/boffmedia/tournamentsService"
import { listBuilderPastes, inspectTeamsheet } from "@boffmedia/tools-pokemon"

/**
 * Mons → the Showdown export they came from.
 *
 * Only the fields the teamsheet stores round-trip (EVs, natures and nicknames
 * were never kept), which is enough: the sheet is what the opponent is shown,
 * not a battle-ready import.
 */
export function monsToPaste(mons: TnMonApi[]): string {
  return mons
    .map((m) =>
      [
        m.item ? `${m.name} @ ${m.item}` : m.name,
        m.ability ? `Ability: ${m.ability}` : null,
        m.tera ? `Tera Type: ${m.tera}` : null,
        ...m.moves.map((mv) => `- ${mv}`),
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n")
}

/**
 * The one place a player writes their teamsheet.
 *
 * The server takes it from any registered participant until the tournament
 * goes live — an entry deadline resolving the field does not close the door —
 * so this belongs on the tournament page. By the time a match page exists the
 * sheet is frozen and every save would be refused.
 */
export function TeamsheetButton({
  tournamentId,
  regulation,
  slug,
  sheet,
  onSaved,
  variant,
}: {
  tournamentId: number
  regulation?: string | null
  slug: string
  sheet: TnMonApi[] | null
  onSaved?: () => void
  variant?: "pri" | "default"
}) {
  const t = useTranslations("torneos.teamsheet")
  const [open, setOpen] = React.useState(false)
  const [paste, setPaste] = React.useState("")
  const [saved, setSaved] = React.useState<Awaited<ReturnType<typeof listBuilderPastes>>>([])
  React.useEffect(() => {
    if (!open) return
    let current = true
    setSaved([])
    void listBuilderPastes()
      .then((teams) => {
        if (current) setSaved(teams)
      })
      .catch(() => {
        if (current) toast.error(t("shelfError"))
      })
    return () => {
      current = false
    }
  }, [open, t])
  const [busy, setBusy] = React.useState(false)
  const has = (sheet?.length ?? 0) > 0

  const [editing, setEditing] = React.useState<number | null>(null)
  const textarea = React.useRef<HTMLTextAreaElement>(null)
  const [unconfirmed, setUnconfirmed] = React.useState(false)
  const [offline, setOffline] = React.useState(false)
  const [attempt, retry] = React.useState(0)
  const [review, setReview] = React.useState<{ key: string; warnings: string[] | null }>()
  const [savedText, setSavedText] = React.useState("")
  const { slots: parsed, starts, issues } = React.useMemo(() => inspectTeamsheet(paste), [paste])
  const mons = React.useMemo<TnMonApi[]>(
    () =>
      parsed.map((s, i) => ({
        slot: i + 1,
        name: s.speciesName,
        item: s.item,
        ability: s.ability,
        tera: s.teraType,
        moves: s.moves,
      })),
    [parsed],
  )
  const incomplete =
    mons.length < 4 || mons.some((m) => !m.name || !m.moves.length || (regulation && !m.ability))
  const invalid = incomplete || !!issues.length
  const key = JSON.stringify([regulation, mons])
  React.useEffect(() => {
    if (!open) return
    const network = () => setOffline(!navigator.onLine)
    network()
    window.addEventListener("online", network)
    window.addEventListener("offline", network)
    return () => {
      window.removeEventListener("online", network)
      window.removeEventListener("offline", network)
    }
  }, [open])
  React.useEffect(() => {
    if (!open || offline || invalid || !regulation) return
    let current = true
    const timer = setTimeout(() => {
      void TournamentsService.reviewSheet(regulation, mons)
        .then((r) => {
          if (current) setReview({ key, warnings: r.data?.problems ?? null })
        })
        .catch(() => {
          if (current) setReview({ key, warnings: null })
        })
    }, 450)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [open, offline, invalid, key, mons, regulation, attempt])
  const selectLine = (line: number) => {
    const el = textarea.current
    if (!el) return
    const lines = el.value.split("\n")
    const offset = lines.slice(0, line - 1).reduce((sum, v) => sum + v.length + 1, 0)
    el.focus()
    el.setSelectionRange(offset, offset + (lines[line - 1]?.length ?? 0))
    el.scrollTop = Math.max(0, (line - 3) * parseFloat(getComputedStyle(el).lineHeight))
  }
  const checkSaved = async () => {
    setBusy(true)
    try {
      const r = await TournamentsService.get(slug)
      if (!r.data) return toast.error(t("unknownSave"))
      const current = monsToPaste(r.data.viewerTeamsheet ?? [])
      setSavedText(current)
      setUnconfirmed(false)
      if (!["draft", "registration"].includes(r.data.status)) {
        setOpen(false)
        toast(t("lateSave"))
      } else if (current === monsToPaste(mons)) toast.success(t("toastOk"))
      else toast(t("different"))
      onSaved?.()
    } catch {
      toast.error(t("unknownSave"))
    } finally {
      setBusy(false)
    }
  }

  // Prefill from what is stored, on every open: saving replaces the whole
  // sheet, so an empty box would quietly wipe a team the player already sent.
  const start = () => {
    const text = monsToPaste(sheet ?? [])
    setSavedText(text)
    setPaste(text)
    setReview(undefined)
    setUnconfirmed(false)
    setEditing(null)
    setOpen(true)
  }

  const save = async () => {
    if (busy || offline || invalid || unconfirmed) return
    setBusy(true)
    try {
      const r = await TournamentsService.setTeamsheet(tournamentId, mons)
      if (!r.success) {
        if (!r.statusCode || r.statusCode >= 500) setUnconfirmed(true)
        else {
          toast.error(r.error || t("validationPaste"))
          onSaved?.()
        }
        return
      }
      setSavedText(monsToPaste(mons))
      setReview({ key, warnings: r.data?.warnings ?? null })
      toast.success(t("toastOk"))
      if (!regulation) setOpen(false)
      onSaved?.()
    } catch {
      setUnconfirmed(true)
    } finally {
      setBusy(false)
    }
  }
  const unchanged = !!savedText && savedText === monsToPaste(mons) && !issues.length
  const warnings = review?.key === key ? review.warnings : undefined

  return (
    <>
      <Button
        size="sm"
        variant={variant ?? (has ? "default" : "pri")}
        icon={has ? "edit" : "upload"}
        onClick={start}
      >
        {has ? t("update") : t("submit")}
      </Button>
      <Modal
        open={open && editing === null}
        onClose={() => !busy && setOpen(false)}
        title={t("title")}
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-11 text-txt-dim">
              {parsed.length ? t("parsedCount", { count: parsed.length }) : t("formatHint")}
            </span>
            <div className="flex gap-2">
              <Button size="sm" disabled={busy} onClick={() => setOpen(false)}>
                {t(unchanged ? "close" : "cancel")}
              </Button>
              <Button
                variant="pri"
                size="sm"
                disabled={busy || invalid || offline || unconfirmed || unchanged}
                onClick={save}
              >
                {t("save")}
              </Button>
            </div>
          </div>
        }
      >
        <p className="mb-3 font-body text-13 leading-[1.5] text-txt-muted">{t("info")}</p>
        {saved.length > 0 && !busy && !unconfirmed && (
          <Select
            aria-label={t("fromBuilder")}
            value=""
            options={[
              { value: "", label: t("fromBuilder") },
              ...saved.map((team) => ({ value: team.id, label: team.name })),
            ]}
            onChange={(id) => {
              const team = saved.find((x) => x.id === id)
              if (team && (!paste.trim() || window.confirm(t("replaceSheet")))) setPaste(team.paste)
            }}
          />
        )}
        <div className="my-3 grid gap-2 text-14" aria-live="polite">
          {savedText && (
            <strong className="flex items-center gap-2">
              <Icon name="check" size={16} className="text-ok" />
              {t(unchanged ? "toastOk" : "draftKept")}
            </strong>
          )}
          {offline && <p>{t("noNetwork")}</p>}
          {unconfirmed && (
            <>
              <p>{t("unknownSave")}</p>
              <Button disabled={busy || offline} onClick={checkSaved}>
                {t("checkSaved")}
              </Button>
            </>
          )}
          {issues.map((issue) => (
            <button
              type="button"
              className="min-h-11 text-left text-info"
              key={issue.line}
              onClick={() => selectLine(issue.line)}
            >
              <Icon name="alert" size={16} /> {t(issue.reason, { n: issue.line })}
            </button>
          ))}
          {!!paste.trim() && incomplete && <p>{t(regulation ? "incomplete" : "minimum")}</p>}
          {regulation && !invalid && (
            <>
              <strong>{regulation}</strong>
              <p>{t("reviewLimits")}</p>
              {warnings === null ? (
                <Button onClick={() => retry((i) => i + 1)}>{t("notChecked")}</Button>
              ) : warnings === undefined ? (
                <p>{t("checking")}</p>
              ) : warnings.length ? (
                <>
                  <b className="text-warn">
                    <Icon name="alert" size={16} /> {t("canContinue")}
                  </b>
                  <ul className="list-disc pl-5">
                    {warnings.map((v, i) => (
                      <li key={i}>{v}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="text-ok">
                  <Icon name="check" size={16} /> {t("noIssues")}
                </p>
              )}
            </>
          )}
        </div>
        {parsed.length > 0 && (
          <ul className="mb-3 grid gap-2 sm:grid-cols-2">
            {parsed.map((mon, i) => (
              <li key={i} className="min-w-0 break-words border border-line p-3 text-13">
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-bold"
                  onClick={() => (issues.length ? selectLine(starts[i]) : setEditing(i))}
                >
                  {mon.speciesName}
                  <Icon name="edit" size={16} />
                </button>
                <p>{[mon.item, mon.ability, mon.teraType].filter(Boolean).join(" · ")}</p>
                <p className="text-txt-muted">{mon.moves.join(" · ")}</p>
                {!mon.teraType && regulation?.includes("regi") && (
                  <span className="text-warn">{t("missingTera")}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <textarea
          ref={textarea}
          disabled={busy || unconfirmed}
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={12}
          aria-label={t("pasteLabel")}
          placeholder={
            "Incineroar @ Safety Goggles\nAbility: Intimidate\nTera Type: Ghost\n- Fake Out\n- Flare Blitz\n…"
          }
          className="w-full resize-y border border-solid border-line bg-base px-3 py-2 font-mono text-12 leading-[1.5]"
        />
      </Modal>
      {editing != null && mons[editing] && (
        <EditMon
          mon={mons[editing]}
          cancel={() => setEditing(null)}
          apply={(mon) => {
            const lines = paste.split("\n")
            const from = starts[editing] - 1
            let end = from + 1
            while (end < lines.length && lines[end].trim()) end++
            const privateLines = lines
              .slice(from + 1, end)
              .filter((line) => !/^(Ability:|Tera Type:|- )/.test(line.trim()))
            const original = lines[from].split(" @ ")[0].trim()
            const formatted = monsToPaste([mon]).split("\n")
            if (mon.name === mons[editing].name) formatted[0] = original + (mon.item ? " @ " + mon.item : "")
            lines.splice(from, end - from, ...formatted, ...privateLines)
            setPaste(lines.join("\n"))
            setEditing(null)
          }}
        />
      )}
    </>
  )
}

function EditMon({
  mon,
  cancel,
  apply,
}: {
  mon: TnMonApi
  cancel: () => void
  apply: (v: TnMonApi) => void
}) {
  const t = useTranslations("torneos.teamsheet")
  const [values, setValues] = React.useState([
    mon.name,
    mon.item ?? "",
    mon.ability ?? "",
    mon.tera ?? "",
    ...Array.from({ length: 4 }, (_, i) => mon.moves[i] ?? ""),
  ])
  const [name, item, ability, tera, ...moves] = values.map((v) => v.trim())
  const labels = [
    t("speciesField"),
    t("itemField"),
    t("abilityField"),
    t("teraField"),
    ...moves.map((_, i) => t("moveField", { n: i + 1 })),
  ]
  return (
    <Modal
      open
      onClose={cancel}
      title={t("editMon", { name: mon.name })}
      footer={
        <div className="grid gap-3">
          <Button
            variant="pri"
            disabled={!name || !moves.some(Boolean) || name.includes(" @ ")}
            onClick={() => apply({ name, item, ability, tera, moves: moves.filter(Boolean) })}
          >
            {t("applyMon")}
          </Button>
          <Button onClick={cancel}>{t("cancel")}</Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        {values.map((value, i) => (
          <label key={i} className="grid min-w-0 gap-1 text-14 font-bold">
            {labels[i]}
            <input
              className="min-h-11 w-full min-w-0 border border-line bg-base px-3 text-16 font-normal"
              value={value}
              onChange={(e) => {
                const v = e.target.value
                setValues((old) => old.map((x, j) => (i === j ? v : x)))
              }}
            />
          </label>
        ))}
      </div>
    </Modal>
  )
}

/**
 * The sheet as the mon cards used everywhere else a teamsheet is shown, so a
 * player checks their own list in the same format their opponent will read it.
 */
export function TeamsheetGrid({ mons }: { mons: TnMonApi[] }) {
  return (
    <div className="grid grid-cols-3 gap-2.5 max-[760px]:grid-cols-2 max-[520px]:grid-cols-1">
      {mons.map((m, i) => (
        <TmMonCard
          key={m.slot ?? i}
          mon={{
            slot: m.slot,
            dex: m.dex,
            name: m.name,
            // TmMon wants both filled; an em dash is what the match page shows
            // for a mon submitted without an item or a tera type.
            item: m.item ?? "—",
            ability: m.ability,
            tera: m.tera ?? "—",
            moves: m.moves,
          }}
        />
      ))}
    </div>
  )
}

/**
 * Read a submitted team in full, without opening the paste editor. Pass `name`
 * when the sheet is someone else's — the modal is titled "my team" otherwise,
 * and this button is reused for opponents' sheets on an open-teamsheet
 * tournament and for every entrant in the admin panel.
 */
export function TeamsheetViewButton({
  sheet,
  name,
  compact,
}: {
  sheet: TnMonApi[] | null
  name?: string
  /** Icon-only, for table rows where a labelled button would not fit. */
  compact?: boolean
}) {
  const t = useTranslations("torneos.teamsheet")
  const [open, setOpen] = React.useState(false)
  if (!sheet?.length) return null

  return (
    <>
      {compact ? (
        <IconButton
          size="sm"
          variant="ghost"
          name="eye"
          aria-label={t("view")}
          onClick={() => setOpen(true)}
        />
      ) : (
        <Button size="sm" icon="eye" onClick={() => setOpen(true)}>
          {t("view")}
        </Button>
      )}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={name ? t("ofPlayer", { name }) : t("title")}
        size="lg"
        footer={
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setOpen(false)}>
              {t("close")}
            </Button>
          </div>
        }
      >
        <TeamsheetGrid mons={sheet} />
      </Modal>
    </>
  )
}
