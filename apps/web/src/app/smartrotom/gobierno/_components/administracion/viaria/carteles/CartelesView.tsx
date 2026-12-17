"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { SignArchive } from "./SignArchive"
import { SignElevation } from "./SignElevation"
import { SignEditor } from "./SignEditor"
import { Why } from "@/app/smartrotom/gobierno/_components/boletin"
import { ViariaStatus } from "../ui/ViariaStatus"
import type { Network, Sign, SignDirection } from "@/app/smartrotom/gobierno/_types/viaria"
import { SIGN_ROWS_MAX, brokenSignRefs, signFromDraft, signLinks, signStages, type SignDraft } from "@/app/smartrotom/gobierno/_utils/viaria/signs"

export interface CartelesState {
  /** An existing sign, «new» for a draft that is not saved yet, or null for nothing open. */
  signId: string | "new" | null
}

export const initialCartelesState: CartelesState = { signId: null }

/** The starting selection: the first saved sign, opened in its elevation and editor, as the 84 does. */
export function startCarteles(net: Network): CartelesState {
  return { signId: net.signs[0]?.id ?? null }
}

export interface CartelesViewProps {
  net: Network
  state: CartelesState
  onChange: (next: CartelesState) => void
  /** Ids of signs Roads reports as the active panel. Roads owns that list; this view only reads it. */
  live: readonly string[]
  /** Saves a new or edited sign. Returns a message when refused, null when saved. */
  onSave?: (sign: Sign) => string | null
  onWithdraw?: (signId: string) => string | null
  onCopyLink?: (signId: string) => void
  onOpenAsset?: (assetId: string) => void
  idPrefix: string
}

const EMPTY: SignDraft = { id: null, name: "", roadCode: "", rows: [{ destination: "", distance: "", direction: "straight" }] }

function draftOf(sign: Sign | undefined): SignDraft {
  if (!sign) return EMPTY
  return {
    id: sign.id,
    name: sign.name,
    roadCode: sign.roadCode,
    rows: sign.rows.map((r) => ({ destination: r.destination, distance: String(r.distance), direction: r.direction as SignDirection })),
  }
}

/**
 * Carteles: the archive of saved signs, the front elevation of the one being edited, and its editor. The
 * preview follows the draft as it is typed; nothing is saved until the editor saves it.
 */
export function CartelesView({ net, state, onChange, live, onSave, onWithdraw, onCopyLink, onOpenAsset, idPrefix }: CartelesViewProps) {
  const t = useTranslations("boletin.viaria.carteles")
  const liveSet = new Set(live)
  const selected = state.signId && state.signId !== "new" ? net.signs.find((s) => s.id === state.signId) : undefined
  // The draft belongs to the selection it was typed for; switching the selection shows that sign's own draft.
  const key = state.signId
  const [edit, setEdit] = useState<{ key: string | null; draft: SignDraft }>({ key: null, draft: EMPTY })
  const base = key === "new" ? EMPTY : draftOf(selected)
  const current: SignDraft = edit.key === key ? edit.draft : base
  const setDraft = (d: SignDraft) => setEdit({ key, draft: d })
  const linked = selected ? signLinks(net, selected.id) : []
  const broken = brokenSignRefs(net)

  const open = (signId: string | "new" | null) => onChange({ signId })

  return (
    <div className="flex min-h-0 flex-1 flex-col">
    <div className="grid min-h-0 flex-1 lg:grid-cols-[286px_minmax(0,1fr)_423px]" style={{ background: "var(--g)" }}>
      <SignArchive net={net} signs={net.signs} selected={selected?.id ?? null} live={liveSet} onSelect={(id) => open(id)} onNew={onSave ? () => open("new") : undefined} />

      <section aria-label={t("preview")} className="flex min-w-0 flex-col" style={{ borderRight: "1px solid var(--h)" }}>
        <p className="kick" style={{ margin: 0, padding: "18px 24px 0" }}>
          {t("previewKicker")}
        </p>
        <div className="flex flex-1 flex-col items-center justify-center overflow-auto px-6">
          {state.signId ? (
            <SignElevation name={current.name} roadCode={current.roadCode} rows={current.rows.map((r) => ({ destination: r.destination, distance: r.distance, direction: r.direction }))} idPrefix={idPrefix} />
          ) : (
            <p className="mut" style={{ margin: 0 }}>
              {t("emptyPreview")}
            </p>
          )}
        </div>
        {broken.length > 0 && (
          <div className="px-6 pb-4">
            <Why icon="warn">{t("brokenRefs", { count: broken.length })}</Why>
          </div>
        )}
        <p className="mut" style={{ margin: 0, padding: "0 24px 16px", fontSize: 12 }}>
          {t("rowsRule", { max: SIGN_ROWS_MAX })}
        </p>
      </section>

      <aside aria-label={t("editor")} className="flex min-h-0 flex-col overflow-auto">
        {state.signId ? (
          <SignEditor
            key={state.signId}
            draft={current}
            onChange={setDraft}
            linked={linked}
            stages={selected ? signStages(net, selected.id, liveSet) : ["saved"]}
            origin={selected?.origin === "roads" ? "roads" : "manual"}
            isNew={state.signId === "new"}
            onSave={
              onSave
                ? (d) => {
                    const sign = signFromDraft(d, d.id ?? newSignId(net))
                    const error = onSave(sign)
                    if (!error && state.signId === "new") onChange({ signId: sign.id })
                    return error
                  }
                : undefined
            }
            onWithdraw={
              onWithdraw
                ? (id) => {
                    const error = onWithdraw(id)
                    if (!error) onChange({ signId: null })
                    return error
                  }
                : undefined
            }
            onCopyLink={onCopyLink}
            onOpenAsset={onOpenAsset}
          />
        ) : (
          <p className="mut" style={{ margin: 0, padding: 24 }}>
            {t("emptyEditor")}
          </p>
        )}
      </aside>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 px-5" style={{ minHeight: 48, borderTop: "1px solid var(--h)", background: "var(--g)" }}>
      <ViariaStatus net={net} />
    </div>
    </div>
  )
}

function newSignId(net: Network): string {
  let max = 0
  for (const s of net.signs) {
    const n = Number(s.id.replace(/^sg/, ""))
    if (Number.isInteger(n) && n > max) max = n
  }
  return `sg${max + 1}`
}
