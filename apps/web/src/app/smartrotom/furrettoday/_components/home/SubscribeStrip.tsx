"use client";

import { useTranslations } from "next-intl";

import { Button, ComicBurst } from "../ui";
import { FT_INK } from "../../_utils/accents";

/** The cut-out subscription coupon at the foot of Portada (`#suscripcion`). */
export function SubscribeStrip({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("furrettoday.subscribeStrip");
  return (
    <section id="suscripcion" aria-labelledby="ft-coupon" className="ft-wrap py-8">
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-ft-lg border-[3px] border-dashed border-ft-ink bg-ft-yellow-soft px-8 py-6 ftc-600:px-5">
        <div className="flex items-center gap-[1.125rem]">
          <ComicBurst size={86} color="rgb(var(--ft-pink))" textColor={FT_INK} text={t("burst")} />
          <div>
            <p className="mi text-ft-pink-ink">{t("eyebrow")}</p>
            <h2 id="ft-coupon" className="font-ft-display mb-1.5 mt-0.5 text-4xl leading-none">
              {t("title")}
            </h2>
            <p className="max-w-xl text-base text-ft-body">{t("description")}</p>
          </div>
        </div>
        <Button variant="accent" size="lg" onClick={onOpen}>
          {t("cta")}
        </Button>
      </div>
    </section>
  );
}
