"use client";

import { useTranslations } from "next-intl";
import type { FurretPoster } from "@boffmedia/shared";

import { Sticker } from "../ui";

/**
 * «Póster central»: the issue's pull-out poster, a framed picture with an
 * optional caption and the ¡PÓSTER! sticker. Renders nothing without a poster,
 * so a number that has none simply has no block.
 */
export function Poster({ poster }: { poster: FurretPoster | null | undefined }) {
  const t = useTranslations("furrettoday.poster");
  if (!poster) return null;

  return (
    <section
      id="poster"
      aria-labelledby="ft-poster"
      className="border-x-0 border-t-0 border-b-[6px] border-ft-ink bg-ft-yellow"
    >
      <div className="ft-wrap flex flex-col items-center gap-4 py-8 ftw-2300:gap-6 ftw-2300:py-12">
        <h2 id="ft-poster" className="sr-only">
          {t("title")}
        </h2>
        <figure className="relative m-0 flex max-w-full flex-col items-center gap-3">
          <div className="relative -rotate-1 border-[5px] border-ft-ink bg-white p-2 shadow-ft-pop-lg ftc-600:rotate-0">
            <img
              src={poster.imageUrl}
              alt={poster.caption ?? t("alt")}
              className="block max-h-[min(26rem,70vh)] max-w-full object-contain ftw-1700:max-h-[34rem] ftw-2300:max-h-[46rem] ftw-3200:max-h-[62rem]"
            />
            <Sticker bob className="absolute -right-4 -top-5 text-2xl ftc-600:-right-2 ftw-2300:text-4xl">
              {t("sticker")}
            </Sticker>
          </div>
          {poster.caption ? (
            <figcaption className="font-ft-display max-w-[40rem] text-center text-3xl leading-tight text-ft-ink ftw-2300:max-w-[60rem] ftw-2300:text-5xl">
              {poster.caption}
            </figcaption>
          ) : null}
        </figure>
      </div>
    </section>
  );
}
