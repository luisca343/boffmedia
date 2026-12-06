"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { CAPTION_11, Icon } from "@boffmedia/ui"
import { cn } from "@/lib/utils"
import { ASSET, staticAsset } from "@/lib/assets"

const GRID_BG: React.CSSProperties = {
  backgroundImage: [
    "radial-gradient(120% 80% at 50% -10%, var(--accent-soft), transparent 60%)",
    "linear-gradient(var(--line) 1px, transparent 1px)",
    "linear-gradient(90deg, var(--line) 1px, transparent 1px)",
  ].join(","),
  backgroundSize: "100% 100%, 100% 48px, 48px 100%",
  WebkitMaskImage: "radial-gradient(90% 70% at 50% 30%, #000 30%, transparent 78%)",
  maskImage: "radial-gradient(90% 70% at 50% 30%, #000 30%, transparent 78%)",
}

/**
 * The framed auth card (grid backdrop + logo + heading + back link) shared by
 * the recover / reset / verify screens. Mirrors the AuthScreen shell so the
 * flows read as one surface.
 */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  const t = useTranslations("auth")

  return (
    <div
      data-ds="boffmedia"
      data-footer-flush
      style={{ minHeight: "calc(100dvh - var(--nav-h))" }}
      className="relative isolate flex flex-col items-center justify-center overflow-hidden px-5 py-14"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 z-local-0 opacity-50" style={GRID_BG} />

      <div className="relative z-local-1 flex w-full max-w-[27.5rem] flex-col gap-[1.125rem] border border-line-2 border-t-[3px] border-t-accent bg-panel px-[2.125rem] pb-[1.875rem] pt-8 shadow-[0_40px_80px_-34px_rgba(0,0,0,0.75)] cut-corner cut-corner-edge [--cut-line:var(--line-2)] corner-16 max-[480px]:px-5 max-[480px]:pt-[1.625rem] max-[480px]:pb-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-display text-20/none font-extrabold italic uppercase text-txt no-underline"
        >
          <img src={staticAsset(ASSET.boffmedia.brand, 'boff-logo.webp')} alt="" className="h-[1.625rem] w-[1.625rem] flex-none object-contain" />
          BOFF<b className="text-accent">MEDIA</b>
        </Link>

        <div className="flex flex-col gap-1.5">
          <h1 className="text-32/[1.02] tracking-text max-[480px]:text-24">{title}</h1>
          {subtitle && (
            <p className="font-body text-14/[1.5] not-italic normal-case text-txt-muted">{subtitle}</p>
          )}
        </div>

        {children}
      </div>

      <Link
        href="/entrar"
        className={cn(CAPTION_11, "relative z-local-1 mt-[1.375rem] inline-flex min-h-6 items-center gap-[0.4375rem] text-txt-dim no-underline transition-colors hover:text-txt focus-ring")}
      >
        <Icon name="back" size={14} /> {t("recover.backToLogin")}
      </Link>
    </div>
  )
}
