"use client"

import { useTranslations } from "next-intl"
import type { Mon } from "../_types/pc.types"
import { Button, Modal, Sprite } from "./ui"

export interface OrganizePreviewProps {
  boxName: string
  /** Already translated: the order the player chose. */
  orderLabel: string
  before: (Mon | null)[]
  after: (Mon | null)[]
  moveCount: number
  onApply: () => void
  /** Back to the order menu. */
  onBack: () => void
  onClose: () => void
}

function MiniBox({ title, slots }: { title: string; slots: (Mon | null)[] }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="pb-1.5 text-xs font-semibold text-pc-fg-subtle">{title}</div>
      <div className="grid grid-cols-6 gap-1 rounded-pc-sm border border-pc-line bg-white/[.03] p-1.5">
        {slots.map((m, i) => (
          <span key={i} className="flex aspect-square items-center justify-center rounded bg-white/[.04]">
            {m && <Sprite dex={m.pokemon.dex} form={m.pokemon.form} palette={m.pokemon.palette} className="h-full w-full" />}
          </span>
        ))}
      </div>
    </div>
  )
}

/** What Organizar would do, shown before a single move is sent. */
export function OrganizePreview({ boxName, orderLabel, before, after, moveCount, onApply, onBack, onClose }: OrganizePreviewProps) {
  const t = useTranslations("pc")
  return (
    <Modal
      onClose={onClose}
      title={t("organize.title", { box: boxName })}
      subtitle={`${t("organize.byOrder", { order: orderLabel })} · ${t("organize.moves", { count: moveCount })}`}
      icon="wand"
      width={560}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onBack}>
            {t("organize.back")}
          </Button>
          <span className="flex-1" />
          <Button variant="neutral" size="sm" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" disabled={moveCount === 0} onClick={onApply}>
            {t("organize.apply")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 p-[1.125rem]">
        <div className="flex gap-3">
          <MiniBox title={t("organize.now")} slots={before} />
          <MiniBox title={t("organize.after")} slots={after} />
        </div>
        <p className="text-xs text-pc-fg-subtle">{moveCount === 0 ? t("organize.nothing") : t("organize.hint")}</p>
      </div>
    </Modal>
  )
}
