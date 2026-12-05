import { describe, expect, it } from "vitest";
import { buildSearchText, filterTools, matchTool, normalizeSearch } from "../search";
import { isToolListedTo, isToolVisibleTo, type ToolManifest } from "../registry";

// Fixtures shaped like the real catalogue (es titles, route words, keywords),
// so the matcher is exercised on the same kind of haystack the hosts build.
// The real-catalogue assertions live in apps/web/src/data/games/__tests__.
const card = (p: {
  id: string;
  title: string;
  desc: string;
  game: string;
  short: string;
  slug: string;
  href: string;
  keywords?: string[];
}) => ({
  id: p.id,
  search: buildSearchText({
    title: p.title,
    desc: p.desc,
    gameName: p.game,
    gameShort: p.short,
    gameSlug: p.slug,
    href: p.href,
    keywords: p.keywords,
  }),
});

const cards = [
  card({ id: "mc.schematic-compat", title: "Compatibilidad de esquemas", desc: "Convierte esquemas", game: "Minecraft", short: "M", slug: "minecraft", href: "/minecraft/schematic-compat", keywords: ["schematic"] }),
  card({ id: "mc.schematic-viewer", title: "Visor de esquemas", desc: "Ver esquemas", game: "Minecraft", short: "M", slug: "minecraft", href: "/minecraft/schematic-viewer", keywords: ["schematic", "esquema"] }),
  card({ id: "mc.seeds", title: "Buscador de semillas", desc: "Busca semillas", game: "Minecraft", short: "M", slug: "minecraft", href: "/minecraft/seeds", keywords: ["seeds", "semillas"] }),
  card({ id: "hy.seeds", title: "Visor de semillas", desc: "Semillas de Hytale", game: "Hytale", short: "H", slug: "hytale", href: "/hytale/seeds", keywords: ["seeds", "semillas"] }),
  card({ id: "pk.calc", title: "Calculadora de daño", desc: "Calcula el daño", game: "Pokémon", short: "P", slug: "pokemon", href: "/pokemon/vgc/damage-calculator", keywords: ["damage calc", "dano", "damage"] }),
];

const ids = (query: string) => filterTools(cards, query).map((c) => c.id).sort();

describe("normalizeSearch", () => {
  it("normalises accents and case", () => {
    expect(normalizeSearch("  Daño Pokémon ")).toBe("dano pokemon");
  });
});

describe("catalogue matcher", () => {
  it('"minecraft" returns the three Minecraft tools', () => {
    expect(ids("minecraft")).toEqual(["mc.schematic-compat", "mc.schematic-viewer", "mc.seeds"]);
  });

  it('"seeds" returns both seed tools', () => {
    expect(ids("seeds")).toEqual(["hy.seeds", "mc.seeds"]);
  });

  it.each(["daño", "dano", "damage", "DAÑO"])('"%s" returns the damage calculator', (q) => {
    expect(ids(q)).toContain("pk.calc");
  });

  it("requires every word to match", () => {
    expect(ids("minecraft semillas")).toEqual(["mc.seeds"]);
    expect(ids("hytale minecraft")).toEqual([]);
  });

  it("empty queries match nothing", () => {
    expect(matchTool({ search: "x" }, "  ")).toBe(false);
    expect(ids("   ")).toEqual([]);
  });
});

describe("listing visibility", () => {
  const base: ToolManifest = {
    id: "misc.biblioteca",
    domain: "misc",
    titleKey: "t",
    descriptionKey: "d",
    icon: "book",
    component: null as never,
  };
  const restricted: ToolManifest = { ...base, listRoles: ["BOFF_ADMIN"] };

  it("lists an unrestricted tool to everyone, including with no roles", () => {
    expect(isToolListedTo(base, undefined)).toBe(true);
    expect(isToolVisibleTo(base, [])).toBe(true);
  });

  it("lists a listRoles tool only to a holder of one of its roles", () => {
    expect(isToolListedTo(restricted, ["BOFF_ADMIN"])).toBe(true);
    expect(isToolListedTo(restricted, ["PLAYER"])).toBe(false);
    expect(isToolVisibleTo(restricted, ["BOFF_ADMIN"])).toBe(true);
    expect(isToolVisibleTo(restricted, ["PLAYER"])).toBe(false);
  });

  it("fails closed for listing when the roles are unknown", () => {
    expect(isToolListedTo(restricted, undefined)).toBe(false);
    expect(isToolListedTo(restricted, [])).toBe(false);
    expect(isToolVisibleTo(restricted, undefined)).toBe(false);
  });
});
