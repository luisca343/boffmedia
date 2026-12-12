import { describe, expect, it } from "vitest";
import { sanitizeRichText } from "@/lib/sanitizeHtml";
import {
  buildCard,
  buildLocationCard,
  buildPokemonCard,
  dimensionLabel,
  formSlug,
  localStamp,
  makeLocationCard,
  makePokemonCard,
  parseCardAttrs,
  parseCards,
  type LocationCard,
  type PokemonCard,
} from "./cards";

const pikachu = makePokemonCard({
  dex: 25,
  form: "base",
  name: "Pikachu",
}) as PokemonCard;
const vulpix = makePokemonCard({
  dex: 37,
  form: "Alolan",
  name: "Vulpix de Alola",
}) as PokemonCard;
const mime = makePokemonCard({
  dex: 122,
  name: "Mr. Mime & <co>",
}) as PokemonCard;
const spot = makeLocationCard({
  x: -412.6,
  y: 71,
  z: 1288,
  dimension: "minecraft:overworld",
  at: "2026-12-12T18:30",
}) as LocationCard;

describe("builders", () => {
  it("builds the Pokémon card with the data in attributes and a Pokédex link", () => {
    expect(buildPokemonCard(pikachu)).toBe(
      '<div class="nt-card nt-card-pokemon" data-nt-card="pokemon" data-nt-dex="25" data-nt-form="base" data-nt-name="Pikachu">' +
        '<span class="nt-card-art">#025</span><span class="nt-card-body">' +
        '<a class="nt-card-link" href="/smartrotom/pokedex/entrada/25/base" target="_blank" rel="noopener noreferrer">Pikachu</a>' +
        "</span></div>",
    );
  });

  it("slugs the form and shows it on the card", () => {
    expect(vulpix.form).toBe("alolan");
    expect(buildPokemonCard(vulpix)).toContain(
      '<span class="nt-card-sub">alolan</span>',
    );
  });

  it("cleans the name instead of storing markup characters", () => {
    expect(mime.name).toBe("Mr. Mime & co");
    expect(makePokemonCard({ dex: 0, name: "x" })).toBeNull();
    expect(makePokemonCard({ dex: 25, name: "  " })).toBeNull();
  });

  it("builds the location stamp with whole-block coordinates", () => {
    expect(spot.x).toBe(-413);
    expect(buildLocationCard(spot)).toBe(
      '<div class="nt-card nt-card-location" data-nt-card="location" data-nt-x="-413" data-nt-y="71" data-nt-z="1288" data-nt-dim="minecraft:overworld" data-nt-at="2026-12-12T18:30">' +
        '<span class="nt-card-body"><span class="nt-card-coords">-413, 71, 1288</span>' +
        '<span class="nt-card-sub">Overworld · 2026-12-12 18:30</span></span></div>',
    );
  });

  it("refuses a stamp with a bad coordinate or dimension", () => {
    expect(
      makeLocationCard({
        x: NaN,
        y: 1,
        z: 1,
        dimension: "minecraft:overworld",
      }),
    ).toBeNull();
    expect(
      makeLocationCard({ x: 1, y: 1, z: 1, dimension: "bad dim" }),
    ).toBeNull();
  });

  it("draws the dimension in the caller's words but keeps the raw id as data", () => {
    const html = buildCard(spot, () => "Mundo");
    expect(html).toContain("Mundo · 2026-12-12 18:30");
    expect(html).toContain('data-nt-dim="minecraft:overworld"');
  });

  it("formats helpers", () => {
    expect(formSlug(null)).toBe("base");
    expect(formSlug("Mega X")).toBe("mega-x");
    expect(dimensionLabel("minecraft:the_nether")).toBe("The nether");
    expect(localStamp(new Date(2026, 0, 5, 9, 7))).toBe("2026-01-05T09:07");
  });
});

describe("parsers", () => {
  it("parses the attributes it built, and nothing it did not", () => {
    expect(
      parseCards(
        buildPokemonCard(vulpix) + "<p>x</p>" + buildLocationCard(spot),
      ),
    ).toEqual([vulpix, spot]);
    expect(
      parseCardAttrs({
        "data-nt-card": "pokemon",
        "data-nt-dex": "x",
        "data-nt-form": "base",
        "data-nt-name": "a",
      }),
    ).toBeNull();
    expect(parseCardAttrs({ "data-nt-card": "team" })).toBeNull();
  });
});

describe("survives the sanitizer (twin of the API spec, same fixtures)", () => {
  for (const card of [pikachu, vulpix, mime, spot]) {
    it(`${card.kind} ${card.kind === "pokemon" ? card.name : "stamp"}: build, sanitize, parse equals the input`, () => {
      const html =
        card.kind === "pokemon"
          ? buildPokemonCard(card)
          : buildLocationCard(card);
      const clean = sanitizeRichText(`<p>antes</p>${html}<p>despues</p>`);
      expect(clean).toBe(`<p>antes</p>${html}<p>despues</p>`);
      expect(parseCards(clean)).toEqual([card]);
    });
  }
});
