"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { FurretMascot } from "./ui";

const BASE = "/smartrotom/furrettoday";

/**
 * Nothing at this address: a removed or never-existing article, or an issue with
 * no published article. Furret says so and offers the two ways back. One panel
 * for Artículo, Quiosco and Redacción, so the copy never drifts.
 */
export function NotFoundPanel({ variant }: { variant: "article" | "issue" }) {
  const t = useTranslations("furrettoday.states");

  const linkClass =
    "font-ft-ui border-ft inline-flex min-h-11 items-center justify-center rounded-ft-pill border-ft-ink px-5 text-sm font-extrabold uppercase tracking-[0.06em] shadow-ft-pop-sm text-ft-ink";

  return (
    <div className="ft-wrap py-16">
      <div className="border-ft rounded-ft-lg border-ft-ink bg-ft-yellow p-6 text-center shadow-ft-pop sm:p-10">
        <FurretMascot role="empty" size={140} className="mx-auto" />
        <h1 className="font-ft-display mt-2 text-[2.5rem] leading-none">
          {t(variant === "article" ? "articleNotFoundTitle" : "issueNotFoundTitle")}
        </h1>
        <p className="font-ft-deck mx-auto mt-2 max-w-[30rem] text-xl italic text-ft-ink/85">
          {t(variant === "article" ? "articleNotFoundBody" : "issueNotFoundBody")}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link href={BASE} className={`${linkClass} bg-ft-pink`}>
            {t("toCover")}
          </Link>
          <Link href={`${BASE}/secciones`} className={`${linkClass} bg-white`}>
            {t("toSections")}
          </Link>
        </div>
      </div>
    </div>
  );
}
