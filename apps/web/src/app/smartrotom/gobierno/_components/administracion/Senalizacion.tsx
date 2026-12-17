"use client"

import { LiveRoad } from "./LiveRoad"
import { LiveRecords } from "./LiveRecords"
import { Tabs } from "../boletin"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { env } from "@/config/env.public"
import { GobiernoService } from "@/services/api/smartrotom/gobiernoService"
import { userMessageFrom } from "@/services/boffAPI"
import { useCarteles } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Cartel } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { VIARIA_TABS, viariaTabOf } from "../../_utils/viaria/tabs"
import { BackButton, Button, DetailPane, Dialog, Empty, LoadError, SelectField, Skeleton, Split, TextField, Why } from "../boletin"
import { citizenLock, useShell } from "../shell/ShellContext"
import { useAdminLockText } from "../admin/adminApi"
import { DIR_OPTIONS, HighwaySign, ROAD_TYPES, type CartelDestinationInput, type CartelRoadType } from "../admin/HighwaySign"

const MAX_DESTS = 4
const NEW = "new"

/** The link the cartel image route reads: `tipo`, `via` and, per destination, `destN`, `distN`, `dirN`. */
function shareUrl(tipo: string, highway: string, destinations: Array<{ dest: string; dist: string | number; dir: string }>) {
  let u = `${env.NEXT_PUBLIC_URL}/smartrotom/cartel?tipo=${tipo}&via=${encodeURIComponent(highway)}`
  destinations.forEach((d, i) => {
    if (d.dest || d.dist) u += `&dest${i + 1}=${encodeURIComponent(d.dest)}&dist${i + 1}=${encodeURIComponent(String(d.dist))}&dir${i + 1}=${d.dir}`
  })
  return u
}

/** Every sign is drawn as an autopista (what a saved sign always was): there is no road-type choice to make. */
const ROAD_TYPE: CartelRoadType = "autopista"

const BLANK: CartelDestinationInput[] = [{ dest: "", dist: "", dir: "recto" }]

/**
 * Administración › Señalización: the saved road signs and a builder for a new or an open one. The sign
 * itself is the existing `HighwaySign`, untouched; the share link is the cartel image route's own
 * query string. Removing a sign asks first.
 */
/** Leaving a tab or a sign while a draft holds unsaved text asks first; the browser asks on reload or close. */
type Guard = (proceed: () => void) => void

export function Senalizacion() {
  const tr = useTranslations("boletin.admin.senal.roads")
  const tv = useTranslations("boletin.viaria")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const shell = useShell()
  const tab = viariaTabOf(params.get("tab"))
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const guard: Guard = (proceed) => {
    if (!dirty) return proceed()
    shell.openDialog((close) => (
      <DiscardDialog
        onKeep={close}
        onDiscard={() => {
          setDirty(false)
          close()
          proceed()
        }}
      />
    ))
  }

  // One line, as the 84: the page title and its tabs share the row.
  const tabs = (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
      <h1 className="h1" style={{ fontSize: 36, paddingBottom: 6 }}>{tr("tab")}</h1>
      <Tabs
        idBase="gb-viaria"
        label={tr("tab")}
        value={tab}
        items={VIARIA_TABS.map((id) => ({ id, label: tv(`tabs.${id}`) }))}
        onChange={(next) =>
          guard(() => {
            router.push(`${pathname}?tab=${next}`, { scroll: false })
          })
        }
      />
    </div>
  )

  if (tab === "carteles") return <SavedSigns tabs={tabs} guard={guard} onDirty={setDirty} />
  if (tab === "red" || tab === "rotondas" || tab === "gps") {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="px-5 pt-4">{tabs}</div>
        <LiveRoad tab={tab} />
      </div>
    )
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pt-4">{tabs}</div>
      <LiveRecords tab={tab} />
    </div>
  )
}

