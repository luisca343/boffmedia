"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "@boffmedia/ui"
import { TvCP } from "../TvCP"
import { GLARE } from "../landing-shared"
import { TV3_GAMES } from "../landing-data"

type GameKey = (typeof TV3_GAMES)[number]["tk"]

/** One server card. `featured` is the full-bleed hero card of the scene. */
function GameCard({ game, featured }: { game: (typeof TV3_GAMES)[number]; featured?: boolean }) {
  const t = useTranslations("boffmedia.landing.juegos")
  const key = game.tk as GameKey
  return (
    <Link
      href={game.href}
      data-glare
      className={cn(
        "group/game relative flex cursor-pointer flex-col overflow-hidden border border-solid border-line bg-panel no-underline transition-[border-color,transform,box-shadow] duration-[260ms] ease-[cubic-bezier(0.2,0.7,0.3,1)] hover:-translate-y-1 hover:border-[rgba(var(--zr),var(--zg),var(--zb),0.6)] hover:shadow-[0_22px_44px_rgba(0,0,0,0.42)]",
        /* zone-colored energy sweep confirming arrival */
        "after:absolute after:left-0 after:top-0 after:z-[4] after:h-[3px] after:w-0 after:bg-[rgba(var(--zr),var(--zg),var(--zb),1)] after:shadow-[0_0_12px_rgba(var(--zr),var(--zg),var(--zb),0.6)] after:transition-[width] after:duration-[600ms] after:ease-[cubic-bezier(0.16,1,0.3,1)] after:content-[''] hover:after:w-full",
        GLARE,
        featured && "row-span-2 col-span-2 max-[520px]:col-span-1 max-[520px]:row-span-1",
      )}
    >
      <div className={cn("relative overflow-hidden bg-base-2", featured ? "min-h-[17rem] flex-1 max-[520px]:min-h-0 max-[520px]:aspect-[16/9]" : "aspect-[16/9]")}>
        {game.fit === "cover" ? (
          <img
            src={game.img}
            alt=""
            loading="lazy"
            width={1200}
            height={600}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/game:scale-[1.06]"
          />
        ) : (
          // Logo art (transparent PNG): staged on a zone-lit backdrop so it
          // reads as a cover, not a sticker on a flat panel.
          <div className="absolute inset-0 [background:radial-gradient(70%_75%_at_50%_32%,rgba(var(--zr),var(--zg),var(--zb),0.24),transparent_72%),repeating-linear-gradient(-45deg,var(--stripe)_0_10px,transparent_10px_20px)]">
            <img
              src={game.img}
              alt=""
              loading="lazy"
              className="absolute left-[8%] top-[5%] h-[84%] w-[84%] object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.6)] transition-transform duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/game:scale-[1.05]"
            />
          </div>
        )}
        <span
          className="absolute inset-0 [background:linear-gradient(to_top,rgba(5,7,10,0.94)_2%,rgba(5,7,10,0.25)_46%,transparent_72%)]"
          aria-hidden="true"
        />
        <span
          className="absolute right-2.5 top-2 z-[2] font-display text-24 font-extrabold italic leading-[0.8] text-transparent [-webkit-text-stroke:1.4px_rgba(255,255,255,0.5)]"
          aria-hidden="true"
        >
          {String(TV3_GAMES.indexOf(game) + 1).padStart(2, "0")}
        </span>
        <div className="absolute bottom-[0.8125rem] left-[0.9375rem] right-[0.9375rem] z-[2]">
          <span className="mb-[0.5625rem] inline-block bg-[rgba(var(--zr),var(--zg),var(--zb),0.92)] px-[0.5625rem] py-[0.3125rem] font-mono text-10 font-semibold uppercase leading-none tracking-caps text-white transition-[background] duration-[260ms] ease-linear">
            {t(`${key}.tag`)}
          </span>
          <h3 className="font-extrabold italic uppercase leading-[0.94] text-white [font-size:clamp(20px,2.3vw,30px)] [text-shadow:0_2px_22px_rgba(0,0,0,0.6)]">
            {t(`${key}.n`)}
          </h3>
        </div>
      </div>
      <div className="flex flex-col gap-2.5 px-4 pb-4 pt-3.5">
        <p className="font-body text-13 font-normal leading-[1.5] text-txt-muted">{t(`${key}.d`)}</p>
        <span className="mt-auto inline-flex items-center gap-1.5 font-mono text-11 font-semibold uppercase leading-none tracking-display text-txt-muted transition-[color,gap] duration-[140ms] group-hover/game:gap-2.5 group-hover/game:text-[rgba(var(--zr),var(--zg),var(--zb),1)]">
          {t("enterWorld")} <Icon name="arrow" size={14} />
        </span>
      </div>
    </Link>
  )
}

export function TvJuegos() {
  const t = useTranslations("boffmedia.landing.juegos")
  const steps = ["download", "pack", "play"] as const
  const [featured, ...rest] = TV3_GAMES
  return (
    <TvCP
      id="tv-cp1"
      n="01"
      side="l"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={t("lead")}
      stage={
        <div className="grid grid-cols-3 gap-3 max-[520px]:grid-cols-1">
          <GameCard game={featured} featured />
          {rest.map((g) => (
            <GameCard key={g.tk} game={g} />
          ))}
        </div>
      }
    >
      <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
        {steps.map((step, i) => (
          <li
            key={step}
            className="flex items-center gap-[1.125rem] border-l-2 border-solid border-[rgba(var(--zr),var(--zg),var(--zb),0.7)] bg-panel px-5 py-4 transition-[border-color] duration-[260ms]"
          >
            <span className="flex-none font-display text-36 font-extrabold italic leading-none text-[rgba(var(--zr),var(--zg),var(--zb),1)]" aria-hidden="true">
              {i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <h3 className="m-0 font-display text-16 font-bold uppercase leading-tight tracking-text text-txt">
                {step === "download" ? (
                  <Link href="/app" className="text-txt underline decoration-[rgba(var(--zr),var(--zg),var(--zb),0.7)] underline-offset-4 hover:decoration-current">
                    {t(`steps.${step}.title`)}
                  </Link>
                ) : (
                  t(`steps.${step}.title`)
                )}
              </h3>
              <span className="font-body text-13 leading-[1.45] text-txt-muted">{t(`steps.${step}.lead`)}</span>
            </span>
          </li>
        ))}
      </ol>
    </TvCP>
  )
}
