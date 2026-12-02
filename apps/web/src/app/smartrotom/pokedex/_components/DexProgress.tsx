"use client"

import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useBoffSession } from "@/services/useBoffSession"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"

/**
 * The signed-in player's dex completion as a ring: caught (accent) over seen (muted).
 * Loading renders a skeleton, never `0/0`; signed out renders a hint instead.
 */
export function DexProgress({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("pokedex")
  const { status } = useBoffSession()
  const uuid = useRotomUuid()
  const { pokedexData, isLoading, error } = usePokedexData()

  const signedOut = status === "unauthenticated" || (status === "authenticated" && !uuid)
  const size = collapsed ? 40 : 60

  if (signedOut || (!pokedexData && error && !isLoading)) {
    const message = signedOut ? t("sidebar.progressSignedOut") : t("sidebar.progressUnavailable")
    if (collapsed) {
      return (
        <div className="grid place-items-center" title={message}>
          <Ring size={size} stroke={4} caught={0} seen={0} total={1} />
        </div>
      )
    }
    return (
      <div className="flex items-center gap-3 rounded-[14px] bg-white/[0.025] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
        <Ring size={44} stroke={4} caught={0} seen={0} total={1} />
        <p className="m-0 text-[0.75rem] leading-snug text-pk-surface-400">{message}</p>
      </div>
    )
  }

  if (!pokedexData) {
    return collapsed ? (
      <div className="mx-auto h-10 w-10 rounded-full bg-white/[0.05] motion-safe:animate-pulse" aria-hidden="true" />
    ) : (
      <div className="flex items-center gap-3 rounded-[14px] bg-white/[0.025] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]" aria-hidden="true">
        <div className="h-[60px] w-[60px] shrink-0 rounded-full bg-white/[0.05] motion-safe:animate-pulse" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-4 w-24 rounded bg-white/[0.06] motion-safe:animate-pulse" />
          <div className="h-3 w-20 rounded bg-white/[0.04] motion-safe:animate-pulse" />
          <div className="h-3 w-16 rounded bg-white/[0.04] motion-safe:animate-pulse" />
        </div>
      </div>
    )
  }

  const total = Math.max(1, pokedexData.totalPokemon)
  const caught = pokedexData.caughtCount
  const seen = Math.max(pokedexData.seenCount, caught)
  const pct = Math.min(100, Math.round((caught / total) * 100))
  const label = t("sidebar.progressAria", { caught, total, pct, seen: pokedexData.seenCount })

  if (collapsed) {
    return (
      <div className="relative mx-auto grid place-items-center" role="img" aria-label={label} title={label}>
        <Ring size={size} stroke={4} caught={caught} seen={seen} total={total} />
        <span className="absolute font-pk-mono text-xs font-bold tabular-nums text-pk-surface-100">{pct}%</span>
      </div>
    )
  }

  return (
    <div
      className="relative flex items-center gap-3 overflow-hidden rounded-[14px] bg-white/[0.025] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
      role="img"
      aria-label={label}
    >
      <div className="relative grid shrink-0 place-items-center">
        <Ring size={size} stroke={5} caught={caught} seen={seen} total={total} />
        <span className="absolute font-pk-display text-[0.8125rem] font-bold tabular-nums text-pk-surface-50">
          {pct}
          <span className="text-xs font-normal text-pk-surface-400">%</span>
        </span>
      </div>
      {/* No visible title: the figures say what this is; role="img" + aria-label names it. */}
      <div className="relative flex min-w-0 flex-col gap-1">
        <span className="font-pk-display text-[0.9375rem] font-bold tabular-nums leading-tight text-pk-surface-50">
          {caught}
          <span className="font-normal text-pk-surface-400"> / {total}</span>
        </span>
        {/* Legend keys for the ring's two arcs. */}
        <span className="flex flex-col gap-1 text-xs leading-tight text-pk-surface-400">
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--pk-accent, #fb923c)" }} />
            {t("progress_captured")}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-pk-surface-400/60" />
            {t("progress_seen")}
            <b className="font-pk-mono font-bold tabular-nums text-pk-surface-200">{pokedexData.seenCount}</b>
          </span>
        </span>
      </div>
    </div>
  )
}

function Ring({ size, stroke, caught, seen, total }: { size: number; stroke: number; caught: number; seen: number; total: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const frac = (n: number) => Math.max(0, Math.min(1, n / total))
  const dash = (n: number) => `${frac(n) * c} ${c}`
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
      <circle className="dex-ring-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
      {seen > 0 && (
        <circle className="dex-ring-seen" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={dash(seen)} />
      )}
      {caught > 0 && (
        <circle className="dex-ring-caught" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={dash(caught)} />
      )}
    </svg>
  )
}
