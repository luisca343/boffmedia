"use client"

import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import type { RoadRestrictionEdit } from "@/services/mcef/mcefApi"
import { Empty, LoadError, Skeleton } from "../boletin"
import { useViariaRoads, type RestrictionOutcome } from "../../_hooks/useViariaRoads"
import { useViariaSession } from "../../_hooks/useViariaSession"
import { buildRestrictionAdd, buildRestrictionRemove } from "../../_utils/viaria/restrictions"
import type { RoadMap } from "../../_utils/viaria/roadAdapter"
import type { Cause } from "../../_types/viaria"
import type { ViariaTab } from "../../_utils/viaria/tabs"
import { PlanoView, initialPlanoState, startPlano, isLiftable, type CloseRequest, type PlanoState } from "./viaria/plano/PlanoView"
import { RotondasView, initialRotondasState, startRotondas, type RotondasState } from "./viaria/rotondas/RotondasView"
import { GpsView, initialGpsState, type GpsViewState } from "./viaria/gps/GpsView"

export type LiveTab = Extract<ViariaTab, "red" | "rotondas" | "gps">

/**
 * The three views that read the real network of Wingull Roads. Outside the game there is no network: the screen says
 * so. A failed read is LoadError with a retry, never sample data. Writes answer with a message in the review dialog.
 */
export function LiveRoad({ tab }: { tab: LiveTab }) {
  const t = useTranslations("boletin.viaria")
  const roads = useViariaRoads()
  if (roads.status === "loading") return <Skeleton />
  if (roads.status === "error") return <LoadError onRetry={roads.retry} />
  if (roads.status === "offline" || !roads.map) return <Empty title={t("offline.title")} body={t("offline.body")} />
  const ready = { map: roads.map, supports: roads.supportsRestrictions, apply: roads.apply, busy: roads.busy }
  if (tab === "red") return <PlanoPanel {...ready} />
  if (tab === "rotondas") return <RotondasPanel {...ready} />
  return <GpsPanel map={roads.map} />
}

type Ready = { map: RoadMap; supports: boolean; apply: (edit: RoadRestrictionEdit) => Promise<RestrictionOutcome>; busy: boolean }

/** The message of a refusal: a draft check, a Roads code, or one of the screen's own checks. */
function useRefusal() {
  const t = useTranslations("boletin.viaria.restrictionErrors")
  return {
    text: (code: string) => t(code),
    fromOutcome: (outcome: RestrictionOutcome) => (outcome.ok ? null : t(outcome.code)),
  }
}

/** The causes of a segment this screen may lift (manual and legacy). Works, issues and cuts stay where they are. */
function liftableOf(map: RoadMap, segmentId: string): Cause[] {
  return map.net.causes.filter((c) => c.segmentId === segmentId && isLiftable(c.kind))
}

function PlanoPanel({ map, supports, apply }: Ready) {
  // The starting selection comes from the real network; a stored session of the operator wins over it.
  const [state, setState] = useViariaSession<PlanoState>("plano", startPlano(map.net))
  const refusal = useRefusal()

  const onCloseChange = async (req: CloseRequest): Promise<string | null> => {
    if (!supports) return refusal.text("unsupported")
    const key = map.keys.get(req.segmentId) ?? null
    if (!key) return refusal.text("noKey")
    if (req.mode === "close") {
      const built = buildRestrictionAdd({ expectedRevision: map.revision, key, direction: req.direction, reason: req.reason })
      return built.ok ? refusal.fromOutcome(await apply(built.edit)) : refusal.text(built.error)
    }
    const causeId = req.causeId ?? liftableOf(map, req.segmentId)[0]?.id ?? null
    if (!causeId) return refusal.text("noOwnCause")
    const built = buildRestrictionRemove({ expectedRevision: map.revision, key, causeId })
    return built.ok ? refusal.fromOutcome(await apply(built.edit)) : refusal.text(built.error)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!supports && <p role="note" className="mut" style={{ margin: "10px 20px 0" }}>{refusal.text("unsupported")}</p>}
      <PlanoView net={map.net} state={state} onChange={setState} idPrefix="gb-red" onCloseChange={supports ? onCloseChange : undefined} />
    </div>
  )
}

function RotondasPanel({ map, supports, apply }: Ready) {
  const [state, setState] = useViariaSession<RotondasState>("rotondas", startRotondas(map.net))
  const [, setPlano] = useViariaSession<PlanoState>("plano", initialPlanoState)
  const [, setGps] = useViariaSession<GpsViewState>("gps", initialGpsState)
  const refusal = useRefusal()
  const router = useRouter()
  const pathname = usePathname()
  const goTab = (tab: ViariaTab) => router.push(`${pathname}?tab=${tab}`, { scroll: false })

  /** Restricts an arm (`open` false) or allows it again (`open` true), one cause at a time. */
  const onSetArm = async (_roundaboutId: string, armId: string, open: boolean, reason: string): Promise<string | null> => {
    if (!supports) return refusal.text("unsupported")
    const key = map.keys.get(armId) ?? null
    if (!key) return refusal.text("noKey")
    if (!open) {
      const built = buildRestrictionAdd({ expectedRevision: map.revision, key, direction: "both", reason })
      return built.ok ? refusal.fromOutcome(await apply(built.edit)) : refusal.text(built.error)
    }
    const causes = liftableOf(map, armId)
    if (causes.length === 0) return refusal.text("noOwnCause")
    if (causes.length > 1) return refusal.text("severalCauses")
    const built = buildRestrictionRemove({ expectedRevision: map.revision, key, causeId: causes[0].id })
    return built.ok ? refusal.fromOutcome(await apply(built.edit)) : refusal.text(built.error)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!supports && <p role="note" className="mut" style={{ margin: "10px 20px 0" }}>{refusal.text("unsupported")}</p>}
      <RotondasView
        net={map.net}
        state={state}
        onChange={setState}
        idPrefix="gb-rotondas"
        onSetArm={supports ? onSetArm : undefined}
        onOpenMap={(nodeId) => {
          setPlano((current) => ({ ...current, nodeId, segmentId: null }))
          goTab("red")
        }}
        onOpenGps={(fromNodeId, toNodeId) => {
          setGps((current) => ({ ...current, from: fromNodeId, to: toNodeId, step: 0 }))
          goTab("gps")
        }}
      />
    </div>
  )
}

function GpsPanel({ map }: { map: RoadMap }) {
  const [state, setState] = useViariaSession<GpsViewState>("gps", initialGpsState)
  const [, setPlano] = useViariaSession<PlanoState>("plano", initialPlanoState)
  const router = useRouter()
  const pathname = usePathname()
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <GpsView
        net={map.net}
        state={state}
        onChange={setState}
        idPrefix="gb-gps"
        audience="operator"
        onRecalculate={() => setState((current) => ({ ...current, plannedVersion: map.net.version }))}
        onOpenPlan={() => router.push(`${pathname}?tab=red`, { scroll: false })}
        onJump={(target, segmentId) => {
          if (target === "plan") {
            setPlano((current) => ({ ...current, segmentId, nodeId: null }))
            router.push(`${pathname}?tab=red`, { scroll: false })
          } else {
            router.push(`${pathname}?tab=${target === "incidents" ? "incidencias" : "obras"}`, { scroll: false })
          }
        }}
      />
    </div>
  )
}