function DiscardDialog({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  const t = useTranslations("boletin.viaria.guard")
  return (
    <Dialog kicker={t("kicker")} title={t("title")} intro={t("body")} okLabel={t("discard")} okTone="dan" onOk={onDiscard} onClose={onKeep}>
      {null}
    </Dialog>
  )
}

function SavedSigns({ tabs, guard, onDirty }: { tabs: ReactNode; guard: Guard; onDirty: (dirty: boolean) => void }) {
  const t = useTranslations("boletin.admin.senal")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const carteles = useCarteles()
  const id = params.get("id")
  const list = carteles.data ?? []
  const open = id === NEW ? NEW : (list.find((c) => String(c.id) === id) ?? null)
  const go = (next: string | null) => guard(() => router.push(next ? `${pathname}?id=${next}` : pathname, { scroll: false }))

  return (
    <Split
      open={Boolean(id)}
      listLabel={t("label")}
      header={
        <>
          {tabs}
          <p className="sub">{t("sub")}</p>
          <div className="hstack" style={{ marginTop: 12, justifyContent: "space-between" }}>
            <span className="hint">{t("count", { count: list.length })}</span>
            <Button size="sm" tone="pri" icon="plus" onClick={() => go(NEW)}>
              {t("newSign")}
            </Button>
          </div>
        </>
      }
      list={<div role="tabpanel" id="gb-viaria-panel" aria-labelledby="gb-viaria-carteles">{
        carteles.isLoading ? (
          <Skeleton />
        ) : carteles.isError ? (
          <LoadError onRetry={() => void carteles.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
        ) : list.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} action={{ label: t("newSign"), onClick: () => go(NEW) }} />
        ) : (
          <div role="group" aria-label={t("label")}>
            {list.map((c) => (
              <button
                key={c.id}
                type="button"
                className="line"
                style={{ width: "100%", gridTemplateColumns: "minmax(0, 1fr) auto", textAlign: "left" }}
                aria-current={String(c.id) === id ? "true" : undefined}
                onClick={() => go(String(c.id))}
              >
                <span className="ell">
                  <span className="gb-b">{c.name}</span>
                  <br />
                  <span className="mut" style={{ fontSize: 12.5 }}>
                    {t("rowMeta", { highway: c.highway, count: c.destinations.length })}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )
      }</div>}
      detail={
        open ? (
          <Builder key={open === NEW ? NEW : open.id} cartel={open === NEW ? null : open} onBack={() => go(null)} onSaved={(next) => go(String(next))} onRemoved={() => go(null)} onDirty={onDirty} />
        ) : (
          <main className="det">
            <Empty title={id ? t("goneTitle") : t("noneTitle")} body={id ? t("goneBody") : t("noneBody")} />
          </main>
        )
      }
    />
  )
}

function Builder({ cartel, onBack, onSaved, onRemoved, onDirty }: { cartel: Cartel | null; onBack: () => void; onSaved: (id: number) => void; onRemoved: () => void; onDirty: (dirty: boolean) => void }) {
  const t = useTranslations("boletin.admin.senal")
  const shell = useShell()
  const lockText = useAdminLockText()
  const qc = useQueryClient()
  const { me } = useGobMe()
  const [name, setName] = useState(cartel?.name ?? "")
  const [highway, setHighway] = useState(cartel?.highway ?? "")
  const [dests, setDests] = useState<CartelDestinationInput[]>(cartel ? cartel.destinations.map((d) => ({ dest: d.dest, dist: String(d.dist), dir: d.dir })) : BLANK)
  const [errors, setErrors] = useState<{ name?: string; highway?: string }>({})
  // The draft differs from the saved sign (or from the blank one): leaving it asks first.
  const savedDests = cartel ? cartel.destinations.map((d) => ({ dest: d.dest, dist: String(d.dist), dir: d.dir })) : BLANK
  const isDirty = name !== (cartel?.name ?? "") || highway !== (cartel?.highway ?? "") || JSON.stringify(dests) !== JSON.stringify(savedDests)
  useEffect(() => {
    onDirty(isDirty)
  }, [isDirty, onDirty])
  useEffect(() => () => onDirty(false), [onDirty])
  const lock = citizenLock(me, { offline: shell.offline, money: true })
  const why = lockText(lock)
  const rt = ROAD_TYPES.find((x) => x.value === ROAD_TYPE) ?? ROAD_TYPES[0]
  const url = useMemo(() => shareUrl(ROAD_TYPE, highway, dests), [highway, dests])
  const setDest = (i: number, patch: Partial<CartelDestinationInput>) => setDests((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)))
  const refresh = () => qc.invalidateQueries({ queryKey: ["gob", "carteles"] })

  const save = useMutation({
    // `dist` travels as a number on the wire; the author comes from the session, never from here.
    mutationFn: (b: { name: string; highway: string; destinations: Array<{ dest: string; dist: number; dir: string }> }) =>
      (cartel ? GobiernoService.updateCartel(cartel.id, b) : GobiernoService.createCartel(b)) as Promise<Cartel>,
    onSuccess: (c) => {
      void refresh()
      shell.flash(t(cartel ? "flashUpdated" : "flashCreated", { name: c.name }))
      if (!cartel) onSaved(c.id)
    },
    onError: (e: unknown) => shell.flash(userMessageFrom(e, t("saveFailed"))),
  })

  const submit = () => {
    if (save.isPending) return
    const next = { name: name.trim() ? undefined : t("nameRequired"), highway: highway.trim() ? undefined : t("highwayRequired") }
    setErrors(next)
    if (next.name || next.highway) return
    save.mutate({
      name: name.trim(),
      highway: highway.trim(),
      destinations: dests.filter((d) => d.dest.trim() || d.dist.trim()).map((d) => ({ dest: d.dest.trim(), dist: Number(d.dist) || 0, dir: d.dir })),
    })
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      shell.flash(t("linkCopied"))
    } catch {
      shell.flash(t("linkCopyFailed"))
    }
  }

  return (
    <DetailPane
      bar={
        <>
          <Button tone="pri" icon="check" disabled={lock.off} loading={save.isPending} onClick={submit}>
            {cartel ? t("saveChanges") : t("create")}
          </Button>
          <Button icon="ext" onClick={() => void copy()}>
            {t("copyLink")}
          </Button>
          {cartel && (
            <Button tone="dan" icon="trash" disabled={lock.off} onClick={() => shell.openDialog((close) => <RemoveDialog cartel={cartel} onDone={onRemoved} onClose={close} />)}>
              {t("remove")}
            </Button>
          )}
          {why && <Why>{why}</Why>}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <div className="kick">{cartel ? t("editKicker") : t("newKicker")}</div>
      <h2 className="h2" style={{ marginTop: 4 }}>
        {cartel ? cartel.name : t("newTitle")}
      </h2>

      <div className="cols c2" style={{ marginTop: 18, gap: 28 }}>
        <div className="vstack" style={{ gap: 14 }}>
          <TextField label={t("signName")} value={name} onChange={setName} placeholder={t("signNamePlaceholder")} error={errors.name} />
          <TextField label={t("roadName")} value={highway} onChange={setHighway} placeholder={rt.example} error={errors.highway} />
          <div className="fld">
            <div className="hstack" style={{ justifyContent: "space-between" }}>
              <span className="lbl">{t("destinations", { count: dests.length, max: MAX_DESTS })}</span>
              <Button size="sm" tone="qui" icon="plus" disabled={dests.length >= MAX_DESTS} onClick={() => setDests((d) => [...d, { dest: "", dist: "", dir: "recto" }])}>
                {t("addDestination")}
              </Button>
            </div>
            {dests.map((d, i) => (
              <div key={i} className="vstack" style={{ gap: 8, borderTop: "1px solid var(--h)", paddingTop: 10, marginTop: 8 }}>
                <TextField label={t("destName", { n: i + 1 })} value={d.dest} onChange={(v) => setDest(i, { dest: v })} placeholder={t("destNamePlaceholder")} />
                <div className="hstack" style={{ gap: 10, alignItems: "flex-end" }}>
                  <div className="gb-grow">
                    <TextField label={t("destDist")} value={d.dist} onChange={(v) => setDest(i, { dist: v.replace(/[^\d]/g, "") })} placeholder="120" />
                  </div>
                  <div className="gb-grow">
                    <SelectField label={t("destDir")} value={d.dir} onChange={(v) => setDest(i, { dir: v })} options={DIR_OPTIONS.map((o) => ({ value: o.value, label: t(`dirs.${o.value}`) }))} />
                  </div>
                  <Button size="sm" tone="dan" icon="close" aria-label={t("removeDestination", { n: i + 1 })} onClick={() => setDests((ds) => ds.filter((_, j) => j !== i))} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="vstack" style={{ gap: 10 }}>
          <span className="lbl">{t("preview")}</span>
          <div className="tscroll" style={{ border: "1px solid var(--h)", padding: 16, display: "grid", placeItems: "center" }}>
            <HighwaySign type={ROAD_TYPE} highway={highway} destinations={dests} width={340} />
          </div>
          <span className="hint mono" style={{ wordBreak: "break-all" }}>
            {url}
          </span>
        </div>
      </div>
    </DetailPane>
  )
}

/** «Quitar el cartel»: the saved sign goes for good (its old links stop drawing it), so it asks first. */
function RemoveDialog({ cartel, onDone, onClose }: { cartel: Cartel; onDone: () => void; onClose: () => void }) {
  const t = useTranslations("boletin.admin.senal.removeDialog")
  const shell = useShell()
  const qc = useQueryClient()
  const del = useMutation({
    mutationFn: () => GobiernoService.deleteCartel(cartel.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["gob", "carteles"] })
      shell.flash(t("flash", { name: cartel.name }))
      onDone()
      onClose()
    },
    onError: (e: unknown) => shell.flash(userMessageFrom(e, t("failed"))),
  })
  return (
    <Dialog kicker={t("kicker")} title={t("title", { name: cartel.name })} intro={t("intro")} okLabel={t("ok")} okTone="dan" busy={del.isPending} onOk={() => del.mutate()} onClose={onClose}>
      {null}
    </Dialog>
  )
}
