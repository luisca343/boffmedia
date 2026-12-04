import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "@boffmedia/ui"
import { TvCP } from "../TvCP"
import { GLARE } from "../landing-shared"
import { TV3_GAMES } from "../landing-data"

export function TvJuegos() {
  const t = useTranslations("boffmedia.landing.juegos")
  const gameKeys = ["wingull", "bingo", "zomboff"] as const
  return (
    <TvCP
      id="tv-cp4"
      n="04"
      side="r"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={t("lead")}
    >
      <div className="grid grid-cols-2 gap-3 max-[520px]:grid-cols-1">
        {TV3_GAMES.map((g, i) => (
          <Link
            key={g.n}
            href="/juegos"
            data-glare
            className={cn(
              "group/game relative flex cursor-pointer flex-col overflow-hidden border border-solid border-line bg-panel transition-[border-color,transform,box-shadow] duration-[260ms] ease-[cubic-bezier(0.2,0.7,0.3,1)] hover:-translate-y-1 hover:border-[rgba(var(--zr),var(--zg),var(--zb),0.6)] hover:shadow-[0_22px_44px_rgba(0,0,0,0.42)]",
              /* zone-colored energy sweep confirming arrival */
              "after:absolute after:left-0 after:top-0 after:z-[4] after:h-[3px] after:w-0 after:bg-[rgba(var(--zr),var(--zg),var(--zb),1)] after:shadow-[0_0_12px_rgba(var(--zr),var(--zg),var(--zb),0.6)] after:transition-[width] after:duration-[600ms] after:ease-[cubic-bezier(0.16,1,0.3,1)] after:content-[''] hover:after:w-full",
              GLARE,
              i === 0 && "col-span-full",
            )}
          >
            <div className={cn("relative overflow-hidden bg-base-2", i === 0 ? "aspect-[16/7] max-[520px]:aspect-[16/9]" : "aspect-[4/3]")}>
              {g.fit === "cover" ? (
                <img
                  src={g.img}
                  alt={t(`${gameKeys[i]}.n`)}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/game:scale-[1.06]"
                />
              ) : (
                // Logo art (transparent PNG): staged on a zone-lit backdrop so it
                // reads as a cover, not a sticker on a flat panel.
                <div className="absolute inset-0 [background:radial-gradient(70%_75%_at_50%_32%,rgba(var(--zr),var(--zg),var(--zb),0.24),transparent_72%),repeating-linear-gradient(-45deg,var(--stripe)_0_10px,transparent_10px_20px)]">
                  <img
                    src={g.img}
                    alt={t(`${gameKeys[i]}.n`)}
                    loading="lazy"
                    className="absolute left-[8%] top-[5%] h-[64%] w-[84%] object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.6)] transition-transform duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/game:scale-[1.05]"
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
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="absolute bottom-[0.8125rem] left-[0.9375rem] right-[0.9375rem] z-[2]">
                <span className="mb-[0.5625rem] inline-block bg-[rgba(var(--zr),var(--zg),var(--zb),0.92)] px-[0.5625rem] py-[0.3125rem] font-mono text-10 font-semibold uppercase leading-none tracking-caps text-white transition-[background] duration-[260ms] ease-linear">
                  {t(`${gameKeys[i]}.tag`)}
                </span>
                {/* base h4 gives display/uppercase/tracking; 800 italic is this card's own */}
                <h4 className="font-extrabold italic leading-[0.94] text-white [font-size:clamp(20px,2.3vw,30px)] [text-shadow:0_2px_22px_rgba(0,0,0,0.6)]">
                  {t(`${gameKeys[i]}.n`)}
                </h4>
              </div>
            </div>
            <div className="flex flex-1 flex-col gap-2.5 px-4 pb-4 pt-3.5">
              <p className="font-body text-13 font-normal leading-[1.5] text-txt-muted">{t(`${gameKeys[i]}.d`)}</p>
              <span className="mt-auto inline-flex items-center gap-1.5 font-mono text-11 font-semibold uppercase leading-none tracking-display text-txt-muted transition-[color,gap] duration-[140ms] group-hover/game:gap-2.5 group-hover/game:text-[rgba(var(--zr),var(--zg),var(--zb),1)]">
                {t("enterWorld")} <Icon name="arrow" size={14} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </TvCP>
  )
}
