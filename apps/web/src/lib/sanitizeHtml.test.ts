import { describe, expect, it } from "vitest";
import { sanitizeRichText } from "./sanitizeHtml";

// Twin of apps/api/src/common/html/sanitize-rich-text.spec.ts: the two files hold the SAME
// fixtures and expectations for the Notas cards, so a drift in either allowlist fails here
// or there. Change one, change both.
const POKEMON =
  '<div class="nt-card nt-card-pokemon" data-nt-card="pokemon" data-nt-dex="25" data-nt-form="base" data-nt-name="Pikachu">' +
  '<span class="nt-card-art">#025</span><span class="nt-card-body">' +
  '<a class="nt-card-link" href="/smartrotom/pokedex/entrada/25/base" target="_blank" rel="noopener noreferrer">Pikachu</a>' +
  "</span></div>";
const LOCATION =
  '<div class="nt-card nt-card-location" data-nt-card="location" data-nt-x="-413" data-nt-y="71" data-nt-z="1288" data-nt-dim="minecraft:overworld" data-nt-at="2026-12-12T18:30">' +
  '<span class="nt-card-body"><span class="nt-card-coords">-413, 71, 1288</span>' +
  '<span class="nt-card-sub">Overworld · 2026-12-12 18:30</span></span></div>';

describe("sanitizeRichText: Notas cards", () => {
  it("keeps both cards byte for byte", () => {
    expect(sanitizeRichText(POKEMON)).toBe(POKEMON);
    expect(sanitizeRichText(LOCATION)).toBe(LOCATION);
  });

  it("keeps a callout and the editor's other div untouched", () => {
    const callout = '<div class="callout" data-kind="info"><p>x</p></div>';
    expect(sanitizeRichText(callout)).toBe(callout);
  });

  it("drops a value outside the card grammar and keeps the rest", () => {
    const bad = POKEMON.replace(
      'data-nt-dex="25"',
      'data-nt-dex="25x"',
    ).replace('data-nt-form="base"', 'data-nt-form="Ba se"');
    const out = sanitizeRichText(bad);
    expect(out).not.toContain("data-nt-dex");
    expect(out).not.toContain("data-nt-form");
    expect(out).toContain('data-nt-name="Pikachu"');
  });

  it("drops every card attribute when the kind is not one of the two", () => {
    const out = sanitizeRichText(
      '<div class="nt-card" data-nt-card="team" data-nt-x="1" data-nt-dex="3">t</div>',
    );
    expect(out).toBe('<div class="nt-card">t</div>');
  });

  it("keeps data-nt-* off a plain div and a card's own kind data off the other kind", () => {
    expect(sanitizeRichText('<div class="a" data-nt-x="1">t</div>')).toBe(
      '<div class="a">t</div>',
    );
    const out = sanitizeRichText(
      '<div data-nt-card="location" data-nt-x="1" data-nt-y="2" data-nt-z="3" data-nt-dex="9">t</div>',
    );
    expect(out).not.toContain("data-nt-dex");
  });

  it("strips style, id, handlers and foreign classes from a card", () => {
    const out = sanitizeRichText(
      '<div class="nt-card evil" style="color:red" id="x" onclick="alert(1)" title="t" data-nt-card="location" data-nt-x="1" data-nt-y="2" data-nt-z="3">t</div>',
    );
    expect(out).toBe(
      '<div class="nt-card" data-nt-card="location" data-nt-x="1" data-nt-y="2" data-nt-z="3">t</div>',
    );
  });

  it("holds the card link to the Pokédex entry route", () => {
    for (const href of [
      "https://evil.test/",
      "javascript:alert(1)",
      "/smartrotom/pokedex/entrada/25",
      "/admin",
    ]) {
      expect(
        sanitizeRichText(`<a class="nt-card-link" href="${href}">x</a>`),
      ).toBe('<a class="nt-card-link">x</a>');
    }
    expect(sanitizeRichText('<a href="https://ok.test/">x</a>')).toBe(
      '<a href="https://ok.test/">x</a>',
    );
  });
});
