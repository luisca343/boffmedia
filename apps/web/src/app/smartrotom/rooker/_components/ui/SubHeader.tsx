"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Icon } from "./Icon"

/**
 * The sticky title bar of a column or a screen. Blurs the timeline scrolling underneath
 * it, which is why `bg-rk-nav` is a pre-composited translucent colour rather than a
 * token with an alpha channel — a `/85` on a triplet would blur the wrong layer.
 */
export interface SubHeaderProps {
  title: string
  subtitle?: string
  /** Renders a back arrow. Pops the history stack unless `onBack` is given. */
  back?: boolean
  onBack?: () => void
  right?: ReactNode
  /** Keeps the heading for screen readers only, when the rail already names the page. */
  titleHidden?: boolean
}

export function SubHeader({ title, subtitle, back = false, onBack, right, titleHidden = false }: SubHeaderProps) {
  const router = useRouter()
  const t = useTranslations("rooker")

  return (
    <div className="sticky top-0 z-30 flex min-h-[3.375rem] flex-none items-center gap-2 border-b border-rk-line bg-rk-nav px-rk-x backdrop-blur-md rkq-sheet:min-h-[2.875rem]">
      {back && (
        <button
          type="button"
          onClick={() => (onBack ? onBack() : router.back())}
          aria-label={t("common.back")}
          className="-ml-2 grid h-9 w-9 flex-none place-items-center rounded-rk text-rk-fg-muted transition-colors hover:bg-rk-elevated hover:text-rk-fg rkq-phone:h-11 rkq-phone:w-11"
        >
          <Icon name="back" size={20} />
        </button>
      )}
      <div className="min-w-0 flex-1 py-2">
        <h1
          className={
            titleHidden
              ? "sr-only"
              : "truncate font-rk-display text-[1.25rem] font-extrabold leading-none text-rk-fg"
          }
        >{title}</h1>
        {subtitle && <p className="mt-1 truncate text-[0.8125rem] leading-none text-rk-fg-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}
