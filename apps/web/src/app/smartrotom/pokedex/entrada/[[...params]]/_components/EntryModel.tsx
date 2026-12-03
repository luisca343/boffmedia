"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { useTranslations } from "next-intl"
import type { ModelEntry } from "@boffmedia/tools-pokemon/model-catalog"
import { ModelViewer, useReducedMotion, type ModelViewerStatus } from "@boffmedia/tools-pokemon/model-viewer"
import { modelAssetUrl } from "../../../_utils/modelCatalog"
import { heroPill, heroPillActive } from "../../../_utils/heroPill"

interface EntryModelProps {
  entry: ModelEntry
  name: string
  onUnsupported: () => void
  /** Mirrors the viewer: the hero keeps the sprite on screen until "ready", then cross-fades. */
  onStatus: (status: ModelViewerStatus) => void
  /** The hero's toolbar row under the portrait: the clip controls render there, never over the model. */
  controlsTarget: HTMLElement | null
}

/**
 * The 3D model, filling the hero portrait (design: .entry-hero-portrait, 300px). Its playback
 * controls are portaled into the hero's toolbar row below the portrait, so the canvas has the
 * whole box to itself and nothing is drawn over the model.
 */
export function EntryModel({ entry, name, onUnsupported, onStatus, controlsTarget }: EntryModelProps) {
  const t = useTranslations("pokedex.hero")
  const reducedMotion = useReducedMotion()
  const [clip, setClip] = useState("")
  const [playing, setPlaying] = useState(() => !reducedMotion)
  const [status, setStatus] = useState<ModelViewerStatus>("loading")
  const ready = status === "ready"

  // Reduced motion starts paused and forces a pause if it turns on; the user can still press play.
  useEffect(() => {
    if (reducedMotion) setPlaying(false)
  }, [reducedMotion])

  const defaultClip = (entry.clips.find((c) => c.key === "idle") ?? entry.clips[0])?.key
  const activeClip = entry.clips.some((c) => c.key === clip) ? clip : defaultClip

  const clipLabel = (key: string) => {
    if (t.has(`modelClip.${key}`)) return t(`modelClip.${key}`)
    const match = /^(.*)_(\d+)$/.exec(key)
    const base = match?.[1] ?? key
    return t.has(`modelClip.${base}`) ? t(`modelClip.${base}`, { n: match?.[2] ?? "" }) : t("modelClip.other")
  }

  return (
    // Invisible until the first frame is on screen: the sprite underneath stays put meanwhile.
    <div className={`absolute inset-0 transition-opacity duration-300 ease-out ${ready ? "opacity-100" : "opacity-0"}`}>
      {/* No per-variant key: the viewer swaps variants internally and keeps one WebGL context. */}
      <ModelViewer
        entry={entry}
        assetUrl={modelAssetUrl}
        clip={activeClip}
        playing={playing}
        label={t("modelLabel", { name })}
        loading={t("modelLoading")}
        error={t("modelUnavailable")}
        onUnsupported={onUnsupported}
        showStatus={false}
        onStatusChange={(next) => {
          setStatus(next)
          onStatus(next)
        }}
      />
      {ready && entry.clips.length > 0 && controlsTarget && createPortal(
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            aria-pressed={playing}
            aria-label={t(playing ? "modelPause" : "modelPlay")}
            title={t(playing ? "modelPause" : "modelPlay")}
            onClick={() => setPlaying((value) => !value)}
            className={`${heroPill} w-7 justify-center px-0`}
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3 fill-current">
              {playing ? <path d="M4 3h3v10H4zM9 3h3v10H9z" /> : <path d="M4 2.5v11l9-5.5z" />}
            </svg>
          </button>
          {entry.clips.length > 1 && (
            <div role="radiogroup" aria-label={t("modelClips")} className="contents">
              {entry.clips.map((c) => {
                const active = c.key === activeClip
                return (
                  <button
                    key={c.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setClip(c.key)}
                    className={active ? heroPillActive : heroPill}
                  >
                    {clipLabel(c.key)}
                  </button>
                )
              })}
            </div>
          )}
        </div>,
        controlsTarget,
      )}
    </div>
  )
}
