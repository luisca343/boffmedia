"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import type { AssetState, Direction, IssueState, Network } from "../_types/viaria"
import { buildViariaView, issueActionFor, knownViariaError, workActionFor, type ViariaRecords } from "../_utils/viaria/apiMapper"
import { pendingClosures, syncCutClosure, syncWorkClosure, type ClosureOutcome, type ClosurePort, type PendingClosure } from "../_utils/viaria/closure"
import { openIssueForAsset, type IssueDraft } from "../_utils/viaria/issues"
import { buildRestrictionAdd, buildRestrictionRemove } from "../_utils/viaria/restrictions"
import type { RoadMap } from "../_utils/viaria/roadAdapter"
import type { RoadDraft } from "../_utils/viaria/roads"
import type { SignDraft } from "../_utils/viaria/signs"
import type { WorkDraft } from "../_utils/viaria/works"
import { useViariaRecords, type AssetDraft, type WriteResult } from "./useViariaRecords"
import { useViariaRoads } from "./useViariaRoads"

/** What an order answered: done, or the sentence that says why not. Nothing is half told: a refusal is always words. */
export type Done<T = null> = { ok: true; data: T } | { ok: false; message: string }

export type WorkTarget = "active" | "paused" | "finished" | "cancelled"

/** A closure the registers hold and the game does not show yet. */
export interface PendingItem {
  key: string
  text: string
}

/** Everything the five sections read and every order they can give. The catalogue fills it with sample data. */
export interface ViariaDesk {
  net: Network
  /** False outside the game: there is no network to draw, only the registers. */
  live: boolean
  /** False on a server that does not publish its closures one by one. */
  canClose: boolean
  /** Why nothing can be changed right now, or null. */
  locked: string | null
  busy: boolean
  /** Records whose road the game does not publish. They are counted, never guessed. */
  unplaced: number
  pending: PendingItem[]
  retryPending: () => Promise<Done>
  closeSegment: (segmentId: string, direction: Direction, reason: string) => Promise<Done>
  reopenSegment: (segmentId: string, causeId: string) => Promise<Done>
  /** `roadId` null for a new road. */
  saveRoad: (roadId: string | null, draft: RoadDraft) => Promise<Done>
  saveSign: (draft: SignDraft) => Promise<Done<string>>
  removeSign: (signId: string) => Promise<Done>
  addAsset: (draft: AssetDraft) => Promise<Done<string>>
  /** Answers the open report of the asset when its new state needs one, or null. */
  setAssetState: (assetId: string, state: AssetState) => Promise<Done<string | null>>
  withdrawAsset: (assetId: string) => Promise<Done>
  report: (draft: IssueDraft) => Promise<Done<string>>
  advanceIssue: (issueId: string, to: IssueState) => Promise<Done>
  confirmCut: (issueId: string) => Promise<Done>
  scheduleWork: (draft: WorkDraft) => Promise<Done<string>>
  moveWork: (workId: string, to: WorkTarget) => Promise<Done>
}

export type DeskStatus = "loading" | "error" | "offline" | "ready"

const EMPTY_MAP: RoadMap = {
  net: { version: 0, roads: [], nodes: [], segments: [], causes: [], roundabouts: [], assets: [], signs: [], issues: [], works: [], audit: [] },
  keys: new Map(),
  causes: false,
  revision: 0,
}
const NO_RECORDS: ViariaRecords = { vias: [], activos: [], incidencias: [], obras: [], carteles: [], auditoria: [] }

/** Refusal codes the messages know; anything else reads as the generic one. */
const REFUSALS = [
  "revision", "key", "reason", "reasonTooLong", "reasonForbidden", "direction", "accessDirection", "causeId", "unsupported",
  "noKey", "stale_revision", "bad_request", "unknown_key", "cause_not_found", "busy",
] as const
type Refusal = (typeof REFUSALS)[number] | "unknown"
const refusalOf = (code: string): Refusal => ((REFUSALS as readonly string[]).includes(code) ? (code as Refusal) : "unknown")

const DONE: Done = { ok: true, data: null }

/**
 * The desk of «Red viaria»: the network the game reports, the registers of the Gobierno and the orders over both.
 *
 * The registers go first and the game after: a work or a cut is recorded, and only then its closure is asked for,
 * naming its source. A closure that could not be placed stays in `pending` and is retried from a fresh read, so it is
 * never placed twice. Every write carries the revision that was read; a stale one is refused, never forced.
 */
