"use client";
import { useState, useMemo, Fragment, FC } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { useTranslations } from "next-intl";
import { ChevronRight, MapPin, Search, X } from "@boffmedia/ui";
import { ImageFallback } from "@boffmedia/ui";
import { ArtImage } from "@/components/boffmedia/ui/tools/ArtImage";

import { TypeBadgeSmall, colors as typeColors } from "@/components/shared/pokemon/TypeBadge";
import MoveDataElement from "./MoveData";

import { cn } from "@/lib/utils";
import { getTranslatedMoveName, getTranslatedBiomeName, filterVisibleBiomes } from "@/utils/pokemonTranslations";
import { useSpriteManifestStore } from "@/stores/spriteManifestStore";

import { PokemonStats } from "../types";

/*
 * A Pokédex answer card. The assistant usually sends ONE kind of data per answer (the
 * moves, or the habitat, or the stats), so the card shows only the sections it has:
 * one section renders bare, several get tabs. Data is laid out as data — tables and
 * lists with aligned columns — not as clouds of chips.
 */

export interface PokemonData {
  id: number;
  form?: string;
  pokemonName: string;
  types?: string[];
  stats?: PokemonStats;
  moves?: Record<string, any>;
  habitat?: string[];
}

// Loosely typed on purpose: the pokedex catalog is lazy-loaded and keys are dynamic.
type Translate = ((key: string, values?: Record<string, any>) => string) & { has?: (key: string) => boolean };

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sr-accent";

const sumStats = (s: PokemonStats) => s.hp + s.attack + s.defense + s.specialAttack + s.specialDefense + s.speed;

/* ---------- Header ---------- */
const PokemonHeader: FC<{ sprite?: string; name: string; types?: string[]; dex?: number; total?: number; tc: Translate }> = ({
  sprite,
  name,
  types,
  dex,
  total,
  tc,
}) => {
  const tint = typeColors[(types?.[0] ?? "").toLowerCase() as keyof typeof typeColors]?.backgroundColor;
  return (
    <div className="flex items-center gap-4 p-4">
      <div
        className="grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center border border-sr-line"
        style={{ background: tint ? `color-mix(in srgb, ${tint} 24%, var(--sr-panel))` : "var(--sr-panel)" }}
      >
        <ArtImage
          src={sprite}
          alt=""
          width={64}
          height={64}
          fit="contain"
          className="h-16 w-16 drop-shadow-[0_2px_0_rgba(0,0,0,0.35)]"
          style={{ imageRendering: "pixelated" }}
          fallback={<ImageFallback kind="pokemon" alt="" style={{ width: 40, height: 40 }} className="border-0 bg-transparent text-sr-txt-dim" />}
        />
      </div>
      <div className="min-w-0 flex-1">
        {dex ? <p className="font-display text-xs font-bold tabular-nums leading-none text-sr-txt-dim">Nº {String(dex).padStart(4, "0")}</p> : null}
        <h2 className="mt-1 truncate font-display text-[1.75rem] font-bold leading-none text-sr-txt">{name}</h2>
        {types && types.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {types.map((type) => (
              <TypeBadgeSmall key={type} type={type} className="!m-0 !rounded-none" />
            ))}
          </div>
        )}
      </div>
      {total !== undefined && (
        <div className="shrink-0 border-l border-sr-line pl-4 text-right">
          <p className="font-display text-[1.75rem] font-bold tabular-nums leading-none text-sr-txt">{total}</p>
          <p className="mt-1 text-xs text-sr-txt-muted">{tc("overview.totalBaseStats")}</p>
        </div>
      )}
    </div>
  );
};

/* ---------- Stats ---------- */
// sr-bad -> sr-warn -> sr-ok ramp; the bar is scaled to 200 so differences stay visible.
const statColor = (v: number) => (v < 60 ? "var(--sr-bad)" : v < 100 ? "var(--sr-warn)" : "var(--sr-ok)");

