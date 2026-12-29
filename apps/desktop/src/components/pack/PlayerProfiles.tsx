import { useEffect, useRef, useState } from "react"
import { Banner, Button, ConfirmDialog, Empty, Spinner, toast } from "@boffmedia/ui"

import { useT } from "../../i18n"
import {
  exportProfile,
  playerProfiles,
  type PlayerChoices,
  type PlayerProfileView,
  type ProfileAction,
} from "../../runtime"
import { DevicePanel, useDevice } from "./DevicePanel"
import { ProfileLibrary } from "./LibraryPanel"
import { ReviewDialog, ShareDialog } from "./ProfileDialogs"
import { ProfileEditor, newEntry } from "./ProfileEditor"
import { ProfileSettings, SettingRow } from "./ProfileSettings"
import { automatic, baseline, merge, pendingChoices, type Goal } from "./deviceModel"
import {
  adapt,
  available,
  emptyLibrary,
  libraryKey,
  readLibrary,
  saveEntry,
  type Entry,
  type Library,
} from "./profileLibrary"
import { cameraShake, delta, groups, parseProfile, shared } from "./profileModel"
import { categoryOf } from "./profileSummary"

type Props = { slug: string; blocked: boolean; onRuntime?: () => void }
type Section = "current" | "mine" | "device"
const plainLevel: Record<string, string> = { rendimiento: "light", equilibrado: "balanced", calidad: "quality" }
const sections: Section[] = ["current", "mine", "device"]

