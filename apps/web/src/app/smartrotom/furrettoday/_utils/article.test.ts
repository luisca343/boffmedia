import { describe, expect, it } from "vitest";

import {
  folioOf,
  matchesQuery,
  quoteAndInterOf,
  sectionOf,
  splitTitle,
  toArticle,
} from "./article";

const base = {
  id: 1,
  title: "Faro de Puerto Bruma: vuelve a encenderse",
  subtitle: null,
  category: "servidor",
  subcategory: null,
  published: true,
  featured: false,
  content: "<p>Cuerpo.</p>",
  buttonText: null,
  imageUrl: null,
  createdAt: new Date(2026, 11, 4).toISOString(),
  updatedAt: new Date(2026, 11, 4).toISOString(),
  author: "Ana",
  authorRole: null,
  issue: 5,
  claps: 0,
};

describe("splitTitle", () => {
  it("splits at the first colon, keeping it in the big line (SC-11)", () => {
    expect(splitTitle("Faro de Puerto Bruma: vuelve a encenderse")).toEqual({
      big: "Faro de Puerto Bruma:",
      rest: "vuelve a encenderse",
    });
  });

  it("uses bigWords when given", () => {
    expect(splitTitle("Faro de Puerto Bruma: vuelve a encenderse", 2)).toEqual({
      big: "Faro de",
      rest: "Puerto Bruma: vuelve a encenderse",
    });
  });

  it("takes four words when there is no mark", () => {
    expect(splitTitle("Una dos tres cuatro cinco seis")).toEqual({
      big: "Una dos tres cuatro",
      rest: "cinco seis",
    });
  });

  it("ignores a mark beyond 40 characters", () => {
    const t = "Una cabecera larguísima que no corta antes del cuarenta, nunca";
    expect(splitTitle(t).big).toBe("Una cabecera larguísima que");
  });

  it("copes with short titles and bigWords past the end", () => {
    expect(splitTitle("Hola")).toEqual({ big: "Hola", rest: "" });
    expect(splitTitle("Hola mundo", 9)).toEqual({ big: "Hola mundo", rest: "" });
    expect(splitTitle("   ")).toEqual({ big: "", rest: "" });
  });
});

describe("folioOf", () => {
  it("formats issue and page", () => {
    const fmt = ({ issue, page }: { issue: number; page: string }) => `N${issue}/p${page}`;
    expect(folioOf(5, 3, fmt)).toBe("N5/p03");
    expect(folioOf(12, 10, fmt)).toBe("N12/p10");
  });
});

describe("quoteAndInterOf", () => {
  it("takes the first blockquote with its cite and the first h2 (SC-20)", () => {
    const html =
      "<p>Uno</p><blockquote>Gran frase<cite>Ana</cite></blockquote><h2>Segunda parte</h2><p>Dos</p><h2>Otra</h2>";
    const out = quoteAndInterOf(html);
    expect(out.quote).toEqual({ text: "Gran frase", cite: "Ana" });
    expect(out.inter).toBe("Segunda parte");
    expect(out.rest).toBe("<p>Uno</p><p>Dos</p><h2>Otra</h2>");
  });

  it("returns nulls and the html unchanged with neither", () => {
    expect(quoteAndInterOf("<p>Solo texto</p>")).toEqual({
      quote: null,
      inter: null,
      rest: "<p>Solo texto</p>",
    });
  });

  it("handles a blockquote without a cite", () => {
    expect(quoteAndInterOf("<blockquote><p>Sin firma</p></blockquote>").quote).toEqual({
      text: "Sin firma",
      cite: null,
    });
  });
});

describe("sectionOf", () => {
  it("passes the five slugs through", () => {
    for (const s of ["servidor", "torneos", "comunidad", "guias", "opinion"]) {
      expect(sectionOf(s)).toBe(s);
    }
  });

  it("files anything else under servidor (old mocks, null)", () => {
    expect(sectionOf("Cultura")).toBe("servidor");
    expect(sectionOf(null)).toBe("servidor");
    expect(sectionOf(undefined)).toBe("servidor");
  });
});

describe("toArticle with the old shape (SC-35)", () => {
  it("defaults the new fields when the API does not send them", () => {
    const a = toArticle({ ...base, category: "Eventos" } as never);
    expect(a.section).toBe("servidor");
    expect(a.coverFigure).toBeNull();
    expect(a.coverLabel).toBeNull();
    expect(a.bigWords).toBeNull();
    expect(a.exclusive).toBe(false);
  });

  it("reads the new fields when present", () => {
    const a = toArticle({
      ...base,
      category: "torneos",
      coverFigure: "32",
      coverLabel: "Plazas",
      bigWords: 3,
      exclusive: true,
    } as never);
    expect(a.section).toBe("torneos");
    expect(a.coverFigure).toBe("32");
    expect(a.bigWords).toBe(3);
    expect(a.exclusive).toBe(true);
  });
});

describe("matchesQuery (SC-27)", () => {
  const a = toArticle({ ...base, title: "El faro vuelve", category: "torneos" } as never);

  it("matches title, deck, author and section label", () => {
    expect(matchesQuery(a, "faro")).toBe(true);
    expect(matchesQuery(a, "ana")).toBe(true);
    expect(matchesQuery(a, "torneos")).toBe(true);
    expect(matchesQuery(a, "competiciones", "Competiciones")).toBe(true);
  });

  it("rejects non-matches and accepts the empty query", () => {
    expect(matchesQuery(a, "zzz")).toBe(false);
    expect(matchesQuery(a, "  ")).toBe(true);
  });
});