const StatsSection: FC<{ stats: PokemonStats; tc: Translate }> = ({ stats, tc }) => {
  const rows = [
    [tc("stats.hp"), stats.hp],
    [tc("stats.attack"), stats.attack],
    [tc("stats.defense"), stats.defense],
    [tc("stats.specialAttack"), stats.specialAttack],
    [tc("stats.specialDefense"), stats.specialDefense],
    [tc("stats.speed"), stats.speed],
  ] as const;
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="border-b border-sr-line last:border-0">
            <th scope="row" className="w-32 py-2 pr-3 text-left font-normal text-sr-txt-muted">{label}</th>
            <td className="w-12 py-2 pr-4 text-right font-display text-base font-bold tabular-nums text-sr-txt">{value}</td>
            <td className="py-2">
              <div className="h-1.5 w-full bg-sr-panel-2" aria-hidden>
                <div className="h-full" style={{ width: `${Math.min(100, (value / 200) * 100)}%`, backgroundColor: statColor(value) }} />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/* ---------- Moves ---------- */
type MoveRow = { key: string; move: string; level?: number };

function rowsFor(type: string, list: any): MoveRow[] {
  if (!Array.isArray(list)) return [];
  if (type === "levelUpMoves") {
    return list.flatMap((lvl: any) =>
      (lvl.attacks ?? []).map((move: string, i: number) => ({ key: `${lvl.level}-${move}-${i}`, move, level: lvl.level })),
    );
  }
  return list.map((move: string, i: number) => ({ key: `${move}-${i}`, move }));
}

const MovesSection: FC<{ moves: Record<string, any>; t: Translate; tc: Translate }> = ({ moves, t, tc }) => {
  const categories = useMemo(
    () => Object.entries(moves).map(([type, list]) => ({ type, rows: rowsFor(type, list) })).filter((c) => c.rows.length),
    [moves],
  );
  const [category, setCategory] = useState(categories[0]?.type);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const label = (type: string) => {
    const key = `moves.categories.${type}`;
    return tc.has?.(key) === false ? type : tc(key);
  };

  const current = categories.find((c) => c.type === category) ?? categories[0];
  const q = query.trim().toLowerCase();
  const rows = (current?.rows ?? []).filter(
    (r) => !q || r.move.toLowerCase().includes(q) || getTranslatedMoveName(r.move, t).toLowerCase().includes(q),
  );
  const showLevel = current?.type === "levelUpMoves";

  if (!current) return null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
        {categories.length > 1 && (
          <div role="group" aria-label={tc("tabs.moves")} className="flex flex-wrap gap-1">
            {categories.map((c) => {
              const active = c.type === current.type;
              return (
                <button
                  key={c.type}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setCategory(c.type);
                    setOpen(null);
                  }}
                  className={cn(
                    "h-8 border px-2.5 text-xs transition-colors",
                    FOCUS_RING,
                    active
                      ? "border-sr-line-2 bg-sr-panel-2 font-semibold text-sr-txt"
                      : "border-transparent text-sr-txt-muted hover:text-sr-txt",
                  )}
                >
                  {label(c.type)} <span className="tabular-nums text-sr-txt-dim">{c.rows.length}</span>
                </button>
              );
            })}
          </div>
        )}
        <div className="relative ml-auto w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sr-txt-dim" aria-hidden />
          <input
            type="search"
            aria-label={tc("moves.searchLabel")}
            placeholder={tc("moves.searchPlaceholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 w-full border border-sr-line bg-sr-panel pl-8 pr-8 text-sm text-sr-txt placeholder:text-sr-txt-dim outline-none transition-colors focus:border-sr-accent [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={tc("moves.clearSearch")}
              className={cn("absolute right-0.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center text-sr-txt-muted hover:text-sr-txt", FOCUS_RING)}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="max-h-[20rem] overflow-y-auto border-t border-sr-line">
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-sr-txt-muted">{tc("moves.noResults", { term: query })}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-sr-bg">
              <tr className="border-b border-sr-line text-left text-xs text-sr-txt-dim">
                {showLevel && <th scope="col" className="w-16 py-2 pl-4 font-medium">{tc("moves.levelShort")}</th>}
                <th scope="col" className={cn("py-2 font-medium", !showLevel && "pl-4")}>{tc("moves.move")}</th>
                <th scope="col" className="w-10"><span className="sr-only">{tc("moves.details")}</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const expanded = open === r.key;
                const newLevel = showLevel && (i === 0 || rows[i - 1].level !== r.level);
                return (
                  <Fragment key={r.key}>
                    <tr
                      className={cn(
                        "group border-b border-sr-line last:border-0",
                        expanded ? "bg-sr-panel-2" : "hover:bg-sr-panel",
                      )}
                    >
                      {showLevel && (
                        <td className="py-0 pl-4 font-display text-sm font-bold tabular-nums text-sr-txt-muted">
                          {newLevel ? r.level : ""}
                        </td>
                      )}
                      <td colSpan={2} className="p-0">
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => setOpen(expanded ? null : r.key)}
                          className={cn("flex h-9 w-full items-center justify-between gap-3 pr-3 text-left", !showLevel && "pl-4", FOCUS_RING)}
                        >
                          <span className={cn("truncate text-sr-txt", expanded && "font-semibold")}>{getTranslatedMoveName(r.move, t)}</span>
                          <ChevronRight
                            className={cn(
                              "h-4 w-4 shrink-0 text-sr-txt-dim transition-transform group-hover:text-sr-txt-muted",
                              expanded && "rotate-90 text-sr-accent",
                            )}
                            aria-hidden
                          />
                        </button>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="border-b border-sr-line bg-sr-panel-2">
                        <td colSpan={3} className="border-l-2 border-l-sr-accent px-4 pb-4 pt-1">
                          <MoveDataElement id={r.move} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

/* ---------- Habitat ---------- */
export const BiomeList: FC<{ biomes: string[]; t: Translate; tc: Translate }> = ({ biomes, t, tc }) =>
  biomes.length > 0 ? (
    <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
      {biomes.map((biome) => (
        <li key={biome} className="flex h-9 items-center gap-2.5 border-b border-sr-line text-sm text-sr-txt">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-sr-txt-dim" aria-hidden />
          <span className="truncate">{getTranslatedBiomeName(biome, t)}</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-sr-txt-muted">{tc("habitat.empty")}</p>
  );

/* ---------- Main Card ---------- */
export const CARD_FRAME = "w-full border border-sr-line bg-sr-bg cut-corner cut-corner-edge [--cut-lg:14px] [--cut-line:var(--sr-line)]";

export default function PokemonDataCard({ data }: { data: PokemonData }) {
  const t = useTranslations("pokedex") as unknown as Translate;
  const tc = useTranslations("smartrotom.ficus.card") as unknown as Translate;

  const { id, form = "base", pokemonName, types, stats, moves, habitat } = data;
  const { getSprite } = useSpriteManifestStore();
  const spriteInfo = getSprite({ id, form });
  const biomes = useMemo(() => filterVisibleBiomes(habitat || []), [habitat]);

  const moveCount = useMemo(
    () => (moves ? Object.entries(moves).reduce((n, [type, list]) => n + rowsFor(type, list).length, 0) : 0),
    [moves],
  );

  const sections = useMemo(() => {
    const s: { id: string; label: string; count?: number; node: React.ReactNode; pad: boolean }[] = [];
    if (moves && moveCount) s.push({ id: "moves", label: tc("tabs.moves"), count: moveCount, node: <MovesSection moves={moves} t={t} tc={tc} />, pad: false });
    if (habitat) s.push({ id: "habitat", label: tc("tabs.habitat"), count: biomes.length, node: <BiomeList biomes={biomes} t={t} tc={tc} />, pad: true });
    if (stats) s.push({ id: "stats", label: tc("tabs.stats"), node: <StatsSection stats={stats} tc={tc} />, pad: true });
    return s;
  }, [moves, moveCount, habitat, biomes, stats, t, tc]);

  const [active, setActive] = useState(sections[0]?.id);

  return (
    <article className={CARD_FRAME} aria-label={pokemonName}>
      <PokemonHeader sprite={spriteInfo?.path} name={pokemonName} types={types} dex={id} total={stats ? sumStats(stats) : undefined} tc={tc} />

      {sections.length === 0 ? (
        <p className="border-t border-sr-line px-4 py-5 text-sm text-sr-txt-muted">{tc("empty.noData")}</p>
      ) : sections.length === 1 ? (
        <section aria-label={sections[0].label} className="border-t border-sr-line">
          <h3 className="px-4 pb-2 pt-3 font-display text-base font-bold text-sr-txt">
            {sections[0].label}
            {sections[0].count !== undefined && <span className="ml-1.5 font-normal tabular-nums text-sr-txt-dim">{sections[0].count}</span>}
          </h3>
          <div className={sections[0].pad ? "px-4 pb-4" : ""}>{sections[0].node}</div>
        </section>
      ) : (
        <Tabs.Root value={active} onValueChange={setActive}>
          <Tabs.List aria-label={pokemonName} className="flex gap-5 border-y border-sr-line px-4">
            {sections.map((s) => (
              <Tabs.Trigger
                key={s.id}
                value={s.id}
                className={cn(
                  "relative -mb-px flex h-10 items-center gap-1.5 border-b-2 border-transparent font-display text-sm font-bold text-sr-txt-muted transition-colors hover:text-sr-txt",
                  "data-[state=active]:border-sr-accent data-[state=active]:text-sr-txt",
                  FOCUS_RING,
                )}
              >
                {s.label}
                {s.count !== undefined && <span className="font-normal tabular-nums text-sr-txt-dim">{s.count}</span>}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {sections.map((s) => (
            <Tabs.Content key={s.id} value={s.id} className={cn(FOCUS_RING, s.pad ? "p-4" : "pt-3")}>
              {s.node}
            </Tabs.Content>
          ))}
        </Tabs.Root>
      )}
    </article>
  );
}
