"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { useBuzonPending } from "../../_hooks/queries";

type Zone = "articles" | "issue" | "buzon";

/**
 * The Redacción title strip. Deliberately slim and NOT sticky: the editor needs
 * the height, and at 854x432 every pixel above it is one less line of the body.
 * The tab strip names the zone: Artículos | Este número | Buzón (with the
 * count of pending photos and letters, shared with the Buzón page's cache).
 * `trailing` is the zone's own real figure (counts, or the issue number).
 */
export function NewsroomHeader({
  zone,
  trailing,
}: {
  zone: Zone;
  trailing: string;
}) {
  const t = useTranslations("furrettoday.newsroomHeader");
  const pending = useBuzonPending();
  const pendingTotal = pending.fotos + pending.cartas;
  const tabs: { id: Zone; href: string; label: string }[] = [
    { id: "articles", href: "/smartrotom/furrettoday/editar", label: t("tabArticles") },
    { id: "issue", href: "/smartrotom/furrettoday/editar/numero", label: t("tabIssue") },
    {
      id: "buzon",
      href: "/smartrotom/furrettoday/editar/buzon",
      label: pendingTotal > 0 ? t("tabBuzonCount", { count: pendingTotal }) : t("tabBuzon"),
    },
  ];

  return (
    <section className="border-ft border-x-0 border-t-0 border-b-ft-ink bg-ft-paper-dark text-white">
      <div className="ft-wrap flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
        <h1
          className="font-ft-display text-[2rem] leading-none text-ft-yellow"
          style={{ textShadow: "3px 3px 0 #ff2d87" }}
        >
          {t("title")}
        </h1>
        <nav aria-label={t("tabsLabel")} className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <Link
              key={tab.id}
              href={tab.href}
              aria-current={tab.id === zone ? "page" : undefined}
              className={[
                "font-ft-ui border-ft inline-flex min-h-11 items-center rounded-ft-pill border-ft-ink px-4 text-sm font-extrabold uppercase tracking-[0.06em]",
                tab.id === zone ? "bg-ft-yellow text-ft-ink" : "bg-white text-ft-ink",
              ].join(" ")}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <p className="mi ml-auto text-white/85">{trailing}</p>
      </div>
    </section>
  );
}
