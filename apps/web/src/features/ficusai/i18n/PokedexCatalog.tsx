"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useLocale, useTranslations, type AbstractIntlMessages } from "next-intl";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { mergeMessages } from "@/i18n/merge-messages";
import { Loading } from "@/components/smartrotom/Loading";

/**
 * The assistant mounts on every SmartRotom route, but the `pokedex` catalog
 * (moves, spawns, forms, abilities, ~425 KB) is only server-loaded under
 * /smartrotom/pokedex. The cards the assistant renders need it everywhere, so
 * it is pulled client-side on demand. Literal import() calls (not a template)
 * so each file is its own code-split chunk, never part of the core bundle.
 */
type Loader = () => Promise<{ default: AbstractIntlMessages }>;
const FILES: Record<"es" | "en", Loader[]> = {
  es: [
    () => import("../../../../locales/es/smartrotom/pokedex/abilities.json"),
    () => import("../../../../locales/es/smartrotom/pokedex/forms.json"),
    () => import("../../../../locales/es/smartrotom/pokedex/moves.json"),
    () => import("../../../../locales/es/smartrotom/pokedex/spawns.json"),
  ],
  en: [
    () => import("../../../../locales/en/smartrotom/pokedex/abilities.json"),
    () => import("../../../../locales/en/smartrotom/pokedex/forms.json"),
    () => import("../../../../locales/en/smartrotom/pokedex/moves.json"),
    () => import("../../../../locales/en/smartrotom/pokedex/spawns.json"),
  ],
};

async function loadLocale(locale: "es" | "en"): Promise<AbstractIntlMessages> {
  const modules = await Promise.all(FILES[locale].map((load) => load()));
  return modules.map((m) => m.default).reduce(mergeMessages, {});
}

const cache = new Map<string, Promise<AbstractIntlMessages>>();

function loadCatalog(locale: string): Promise<AbstractIntlMessages> {
  const key = locale === "en" ? "en" : "es";
  let hit = cache.get(key);
  if (!hit) {
    // Same fallback as the server catalog: Spanish underneath, English on top.
    hit =
      key === "en"
        ? Promise.all([loadLocale("es"), loadLocale("en")]).then(([es, en]) => mergeMessages(es, en))
        : loadLocale("es");
    hit.catch(() => cache.delete(key)); // let a later mount retry
    cache.set(key, hit);
  }
  return hit;
}

export default function PokedexCatalog({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const t = useTranslations("smartrotom.ficus");
  const [state, setState] = useState<{ locale: string; additions: AbstractIntlMessages } | null>(null);

  useEffect(() => {
    let live = true;
    loadCatalog(locale)
      .then((additions) => live && setState({ locale, additions }))
      // Never block the chat: the cards fall back to their raw keys.
      .catch(() => live && setState({ locale, additions: {} }));
    return () => {
      live = false;
    };
  }, [locale]);

  if (!state || state.locale !== locale) {
    return (
      <div className="flex flex-1 items-center justify-center" role="status" aria-label={t("loading")}>
        <Loading width={32} height={32} />
      </div>
    );
  }
  return <ScopedIntlProvider additions={state.additions}>{children}</ScopedIntlProvider>;
}
