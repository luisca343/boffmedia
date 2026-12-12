// Cards that live inside a note (RF-70, RF-71): the Pokémon card and the location stamp.
//
// A card is `div.nt-card` whose `data-nt-*` attributes ARE the data; the inner markup only
// draws it for readers that run no editor (public page, version preview, print). One tree
// description (`cardTree`) feeds both the HTML builders below and the CKEditor downcast in
// NotesEditor, so the saved markup and what the editor writes can never drift apart.
//
// The value rules here mirror the allowlist in both sanitizer twins
// (`apps/web/src/lib/sanitizeHtml.ts`, `apps/api/src/common/html/sanitize-rich-text.ts`): a
// value the sanitizer would drop is never built, and cards.test.ts proves the round trip.
//
// No sprite URL is stored: a stored URL would rot with the sprite manifest and the sanitizer
// admits no arbitrary URLs. The art tile draws the Pokédex number, as in the design.

export interface PokemonCard {
  kind: "pokemon";
  dex: number;
  /** Lower-case form slug as the Pokédex route takes it; `base` is the plain species. */
  form: string;
  name: string;
}

export interface LocationCard {
  kind: "location";
  x: number;
  y: number;
  z: number;
  /** Dimension id, e.g. `minecraft:overworld`. */
  dimension: string;
  /** Local wall-clock time of the stamp, `YYYY-MM-DDTHH:mm`. */
  at: string;
}

export type NoteCard = PokemonCard | LocationCard;

export const DEFAULT_FORM = "base";

