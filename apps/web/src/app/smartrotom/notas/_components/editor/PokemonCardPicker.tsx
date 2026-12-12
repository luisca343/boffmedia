"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PokemonService } from "@/services/api/smartrotom/pokemonService";
import type { Pokemon } from "@/types/Pokemon";
import {
  DEFAULT_FORM,
  formSlug,
  makePokemonCard,
  type PokemonCard,
} from "../../_utils/cards";
import { Icon, IconButton, MODAL_PANEL, Overlay } from "../ui";

// «/ Pokémon» (RF-70): pick a species, then a form when it has more than one, and hand the card to
// the editor. Species come from the Pokédex search route (`smartrotom/pokemon/search/:name`), the
// same data the Pokédex's own search reads; nothing is stored beyond the card's own attributes.

const SEARCH_DELAY_MS = 220;
const SEARCH_LIMIT = 12;

const formText = (form: string) => form.replace(/[_.-]+/g, " ");

/** Form slugs a species offers: the plain species first, then each named form once. */
export function formsOf(p: Pokemon): string[] {
  const slugs = [DEFAULT_FORM, ...(p.forms ?? []).map((f) => formSlug(f.name))];
  return slugs.filter((f, i) => slugs.indexOf(f) === i);
}

export function PokemonCardPicker({
  onPick,
  onClose,
}: {
  onPick: (card: PokemonCard) => void;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Pokemon[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [species, setSpecies] = useState<Pokemon | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(null);
      setFailed(false);
      return;
    }
    let live = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = (await PokemonService.searchPokemon(
          encodeURIComponent(q),
          SEARCH_LIMIT,
        )) as {
          success?: boolean;
          data?: Array<{ item: Pokemon }>;
        };
        if (!live) return;
        if (!res.success || !Array.isArray(res.data)) throw new Error("search");
        setResults(res.data.map((r) => r.item).filter((p) => p?.dex > 0));
        setFailed(false);
      } catch {
        if (live) setFailed(true);
      }
    }, SEARCH_DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const choose = (p: Pokemon, form: string) => {
    const card = makePokemonCard({ dex: p.dex, form, name: p.name });
    if (card) onPick(card);
  };
  const pickSpecies = (p: Pokemon) =>
    formsOf(p).length > 1 ? setSpecies(p) : choose(p, DEFAULT_FORM);

  const row =
    "flex min-h-[40px] w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-[13.5px] font-[550] text-nt-ink hover:bg-nt-hover-strong";

  return (
    <Overlay onClose={onClose} label={t("cards.pickerTitle")} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[460px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          {species && (
            <IconButton
              onClick={() => setSpecies(null)}
              aria-label={t("cards.back")}
            >
              <Icon name="arrow-left" size={18} />
            </IconButton>
          )}
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {species
              ? t("cards.formsTitle", { name: species.name })
              : t("cards.pickerTitle")}
          </h2>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        {species ? (
          <ul className="nt-scroll m-0 min-h-0 flex-1 list-none overflow-y-auto p-2">
            {formsOf(species).map((form) => (
              <li key={form}>
                <button
                  type="button"
                  className={row}
                  onClick={() => choose(species, form)}
                >
                  <span className="truncate capitalize">
                    {form === DEFAULT_FORM
                      ? t("cards.formBase")
                      : formText(form)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
            <input
              ref={input}
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t("cards.searchLabel")}
              placeholder={t("cards.searchPlaceholder")}
              className="h-9 w-full rounded-lg border border-nt-line2 bg-nt-paper px-3 text-[13.5px] text-nt-ink placeholder:text-nt-ink3"
            />
            <div
              className="nt-scroll min-h-[120px] flex-1 overflow-y-auto"
              aria-live="polite"
            >
              {failed ? (
                <p className="m-0 px-2.5 py-2 text-[13px] text-nt-bad">
                  {t("cards.searchFailed")}
                </p>
              ) : results === null ? null : results.length === 0 ? (
                <p className="m-0 px-2.5 py-2 text-[13px] text-nt-ink3">
                  {t("cards.noResults")}
                </p>
              ) : (
                <ul className="m-0 list-none p-0">
                  {results.map((p) => (
                    <li key={p.dex}>
                      <button
                        type="button"
                        className={row}
                        onClick={() => pickSpecies(p)}
                      >
                        <span className="w-10 flex-none font-nt-mono text-[11.5px] text-nt-ink3">
                          #{String(p.dex).padStart(3, "0")}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </Overlay>
  );
}