export function PlayerProfiles({ slug, blocked, onRuntime }: Props) {
  const t = useT("playerProfiles")
  const [view, setView] = useState<PlayerProfileView | null>(null)
  const [draft, setDraft] = useState<PlayerChoices>({})
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [attempt, retry] = useState(0)
  const [section, go] = useState<Section>("current")
  const [dialog, open] = useState<"apply" | "undo" | "share" | "leave" | null>(null)
  const [editing, edit] = useState<Entry | null>(null)
  const [adapter, setAdapter] = useState("")
  const [goal, setGoal] = useState<Goal>("balanced")
  const [book, setBook] = useState(emptyLibrary)
  const [corrupt, setCorrupt] = useState(false)
  const source = useRef<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const manualShake = useRef(false)
  /** What the player had picked when the files changed underneath, put back after rereading them. */
  const unsaved = useRef<PlayerChoices>({})
  const hardware = useDevice(slug, blocked, view?.revision)

  const explain = (e: unknown) => {
    const key = e instanceof Error ? e.message : String(e)
    return ["invalid", "busy", "changed", "incompatible", "recovery"].includes(key) ? key : "io"
  }

  useEffect(() => {
    try {
      source.current = localStorage.getItem(libraryKey)
      setBook(readLibrary(source.current))
    } catch {
      setCorrupt(true)
    }
  }, [])

  const store = (next: Library) => {
    try {
      if (corrupt || localStorage.getItem(libraryKey) !== source.current) throw Error()
      const raw = JSON.stringify(next)
      readLibrary(raw)
      localStorage.setItem(libraryKey, raw)
      source.current = raw
      setBook(next)
      return true
    } catch {
      toast.error(t("storageError"))
      return false
    }
  }

  useEffect(() => {
    if (blocked) return
    let cancelled = false
    setView(null)
    setError("")
    playerProfiles(slug, { kind: "read" })
      .then((next) => {
        if (cancelled) return
        setView(next)
        const kept = Object.fromEntries(
          Object.entries(unsaved.current).filter(([k, v]) => next.tuning?.[k] || next.options[k]?.includes(v)),
        )
        unsaved.current = {}
        setDraft(merge(next, baseline(next), kept))
        manualShake.current = false
      })
      .catch((e) => {
        if (!cancelled) setError(explain(e))
      })
    return () => {
      cancelled = true
    }
  }, [slug, blocked, attempt])

  if (blocked) return <Empty size="panel" icon="lock" title={t("blockedTitle")} description={t("busy")} />
  if (!view)
    return error ? (
      <Banner
        tone="bad"
        actions={
          <Button size="sm" onClick={() => retry((n) => n + 1)}>
            {t("retry")}
          </Button>
        }
      >
        {t(error)}
      </Banner>
    ) : (
      <Spinner />
    )

  const base = baseline(view)
  const changes = pendingChoices(view, draft)
  const diff = delta(base, draft)
  const pending = Object.keys(diff).length
  const bundle = shared(draft, view)
  const shareable = Object.keys(bundle.choices).length > 0
  const locked = book.locks[slug] ?? []
  const mine = available(book, slug)
  const primary = mine.find((p) => p.primary && Object.keys(adapt(p.choices, view).choices).length)

  const label = (k: string, v: string) => {
    const knob = view.tuning?.[k]
    if (!v || v === "custom") return t("value_custom")
    // With an FPS control in view, a preset that names its own FPS would contradict it.
    if (view.tuning?.["t-fps"]?.group === k && plainLevel[v]) return t(plainLevel[v])
    if (knob) return knob.labels.length ? t("quality_" + knob.labels[Number(v) - knob.min]) : v
    return v === "equilibrado" && (k === "rendimiento" || k === "video") ? t("equilibradoFps") : t("value_" + v)
  }
  const inUse = (choices: PlayerChoices) => !Object.keys(delta(draft, merge(view, draft, choices))).length

  const submit = async (action: ProfileAction) => {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const next = await playerProfiles(slug, action)
      setView(next)
      if (action.kind !== "recommend") {
        const choices = shared(base, view).choices
        if (!corrupt && Object.keys(choices).length)
          store({
            ...book,
            history: {
              ...book.history,
              [slug]: [{ time: Date.now(), choices }, ...(book.history[slug] ?? [])].slice(0, 10),
            },
          })
        setDraft(baseline(next))
        manualShake.current = false
        toast.success(t(action.kind === "undo" ? "undone" : "applied"))
      } else toast.success(t(next.recommendation ? "attached" : "detached"))
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
      open(null)
    }
  }

  const load = (choices: PlayerChoices) => {
    if (!Object.keys(choices).length) {
      toast.error(t("incompatible"))
      return false
    }
    const next = merge(view, draft, choices, locked)
    const guarded = Object.keys(choices).some((k) => locked.includes(categoryOf(k, view)))
    if (!Object.keys(delta(draft, next)).length) {
      toast.info(t(guarded && !inUse(choices) ? "lockedAll" : "sameAsCurrent"))
      return false
    }
    if (guarded) toast.info(t("lockedHint"))
    setDraft(next)
    if (choices.sacudida && !locked.includes("sacudida")) manualShake.current = false
    go("current")
    return true
  }
  const receive = (raw: string) => {
    try {
      const { choices, skipped } = parseProfile(raw, view)
      if (load(choices)) toast.success(skipped ? t("skipped", { count: skipped }) : t("loaded"))
    } catch (e) {
      toast.error(t(e instanceof Error && e.message === "incompatible" ? "incompatible" : "invalid"))
    }
  }
  const download = async (values = bundle) => {
    setBusy(true)
    try {
      if (await exportProfile(values)) {
        toast.success(t("exported"))
        open(null)
      }
    } catch (e) {
      toast.error(t(explain(e)))
    } finally {
      setBusy(false)
    }
  }
  const select = (k: string, v: string) => {
    const values: PlayerChoices = { [k]: v }
    if (k === "sacudida") manualShake.current = true
    if (k === "camara" && view.options.sacudida && !manualShake.current && !locked.includes("sacudida"))
      values.sacudida = v === "custom" ? view.current.sacudida! : cameraShake(v)
    setDraft(merge(view, draft, values))
  }
  const runtime = () => (pending ? open("leave") : onRuntime?.())

  const picked = changes.memoria ? Number(draft.memoria) * 1024 : undefined
  const excess = !!hardware.data?.ram && !!picked && picked > hardware.data.ram * 0.6
  const gpu = hardware.data?.gpus.find((g) => g.name === adapter)
  const plan = hardware.data && automatic(view, gpu ? { ...hardware.data, gpus: [gpu] } : hardware.data, goal)
  const machine = groups.system.filter((k) => view.options[k])

  const device = (
    <DevicePanel
      state={hardware}
      heap={picked}
      onRuntime={runtime}
      controls={
        !!machine.length && (
          <div className="border-t border-line first:border-t-0">
            <ul>
              {machine.map((k) => (
                <SettingRow key={k} id={k} {...{ view, draft, base, label }} onSelect={select} />
              ))}
            </ul>
            <p
              className={"px-5 pb-3.5 text-13 " + (excess ? "text-warn" : "text-txt-muted")}
              role={excess ? "alert" : undefined}
            >
              {t(excess ? "excess" : "systemHint")}
            </p>
          </div>
        )
      }
    />
  )
  if (!Object.keys(view.options).length)
    return (
      <div className="grid gap-4">
        <Empty size="panel" icon="sliders" title={t("emptyTitle")} description={t("empty")} />
        {device}
      </div>
    )

  return (
    <section className="text-txt" aria-busy={busy} aria-label={t("hero")}>
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <nav className="mr-auto flex h-9 gap-2 text-14" aria-label={t("hero")}>
          {sections.map((id) => (
            <button
              key={id}
              type="button"
              className="section-tab focus-ring"
              aria-pressed={id === section}
              onClick={() => go(id)}
            >
              {t(id)}
              {id === "mine" && mine.length > 0 && <span className="text-12 text-txt-dim">{mine.length}</span>}
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          {view.undo && (
            <Button
              size="sm"
              variant="ghost"
              icon="undo"
              disabled={busy || !!pending}
              title={pending ? t("undoBlocked") : undefined}
              onClick={() => open("undo")}
            >
              {t("undo")}
            </Button>
          )}
          <Button size="sm" icon="share2" disabled={busy} onClick={() => open("share")}>
            {t("shareShort")}
          </Button>
          <Button size="sm" icon="plus" disabled={busy || !shareable} onClick={() => edit(newEntry(slug))}>
            {t("saveAs")}
          </Button>
        </div>
      </header>

      {corrupt && (
        <Banner tone="bad" className="mb-4">
          {t("storageError")}
        </Banner>
      )}

      <fieldset className="min-w-0" disabled={busy}>
        {section === "device" && device}
        {section === "mine" && (
          <ProfileLibrary
            {...{ book, slug, view, label, inUse, store, load }}
            download={(choices) => void download(shared(choices, view))}
            onCreate={() => edit(newEntry(slug))}
            onEdit={edit}
          />
        )}
        {section === "current" && (
          <ProfileSettings
            {...{ view, draft, base, label, locked, load, receive, inUse, primary, hardware, goal, setGoal }}
            {...{ adapter, setAdapter }}
            plan={plan || undefined}
            onSelect={select}
            setLocked={(next) => void store({ ...book, locks: { ...book.locks, [slug]: next } })}
            onDevice={() => go("device")}
          />
        )}
      </fieldset>

      {(!!pending || !!error) && (
        <div className="sticky bottom-0 z-local-2 mt-4 grid gap-2 bg-base pb-3 pt-2">
          {error && (
            <Banner
              tone="bad"
              actions={
                <Button
                  size="sm"
                  onClick={() => {
                    unsaved.current = changes
                    retry((n) => n + 1)
                  }}
                >
                  {t("retry")}
                </Button>
              }
            >
              {t(error)}
            </Banner>
          )}
          {!!pending && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border border-accent-line bg-panel-2 px-5 py-3">
              <div className="min-w-52 flex-1" role="status">
                <strong className="block text-14 font-semibold">{t("pending", { count: pending })}</strong>
                <span className="block text-13 text-txt-muted">{t("pendingHint")}</span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setDraft(base)
                  manualShake.current = false
                }}
              >
                {t("reset")}
              </Button>
              <Button size="sm" variant="pri" disabled={busy} onClick={() => open("apply")}>
                {t("review")}
              </Button>
            </div>
          )}
        </div>
      )}

      {(dialog === "apply" || (dialog === "undo" && view.undo)) && (
        <ReviewDialog
          mode={dialog === "undo" ? "undo" : "apply"}
          view={view}
          before={base}
          after={dialog === "undo" ? delta(base, view.undo!) : diff}
          label={label}
          warning={dialog === "apply" && excess ? t("excess") : undefined}
          busy={busy}
          onClose={() => open(null)}
          onConfirm={() =>
            void submit(
              dialog === "undo"
                ? { kind: "undo", revision: view.revision }
                : { kind: "apply", choices: changes, revision: view.revision },
            )
          }
        />
      )}
      {dialog === "share" && (
        <ShareDialog
          busy={busy}
          shareable={shareable}
          attached={!!view.recommendation}
          onExport={() => void download()}
          onAttach={() => void submit({ kind: "recommend", revision: view.revision, choices: bundle.choices })}
          onDetach={() => void submit({ kind: "recommend", revision: view.revision, choices: {} })}
          onImport={() => file.current?.click()}
          onClose={() => open(null)}
        />
      )}
      <ConfirmDialog
        open={dialog === "leave"}
        title={t("leaveTitle")}
        body={t("leaveDraft")}
        confirmLabel={t("leaveAction")}
        cancelLabel={t("keepEditing")}
        onClose={() => open(null)}
        onConfirm={() => {
          open(null)
          onRuntime?.()
        }}
      />
      {editing && (
        <ProfileEditor
          key={editing.id}
          initial={editing}
          {...{ slug, view, draft }}
          onClose={() => edit(null)}
          onSave={(entry) => {
            const saved = store(saveEntry(book, entry))
            if (saved) toast.success(t("stored"))
            return saved
          }}
        />
      )}
      <input
        hidden
        ref={file}
        type="file"
        accept=".json,application/json"
        onChange={async (event) => {
          const input = event.currentTarget
          const selected = input.files?.[0]
          if (!selected) return
          open(null)
          try {
            if (selected.size > 16384) toast.error(t("invalid"))
            else receive(await selected.text())
          } catch {
            toast.error(t("io"))
          } finally {
            input.value = ""
          }
        }}
      />
    </section>
  )
}
