"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, Icon, Led, Tag, type TagVariant } from "./ui"

export interface MachineLed {
  /** What the figure counts ("Tu marca en intentos"). Visible text, read with the value. */
  label: string
  value: string | number
}

export interface CabinetFrameProps {
  /** Marquee name of the machine. */
  title: string
  /** The small line under the title ("Palabras · reto de hoy"). */
  subtitle?: string
  /** The state of today's round: En curso / Reto resuelto / Sin resolver hoy / Práctica. */
  stateTag?: { label: string; tone?: TagVariant }
  /** «Reto del 10 de diciembre. El mismo Pokémon para todos hasta las 06:00…» */
  retoLine?: string
  /** The marca: the player's best in this browser, in the game's own unit. */
  mark?: MachineLed
  /** Other readouts of the round (Intentos, Cartas volteadas…), under the marca. */
  leds?: MachineLed[]
  /** The short rules in the aside. Plain lines are numbered; a game with more to say (Voltorb's levels, Typedoku's «Nuevo») hands over a node. */
  rules?: string[] | ReactNode
  /** Where the back button goes; Hoy by default. */
  backHref?: string
  children: ReactNode
}

/**
 * The machine screen every game is played on: the way back to Hoy and the state of the
 * day's round on top; under it the red lacquer machine (lit marquee with the game's name,
 * the screen in its dark bezel) and, beside it, the reto line, the marca, the other
 * readouts and the rules. Under 1100px the side panel stacks below the machine. From a
 * 1800px container (the in-game browser, laid out at 1440 and zoomed) the paddings tighten
 * so a game fits 1920x1080 without scrolling: that is a container variant, not a parent selector.
 *
 * The page background belongs to `ArcadeShell`; the frame never paints one.
 */
export function CabinetFrame({
  title,
  subtitle,
  stateTag,
  retoLine,
  mark,
  leds,
  rules,
  backHref = "/smartrotom/arcade",
  children,
}: CabinetFrameProps) {
  const t = useTranslations("arcade")
  const ruleLines = Array.isArray(rules) ? (rules as string[]) : null
  const hasSide = Boolean(retoLine || mark || leds?.length || rules)

  return (
    <section aria-label={title} className="mx-auto flex w-full max-w-[75rem] flex-col gap-3.5 arw-1800:gap-2.5">
      <div className="flex flex-wrap items-center gap-3.5">
        <Button
          variant="neutral"
          size="md"
          href={backHref}
          aria-label={t("cabinet.backAria")}
          icon={<Icon.Chevron s={14} dir="left" />}
        >
          {t("cabinet.back")}
        </Button>
        {stateTag && (
          <Tag variant={stateTag.tone ?? "neutral"} size="lg">
            {stateTag.label}
          </Tag>
        )}
      </div>

      <div
        className={cn(
          "grid items-start gap-6 arw-1800:gap-4",
          hasSide ? "grid-cols-[minmax(0,1fr)_300px] arq-1099:grid-cols-1" : "grid-cols-1",
        )}
      >
        <div className="ar-mach flex min-w-0 flex-col gap-3 px-5 pb-5 pt-4 arq-1099:px-4 arq-699:px-2.5 arq-699:pb-3.5 arw-1800:gap-2 arw-1800:pb-3.5 arw-1800:pt-3">
          <div className="flex items-center gap-4">
            <i aria-hidden className="ar-bulbs hidden flex-1 arw-1100:block" />
            <div className="ar-mq-s mx-auto">
              <h1 className="ar-mq-t font-ar-display text-[28px] font-normal leading-tight arq-699:text-[22px]">{title}</h1>
              {subtitle && <p className="ar-mq-b font-ar text-[15px] font-bold">{subtitle}</p>}
            </div>
            <i aria-hidden className="ar-bulbs hidden flex-1 arw-1100:block" />
          </div>

          <div className="relative grid min-w-0 place-items-center rounded-[18px] border-[8px] border-[#1c0d0a] bg-[radial-gradient(ellipse_at_50%_30%,#20140f,#0c0504_75%)] p-[22px] shadow-[inset_0_0_40px_#000,0_2px_0_rgb(255_255_255/.14)] arq-699:border-[5px] arq-699:p-2.5 arw-1800:px-[22px] arw-1800:py-3.5">
            <div className="w-full min-w-0">{children}</div>
          </div>

        </div>

        {hasSide && (
          <aside className="flex min-w-0 flex-col gap-3 rounded-[14px] border-2 border-ar-line bg-[#24120e] p-5 arw-1800:gap-2 arw-1800:p-4">
            {retoLine && (
              <>
                <h2 className="font-ar-display text-[15px] font-normal leading-tight text-ar-ink">{t("cabinet.reto")}</h2>
                <p className="m-0 font-ar text-[14px] text-ar-dim">{retoLine}</p>
              </>
            )}
            {(mark || leds?.length) && (
              <div className="grid gap-2">
                {[...(mark ? [mark] : []), ...(leds ?? [])].map((led) => (
                  <div key={led.label} className="flex items-center justify-between gap-2.5">
                    <small className="font-ar text-[14px] text-ar-dim">{led.label}</small>
                    <Led value={led.value} />
                  </div>
                ))}
              </div>
            )}
            {mark && <p className="m-0 font-ar text-[13px] text-ar-dim">{t("cabinet.markNote")}</p>}
            {rules && (
              <>
                <h2 className="font-ar-display text-[15px] font-normal leading-tight text-ar-ink">{t("cabinet.rules")}</h2>
                {ruleLines ? (
                  <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 font-ar text-[14px] text-ar-ink">
                    {ruleLines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                ) : (
                  rules
                )}
              </>
            )}
          </aside>
        )}
      </div>
    </section>
  )
}
