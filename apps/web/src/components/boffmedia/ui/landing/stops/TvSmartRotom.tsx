import { ASSET, staticAsset } from '@/lib/assets';
import * as React from "react"
import { useTranslations } from "next-intl"
import { Button } from "@boffmedia/ui"
import { TvCP } from "../TvCP"
import { CTA_ROW, PRI_GLOW } from "../landing-shared"

export function TvSmartRotom() {
  const t = useTranslations("boffmedia.landing.smartrotom")
  const featKeys = ["featMultiplatform", "featPokedex", "featEconomy", "featMessaging"] as const
  return (
    <TvCP
      id="tv-cp2"
      n="02"
      side="r"
      title={t.rich("title", { em: (chunks) => <em>{chunks}</em> })}
      lead={t("lead")}
      aside={
        <>
          {/* The features sit with the copy they explain; the demo gets its column to itself. */}
          <ul className="m-0 mt-5 grid max-w-[34rem] list-none grid-cols-2 gap-x-6 gap-y-4 p-0 max-[520px]:grid-cols-1">
            {featKeys.map((fk) => (
              <li key={fk} className="border-l-2 border-solid border-[rgba(var(--zr),var(--zg),var(--zb),0.7)] pl-3 transition-[border-color] duration-[260ms]">
                <b className="block font-display text-15 font-bold uppercase leading-none tracking-text text-txt">{t(fk)}</b>
                <span className="mt-1.5 block font-body text-13 leading-[1.45] text-txt-muted">{t(`${fk}Desc`)}</span>
              </li>
            ))}
          </ul>
          <div className={CTA_ROW}>
            {/* "Ver SmartRotom" goes to SmartRotom. It used to land on /herramientas,
                which is a different product entirely. */}
            <Button variant="pri" iconRight="arrow" href="/smartrotom" className={PRI_GLOW}>
              {t("ctaView")}
            </Button>
            <Button href="/smartrotom/guias" variant="ghost" className="border border-line">
              {t("ctaGuides")}
            </Button>
          </div>
        </>
      }
    >
      <div className="relative grid place-items-center">
        <video
          data-tilt-fx
          autoPlay
          muted
          loop
          playsInline
          poster={staticAsset(ASSET.boffmedia.img, 'smartrotom.png')}
          aria-label={t("demoAriaLabel")}
          className="relative z-[2] aspect-square w-full max-w-[33.75rem] object-cover"
        >
          <source src={staticAsset(ASSET.boffmedia.img, 'rotom_demo3.webm')} type="video/webm" />
        </video>
      </div>
    </TvCP>
  )
}
