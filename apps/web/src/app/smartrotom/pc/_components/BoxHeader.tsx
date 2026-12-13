"use client"

import { useEffect, useState, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { usePcUi } from "../_stores/pcUiStore"
import type { Mon } from "../_types/pc.types"
import { boxName, boxTheme } from "../_utils/boxMeta"
import { fillTone, THEME_ACCENT } from "../_utils/boxThemes"
import { POKEMON_PER_BOX } from "../_utils/constants"
import { Bar, Button, Chip, Icon, Input } from "./ui"
import { TONE_CHIP } from "../_utils/tones"

export interface BoxHeaderProps {
  box: number
  contents: (Mon | null)[]
  secondary?: boolean
  loading?: boolean
  onPrev: () => void
  onNext: () => void
  /** Only the secondary panel closes. */
  onClose?: () => void
}

/**
 * The box's name plate between the arrows: number tile, name (click to rename in
 * place) and how full it is. The box's tools live in `BoxTools`, above the stage.
 */
export function BoxHeader({ box, contents, secondary = false, loading = false, onPrev, onNext, onClose }: BoxHeaderProps) {
  const t = useTranslations("pc")
  const boxMeta = usePcUi((s) => s.boxMeta)
  const renameBox = usePcUi((s) => s.renameBox)

  const name = boxName(boxMeta, box)
  const accent = THEME_ACCENT[boxTheme(boxMeta, box)]
  const count = contents.filter(Boolean).length

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)

  useEffect(() => setDraft(name), [name])

  const commitName = () => {
    setEditing(false)
    renameBox(box, draft.trim() || name)
  }

  return (
    <div className="flex flex-none items-center justify-between gap-2.5 bg-gradient-to-b from-pc-bg/[.55] to-transparent px-3 py-2.5 pcq-999:pcig:py-1">
      <Button variant="neutral" size="sm" iconOnly onClick={onPrev} aria-label={t("box.prev")}>
        <Icon name="chevL" size={16} />
      </Button>

      <div className="pc-plate mx-auto pcq-999:pcig:py-0.5" style={{ "--pc-plate-edge": accent } as CSSProperties}>
        <span
          className="flex h-8 w-8 flex-none items-center justify-center rounded-lg border bg-pc-bg/[.55] font-pc-mono text-[0.8125rem] font-semibold pcq-699:h-7 pcq-699:w-7 pcq-999:pcig:h-6 pcq-999:pcig:w-6 pcq-999:pcig:text-xs"
          style={{ color: accent, borderColor: accent }}
        >
          {String(box + 1).padStart(2, "0")}
        </span>

        <div className="flex min-w-0 flex-col gap-1 pcq-999:pcig:flex-row pcq-999:pcig:items-center pcq-999:pcig:gap-2.5">
          {editing ? (
            <Input
              autoFocus
              size="sm"
              value={draft}
              maxLength={40}
              aria-label={t("box.nameAriaLabel")}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur()
                if (e.key === "Escape") {
                  e.stopPropagation()
                  setDraft(name)
                  setEditing(false)
                }
              }}
              className="font-pc-display text-base font-bold"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              title={t("box.rename")}
              className="flex max-w-full cursor-text items-center gap-2 rounded-md px-1 text-left hover:bg-white/[.06]"
            >
              <h3 className="truncate font-pc-display text-xl font-semibold leading-[1.1] text-pc-fg pcq-999:pcig:text-[1rem]">{name}</h3>
              {secondary && <Chip className={`flex-none ${TONE_CHIP.ok}`}>2ª</Chip>}
            </button>
          )}

          <div className="flex items-center gap-2 px-1 font-pc-mono text-[0.6875rem] text-pc-fg-muted">
            {loading ? (
              <span>{t("box.loading")}</span>
            ) : (
              <>
                <span>{count}/30</span>
                <Bar
                  pct={(count / POKEMON_PER_BOX) * 100}
                  tone={fillTone(count)}
                  height={4}
                  className="w-24 pcq-699:w-[3.75rem]"
                />
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-none gap-1.5">
        {onClose && (
          <Button variant="ghost" size="sm" iconOnly onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={16} />
          </Button>
        )}
        <Button variant="neutral" size="sm" iconOnly onClick={onNext} aria-label={t("box.next")}>
          <Icon name="chevR" size={16} />
        </Button>
      </div>
    </div>
  )
}