const RE_DEX = /^\d{1,5}$/;
const RE_FORM = /^[a-z0-9][a-z0-9_.-]{0,39}$/;
const RE_NAME = /^[^<>"\r\n\t]{1,60}$/;
const RE_COORD = /^-?\d{1,9}$/;
const RE_DIM = /^[a-z0-9_.:/-]{1,64}$/;
const RE_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** Route of the Pokédex entry a Pokémon card links to (the sanitizer admits exactly this shape). */
export function pokedexHref(dex: number, form: string): string {
  return `/smartrotom/pokedex/entrada/${dex}/${form}`;
}

/** A form name from the API as the slug the route and the card carry. */
export function formSlug(form: string | null | undefined): string {
  const slug = (form ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, "-")
    .replace(/^[^a-z0-9]+/, "")
    .slice(0, 40);
  return slug || DEFAULT_FORM;
}

function cleanName(name: string): string {
  return name
    .replace(/[<>"\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/** `minecraft:the_nether` → `The nether`: the language-free fallback; callers with a locale pass their own namer. */
export function dimensionLabel(dimension: string): string {
  const raw = dimension.includes(":")
    ? dimension.slice(dimension.indexOf(":") + 1)
    : dimension;
  const words = raw.replace(/[_./-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : dimension;
}

/** `2026-12-12T18:30` → `2026-12-12 18:30`. */
export function stampLabel(at: string): string {
  return at.replace("T", " ");
}

/** The local wall-clock `YYYY-MM-DDTHH:mm` of a date, the stamp's `at`. */
export function localStamp(date: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
}

/** Builds a valid Pokémon card, or null when the species has no usable id or name. */
export function makePokemonCard(input: {
  dex: number;
  form?: string | null;
  name: string;
}): PokemonCard | null {
  const dex = Math.trunc(input.dex);
  const name = cleanName(input.name);
  if (!Number.isFinite(dex) || dex < 1 || dex > 99999 || !name) return null;
  return { kind: "pokemon", dex, form: formSlug(input.form), name };
}

/** Builds a valid location stamp, or null when a coordinate is not a finite number. */
export function makeLocationCard(input: {
  x: number;
  y: number;
  z: number;
  dimension: string;
  at?: string;
}): LocationCard | null {
  const [x, y, z] = [input.x, input.y, input.z].map((n) => Math.floor(n));
  if (![x, y, z].every((n) => Number.isFinite(n) && Math.abs(n) < 1e9))
    return null;
  const dimension = (input.dimension ?? "").trim().toLowerCase();
  const at = input.at ?? localStamp();
  if (!RE_DIM.test(dimension) || !RE_AT.test(at)) return null;
  return { kind: "location", x, y, z, dimension, at };
}

// ---- one description, two serialisers (HTML here, view elements in NotesEditor) ----

export interface CardNode {
  tag: "div" | "span" | "a";
  attrs: Record<string, string>;
  children: Array<CardNode | string>;
}

const node = (
  tag: CardNode["tag"],
  attrs: Record<string, string>,
  ...children: Array<CardNode | string>
): CardNode => ({
  tag,
  attrs,
  children,
});

/** The attributes of the card element: classes first, then the kind, then its data. */
export function cardAttrs(card: NoteCard): Record<string, string> {
  if (card.kind === "pokemon") {
    return {
      class: "nt-card nt-card-pokemon",
      "data-nt-card": "pokemon",
      "data-nt-dex": String(card.dex),
      "data-nt-form": card.form,
      "data-nt-name": card.name,
    };
  }
  return {
    class: "nt-card nt-card-location",
    "data-nt-card": "location",
    "data-nt-x": String(card.x),
    "data-nt-y": String(card.y),
    "data-nt-z": String(card.z),
    "data-nt-dim": card.dimension,
    "data-nt-at": card.at,
  };
}

/** Maps a dimension id to the words the reader sees; the caller owns the language. */
export type DimensionNamer = (dimension: string) => string;

export function cardTree(card: NoteCard, nameDimension: DimensionNamer = dimensionLabel): CardNode {
  if (card.kind === "pokemon") {
    const form =
      card.form === DEFAULT_FORM
        ? []
        : [
            node(
              "span",
              { class: "nt-card-sub" },
              card.form.replace(/[_.-]+/g, " "),
            ),
          ];
    return node(
      "div",
      cardAttrs(card),
      node(
        "span",
        { class: "nt-card-art" },
        `#${String(card.dex).padStart(3, "0")}`,
      ),
      node(
        "span",
        { class: "nt-card-body" },
        node(
          "a",
          {
            class: "nt-card-link",
            href: pokedexHref(card.dex, card.form),
            target: "_blank",
            rel: "noopener noreferrer",
          },
          card.name,
        ),
        ...form,
      ),
    );
  }
  return node(
    "div",
    cardAttrs(card),
    node(
      "span",
      { class: "nt-card-body" },
      node(
        "span",
        { class: "nt-card-coords" },
        `${card.x}, ${card.y}, ${card.z}`,
      ),
      node(
        "span",
        { class: "nt-card-sub" },
        `${nameDimension(card.dimension)} · ${stampLabel(card.at)}`,
      ),
    ),
  );
}

const ESC: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ESC[c]);

function toHtml(n: CardNode | string): string {
  if (typeof n === "string") return esc(n);
  const attrs = Object.entries(n.attrs)
    .map(([k, v]) => ` ${k}="${esc(v)}"`)
    .join("");
  return `<${n.tag}${attrs}>${n.children.map(toHtml).join("")}</${n.tag}>`;
}

export function buildCard(card: NoteCard, nameDimension?: DimensionNamer): string {
  return toHtml(cardTree(card, nameDimension));
}
export const buildPokemonCard = (card: PokemonCard): string => buildCard(card);
export const buildLocationCard = (card: LocationCard): string =>
  buildCard(card);

// ---- parsing ----

function unesc(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** A card from the `data-nt-*` attributes of its element, or null when any value is not valid. */
export function parseCardAttrs(
  attrs: Record<string, string | null | undefined>,
): NoteCard | null {
  const kind = attrs["data-nt-card"];
  if (kind === "pokemon") {
    const dex = attrs["data-nt-dex"] ?? "";
    const form = attrs["data-nt-form"] ?? "";
    const name = attrs["data-nt-name"] ?? "";
    if (!RE_DEX.test(dex) || !RE_FORM.test(form) || !RE_NAME.test(name))
      return null;
    return { kind, dex: Number(dex), form, name };
  }
  if (kind === "location") {
    const [x, y, z] = ["x", "y", "z"].map((k) => attrs[`data-nt-${k}`] ?? "");
    const dimension = attrs["data-nt-dim"] ?? "";
    const at = attrs["data-nt-at"] ?? "";
    if (
      ![x, y, z].every((c) => RE_COORD.test(c)) ||
      !RE_DIM.test(dimension) ||
      !RE_AT.test(at)
    )
      return null;
    return { kind, x: Number(x), y: Number(y), z: Number(z), dimension, at };
  }
  return null;
}

/** Every card in a note's HTML, in order. Reads the opening tags only; the inner markup is decoration. */
export function parseCards(html: string): NoteCard[] {
  const cards: NoteCard[] = [];
  for (const open of html.matchAll(
    /<div\b[^>]*\bdata-nt-card="[^"]*"[^>]*>/g,
  )) {
    const attrs: Record<string, string> = {};
    for (const a of open[0].matchAll(/\s([a-z][a-z0-9-]*)="([^"]*)"/g))
      attrs[a[1]] = unesc(a[2]);
    const card = parseCardAttrs(attrs);
    if (card) cards.push(card);
  }
  return cards;
}

/** The namer every reader view builds from its `notas` translator (inbox.dimOverworld / dimNether / dimEnd). */
export function makeDimensionNamer(t: (key: "inbox.dimOverworld" | "inbox.dimNether" | "inbox.dimEnd") => string): DimensionNamer {
  return (dimension) => {
    const id = dimension.startsWith("minecraft:") ? dimension.slice("minecraft:".length) : dimension;
    return id === "overworld"
      ? t("inbox.dimOverworld")
      : id === "the_nether"
        ? t("inbox.dimNether")
        : id === "the_end"
          ? t("inbox.dimEnd")
          : dimensionLabel(dimension);
  };
}

const RE_LOC_CARD = /(<div\b[^>]*\bnt-card-location\b[^>]*>)([\s\S]*?<span\b[^>]*\bnt-card-sub\b[^>]*>)([^<]*)(<\/span>)/g;

/**
 * Cards saved before captions were localised carry `The nether · 2026-…` as text. Readers that only
 * print stored HTML (public page, version preview) relabel the dimension from `data-nt-dim` at render
 * time, keeping the time part. String-level so it also runs during SSR; stored notes are never rewritten.
 */
export function relabelLocationCaptions(html: string, nameDimension: DimensionNamer): string {
  if (!html.includes("nt-card-location")) return html;
  return html.replace(RE_LOC_CARD, (whole, open: string, mid: string, text: string, close: string) => {
    const dim = /\bdata-nt-dim="([^"]*)"/.exec(open)?.[1];
    if (!dim) return whole;
    const sep = text.indexOf(" · ");
    const time = sep >= 0 ? text.slice(sep) : "";
    return `${open}${mid}${esc(nameDimension(dim))}${time}${close}`;
  });
}
