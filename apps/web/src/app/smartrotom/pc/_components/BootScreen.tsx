"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { useSpriteManifestStore } from "@/stores/spriteManifestStore"
import { usePcUuid } from "../_hooks/queries"
import { Icon } from "./ui"

const CELLS = 18
/** The boot never holds the board hostage: past this it hands over regardless. */
const MAX_BOOT_MS = 4000

/**
 * A short boot bound to the two things the board cannot draw without: the session
 * (every endpoint is keyed by it) and the sprite manifest (every slot resolves its
 * image through it). The moment both land it returns null, and the board underneath is
 * already showing its skeleton boxes for the storage and party reads, so the hand-over
 * is the same frame and nothing jumps.
 */
export function BootScreen() {
  const t = useTranslations("pc")
  const uuid = usePcUuid()
  const manifest = useSpriteManifestStore((s) => s.manifest)
  const [late, setLate] = useState(false)

  useEffect(() => {
    const id = window.setTimeout(() => setLate(true), MAX_BOOT_MS)
    return () => window.clearTimeout(id)
  }, [])

  const steps = [!!uuid, !!manifest]
  const done = steps.filter(Boolean).length
  if (late || done === steps.length) return null

  const pct = Math.round((done / steps.length) * 100)
  const phase = t("boot.connecting")

  return (
    <div
      className="fixed inset-0 z-[300] flex animate-pc-fade flex-col items-center justify-center gap-6 bg-pc-bg font-pc text-pc-fg motion-reduce:animate-none"
      style={{
        background:
          "radial-gradient(900px 600px at 50% 26%, rgb(var(--pc-accent) / .14), transparent 60%), rgb(var(--pc-bg))",
      }}
    >
      <span className="pc-boot-scan" />

      <div className="relative z-10 flex flex-col items-center gap-3.5">
        <div className="relative flex h-[5.25rem] w-[5.25rem] animate-pc-pulse-glow items-center justify-center rounded-[23px] border border-pc-line-strong bg-gradient-to-br from-[#1f3a63] to-[#0c1830] shadow-[inset_0_0_24px_-6px_rgb(79_155_255_/_.7)] motion-reduce:animate-none">
          <Icon name="boxes" size={42} className="text-pc-accent" />
          <span className="absolute inset-0 animate-pc-boot-spin motion-reduce:animate-none">
            <i className="absolute -top-[0.3125rem] left-1/2 -ml-[0.34375rem] block h-[0.6875rem] w-[0.6875rem] rounded-pc-pill bg-pc-cyan shadow-[0_0_12px_rgb(var(--pc-cyan))]" />
          </span>
        </div>
        <div className="text-center">
          <div className="font-pc-display text-[1.3125rem] font-bold tracking-[.14em]">
            SMARTROTOM <span className="text-pc-accent">PC</span>
          </div>
          <div className="mt-[0.3125rem] font-pc-mono text-[0.6875rem] tracking-[.06em] text-pc-fg-subtle">
            {t("topbar.subtitle")}
          </div>
        </div>
      </div>

      <div className="pc-glass relative z-10 w-[18.5rem] overflow-hidden rounded-[18px] p-[0.8125rem] shadow-[0_18px_40px_-18px_rgb(0_0_0_/_.7)]">
        <span className="pc-wp pc-wp-classic pc-wp-dots opacity-50" />
        <div className="relative z-10 grid grid-cols-6 gap-1.5">
          {Array.from({ length: CELLS }, (_, i) => (
            <div key={i} className="pc-slot pc-slot-empty pc-slot-pending aspect-square" />
          ))}
        </div>
      </div>

      <div className="relative z-10 w-[18.5rem]">
        <div className="mb-2 flex items-center justify-between font-pc-mono text-[0.71875rem]">
          <span className="flex items-center gap-2 text-pc-fg-muted">
            <span className="h-[0.4375rem] w-[0.4375rem] animate-pc-boot-blink rounded-pc-pill bg-pc-green shadow-[0_0_8px_rgb(var(--pc-green))] motion-reduce:animate-none" />
            {phase}
          </span>
          <span className="font-bold text-pc-accent">{pct}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-pc-pill bg-white/[.08]">
          <span
            className="block h-full transition-[width] duration-200"
            style={{
              width: `${pct}%`,
              background: "linear-gradient(90deg, rgb(var(--pc-accent)), rgb(var(--pc-cyan)))",
              boxShadow: "0 0 12px rgb(var(--pc-accent))",
            }}
          />
        </div>
      </div>
    </div>
  )
}