export function useViariaDesk({ ledger, locked }: { ledger: boolean; locked: string | null }): {
  roads: DeskStatus
  registers: DeskStatus
  retry: () => void
  desk: ViariaDesk
} {
  const t = useTranslations("boletin.viaria")
  const roads = useViariaRoads()
  const records = useViariaRecords({ registers: true, ledger })
  const [syncing, setSyncing] = useState(false)

  const map = roads.map ?? EMPTY_MAP
  const { net, refs, unplaced } = useMemo(() => buildViariaView(map, records.records ?? NO_RECORDS), [map, records.records])
  const waiting = useMemo(() => (roads.map && records.records ? pendingClosures(roads.map, net.works, net.issues) : []), [roads.map, records.records, net.works, net.issues])

  const fail = (message: string): { ok: false; message: string } => ({ ok: false, message })
  const refused = (code: string) => fail(t(`restrictionErrors.${refusalOf(code)}`))
  const generic = () => fail(t("api.errors.generic"))
  const fromApi = (result: WriteResult<unknown> & { ok: false }) => {
    const known = knownViariaError(result.code)
    return known ? fail(t(`api.errors.${known}`)) : result.code === "busy" ? fail(t("api.errors.busy")) : generic()
  }
  const answer = (result: WriteResult<unknown>): Done => (result.ok ? DONE : fromApi(result))
  const answerId = (result: WriteResult<{ id: number }>): Done<string> => (result.ok ? { ok: true, data: String(result.data.id) } : fromApi(result))
  const fromClosure = (out: ClosureOutcome): Done =>
    out.status === "applied" ? DONE : out.status === "pending" ? fail(t("closure.pending")) : fail(t("closure.refused", { reason: t(`restrictionErrors.${refusalOf(out.code)}`) }))

  /** The port of the closure sync: always a fresh read of the game, and the revision-checked orders. */
  const port: ClosurePort = {
    read: roads.readFresh,
    apply: async (edit) => {
      const out = await roads.apply(edit)
      return out.ok ? { ok: true } : { ok: false, code: out.code }
    },
  }
  const sync = async (run: () => Promise<ClosureOutcome>): Promise<Done> => {
    setSyncing(true)
    try {
      return fromClosure(await run())
    } finally {
      setSyncing(false)
    }
  }

  const retryOne = (p: PendingClosure): Promise<ClosureOutcome> => {
    const missing = Promise.resolve<ClosureOutcome>({ status: "refused", code: "unknown_key" })
    if (p.kind === "work") {
      const work = net.works.find((w) => w.id === p.id)
      const key = work ? map.keys.get(work.segmentId) : undefined
      return work && key ? syncWorkClosure(port, { workId: work.id, key, closes: true, direction: work.closureDirection ?? "both", reason: work.reason, want: p.want }) : missing
    }
    const issue = net.issues.find((i) => i.id === p.id)
    const key = issue ? map.keys.get(issue.segmentId) : undefined
    return issue && key ? syncCutClosure(port, { issueId: issue.id, key, confirmed: true, reason: issue.detail || issue.title }) : missing
  }

  const report = async (draft: IssueDraft, anomaly: "danado" | "ausente" | null): Promise<Done<string>> => {
    const key = map.keys.get(draft.segmentId)
    if (!key) return refused("noKey")
    const result = answerId(await records.reportIncident(draft, key, anomaly))
    // A cut confirmed with the report closes the road at once. The report stands either way: one that could not be
    // placed shows among the pending closures.
    if (result.ok && draft.cutConfirmed) await sync(() => syncCutClosure(port, { issueId: result.data, key, confirmed: true, reason: draft.detail || draft.title }))
    return result
  }

  const desk: ViariaDesk = {
    net,
    live: roads.map !== null,
    canClose: roads.supportsRestrictions,
    locked,
    busy: records.busy || roads.busy || syncing,
    unplaced: roads.map ? unplaced : 0,
    pending: waiting.map((p) => ({
      key: `${p.kind}-${p.id}-${p.want}`,
      text:
        p.kind === "work"
          ? t("closure.pendingWork", { title: net.works.find((w) => w.id === p.id)?.title ?? p.id, action: p.want === "present" ? t("closure.wantAdd") : t("closure.wantRemove") })
          : t("closure.pendingCut", { title: net.issues.find((i) => i.id === p.id)?.title ?? p.id }),
    })),
    retryPending: async () => {
      let result: Done = DONE
      for (const p of waiting) {
        const one = await sync(() => retryOne(p))
        if (!one.ok) result = one
      }
      return result
    },

    closeSegment: async (segmentId, direction, reason) => {
      const key = map.keys.get(segmentId)
      if (!key) return refused("noKey")
      const built = buildRestrictionAdd({ expectedRevision: map.revision, key, direction, reason })
      if (!built.ok) return refused(built.error)
      const out = await roads.apply(built.edit)
      return out.ok ? DONE : refused(out.code)
    },
    reopenSegment: async (segmentId, causeId) => {
      const key = map.keys.get(segmentId)
      if (!key) return refused("noKey")
      const built = buildRestrictionRemove({ expectedRevision: map.revision, key, causeId })
      if (!built.ok) return refused(built.error)
      const out = await roads.apply(built.edit)
      return out.ok ? DONE : refused(out.code)
    },

    saveRoad: async (roadId, draft) => {
      const viaId = roadId === null ? undefined : refs.viaIdOf(roadId)
      return answer(viaId === undefined || roadId === null ? await records.createRoad(draft) : await records.updateRoad(viaId, draft, refs.revisionOf("road", roadId) ?? ""))
    },

    saveSign: async (draft) => answerId(await records.saveSign(draft)),
    removeSign: async (signId) => answer(await records.removeSign(Number(signId))),
    addAsset: async (draft) => {
      const key = map.keys.get(draft.segmentId)
      return key ? answerId(await records.createAsset(draft, key)) : refused("noKey")
    },
    setAssetState: async (assetId, state) => {
      const asset = net.assets.find((a) => a.id === assetId)
      const revision = refs.revisionOf("asset", assetId)
      if (!asset || !revision) return generic()
      const saved = answer(await records.setAssetState(Number(assetId), state, revision))
      if (!saved.ok || (state !== "damaged" && state !== "missing")) return saved
      // One open report for each damaged or missing thing: the one there is counts.
      const open = openIssueForAsset(net, assetId)
      if (open) return { ok: true, data: open.id }
      const title = t("senales.reportTitle", { thing: t(`inventario.kind.${asset.kind}`) })
      return report({ title, priority: "normal", segmentId: asset.segmentId, assetId, detail: "", cutConfirmed: false }, state === "damaged" ? "danado" : "ausente")
    },
    withdrawAsset: async (assetId) => {
      const revision = refs.revisionOf("asset", assetId)
      return revision ? answer(await records.withdrawAsset(Number(assetId), revision)) : generic()
    },

    report: (draft) => {
      // A report on something damaged or missing carries its anomaly, so the register never holds two of the same.
      const state = net.assets.find((a) => a.id === draft.assetId)?.state
      const told = draft.assetId !== null && openIssueForAsset(net, draft.assetId) !== null
      return report(draft, told ? null : state === "damaged" ? "danado" : state === "missing" ? "ausente" : null)
    },
    advanceIssue: async (issueId, to) => {
      const issue = net.issues.find((i) => i.id === issueId)
      const action = issue ? issueActionFor(to, issue.state) : null
      const revision = refs.revisionOf("issue", issueId)
      return action && revision ? answer(await records.transitionIncident(Number(issueId), action, revision)) : generic()
    },
    confirmCut: async (issueId) => {
      const issue = net.issues.find((i) => i.id === issueId)
      const revision = refs.revisionOf("issue", issueId)
      const key = issue ? map.keys.get(issue.segmentId) : undefined
      if (!issue || !revision || !key) return generic()
      const saved = answer(await records.confirmIncidentCut(Number(issueId), revision))
      return saved.ok ? sync(() => syncCutClosure(port, { issueId, key, confirmed: true, reason: issue.detail || issue.title })) : saved
    },
    scheduleWork: async (draft) => {
      const key = map.keys.get(draft.segmentId)
      return key ? answerId(await records.scheduleWork(draft, key)) : refused("noKey")
    },
    // The register moves first and only then the closure. Pausing keeps it; ending lifts this work's own and no other.
    moveWork: async (workId, to) => {
      const work = net.works.find((w) => w.id === workId)
      const revision = refs.revisionOf("work", workId)
      if (!work || !revision) return generic()
      const saved = answer(await records.transitionWork(Number(workId), workActionFor(to, work.state), revision, to === "cancelled" ? work.reason : undefined))
      const key = map.keys.get(work.segmentId)
      if (!saved.ok || !work.closes || !key || to === "paused") return saved
      return sync(() =>
        syncWorkClosure(port, { workId, key, closes: true, direction: work.closureDirection ?? "both", reason: work.reason, want: to === "active" ? "present" : "absent" }),
      )
    },
  }

  return {
    roads: roads.status,
    registers: records.status,
    retry: () => {
      roads.retry()
      records.retry()
    },
    desk,
  }
}
