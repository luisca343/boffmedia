import { describe, expect, it } from "vitest";

import { toArticle, type FtArticle } from "./article";
import {
  articlesOfIssue,
  closesAtFor,
  contentsOf,
  currentIssueOf,
  pickLead,
  pollPercents,
  quizResult,
  sideLines,
  tickerItems,
  top5,
  yAdemas,
} from "./issue";

let seq = 0;
function art(over: Partial<Record<string, unknown>> = {}): FtArticle {
  seq += 1;
  return toArticle({
    id: seq,
    title: `Artículo ${seq}`,
    subtitle: null,
    category: "servidor",
    subcategory: null,
    published: true,
    featured: false,
    content: "<p>Cuerpo.</p>",
    buttonText: null,
    imageUrl: null,
    createdAt: new Date(2026, 11, seq).toISOString(),
    updatedAt: new Date(2026, 11, seq).toISOString(),
    author: null,
    authorRole: null,
    issue: 5,
    claps: 0,
    ...over,
    // The generated News model is wider than this fixture; the cast is the point.
  } as never);
}

const labelOf = () => "Servidor";

describe("currentIssueOf / articlesOfIssue", () => {
  it("takes the highest issue number and ignores articles without one (SC-13)", () => {
    const list = [art({ issue: 4 }), art({ issue: 5 }), art({ issue: null })];
    expect(currentIssueOf(list)).toBe(5);
    expect(articlesOfIssue(list, 5)).toHaveLength(1);
    expect(articlesOfIssue(list, 4)).toHaveLength(1);
  });

  it("is null when nothing carries a number", () => {
    expect(currentIssueOf([art({ issue: null })])).toBeNull();
    expect(currentIssueOf([])).toBeNull();
  });
});

describe("pickLead", () => {
  it("uses the published featured article (SC-08)", () => {
    const featured = art({ featured: true, createdAt: new Date(2026, 0, 1).toISOString() });
    const newer = art();
    expect(pickLead([newer, featured])?.id).toBe(featured.id);
  });

  it("falls back to the newest published when none is featured (SC-09)", () => {
    const older = art();
    const newer = art();
    expect(pickLead([older, newer])?.id).toBe(newer.id);
  });

  it("never exposes a draft, even a featured one (SC-10)", () => {
    const draft = art({ featured: true, published: false });
    const live = art();
    expect(pickLead([draft, live])?.id).toBe(live.id);
    expect(pickLead([draft])).toBeNull();
  });
});

describe("sideLines", () => {
  it("leads with figure + label articles, then the newest, at most four (SC-14)", () => {
    const lead = art({ featured: true });
    const plainA = art();
    const fig1 = art({ coverFigure: "32", coverLabel: "Plazas" });
    const plainB = art();
    const fig2 = art({ coverFigure: "7", coverLabel: "Días" });
    const plainC = art();
    const sides = sideLines([lead, plainA, fig1, plainB, fig2, plainC], lead);
    expect(sides).toHaveLength(4);
    expect(sides.map((a) => a.id).slice(0, 2).sort()).toEqual([fig1.id, fig2.id].sort());
    expect(sides.some((a) => a.id === lead.id)).toBe(false);
  });

  it("has fewer than four, never empty slots, in a short issue", () => {
    const lead = art({ featured: true });
    expect(sideLines([lead, art()], lead)).toHaveLength(1);
  });
});

describe("yAdemas", () => {
  it("lists what is not on the cover (SC-15)", () => {
    const list = [art({ featured: true }), art(), art(), art(), art(), art()];
    const lead = pickLead(list);
    const sides = sideLines(list, lead);
    const rest = yAdemas(list, lead, sides);
    expect(rest).toHaveLength(1);
    expect([lead!.id, ...sides.map((a) => a.id), rest[0].id].sort()).toEqual(
      list.map((a) => a.id).sort(),
    );
  });

  it("is empty when everything is on the cover", () => {
    const list = [art({ featured: true }), art(), art()];
    const lead = pickLead(list);
    expect(yAdemas(list, lead, sideLines(list, lead))).toEqual([]);
  });
});

describe("contentsOf", () => {
  it("puts the lead on page 1 and the rest oldest first (SC-16)", () => {
    const oldest = art();
    const middle = art();
    const lead = art({ featured: true });
    const rows = contentsOf([lead, middle, oldest], lead);
    expect(rows.map((r) => r.article.id)).toEqual([lead.id, oldest.id, middle.id]);
    expect(rows.map((r) => r.k)).toEqual([1, 2, 3]);
  });
});

describe("top5", () => {
  it("ranks by claps with bars relative to the first and drops the sixth (SC-17)", () => {
    const list = [128, 96, 74, 61, 48, 10].map((claps) => art({ claps }));
    const top = top5(list);
    expect(top.map((t) => t.claps)).toEqual([128, 96, 74, 61, 48]);
    expect(top[0].ratio).toBe(1);
    expect(top[1].ratio).toBeCloseTo(96 / 128);
  });

  it("lists up to five newest first with empty bars at zero claps (SC-02)", () => {
    const list = Array.from({ length: 7 }, () => art());
    const top = top5(list);
    expect(top).toHaveLength(5);
    expect(top.every((t) => t.ratio === 0)).toBe(true);
    expect(top[0].article.id).toBe(list[6].id);
  });

  it("breaks clap ties by newest", () => {
    const a = art({ claps: 4 });
    const b = art({ claps: 4 });
    expect(top5([a, b])[0].article.id).toBe(b.id);
  });
});

describe("tickerItems", () => {
  it("covers the current issue only, capped at eight, headlines cut at eight words (SC-05)", () => {
    const old = art({ issue: 4, title: "Viejo" });
    const current = Array.from({ length: 10 }, (_, i) =>
      art({ title: `uno dos tres cuatro cinco seis siete ocho nueve diez ${i}` }),
    );
    const items = tickerItems([old, ...current], labelOf);
    expect(items).toHaveLength(8);
    expect(items[0]).toBe("SERVIDOR · UNO DOS TRES CUATRO CINCO SEIS SIETE OCHO…");
    expect(items.some((t) => t.includes("VIEJO"))).toBe(false);
  });

  it("is empty with no numbered article", () => {
    expect(tickerItems([art({ issue: null })], labelOf)).toEqual([]);
  });
});

describe("tickerItems with an open poll", () => {
  it("puts «¡Vota dentro!» first and still caps the strip at eight (SC-65)", () => {
    const current = Array.from({ length: 10 }, (_, i) => art({ title: `Titular ${i}` }));
    const items = tickerItems(current, labelOf, "¡Vota dentro! ¿Qué construimos?");
    expect(items).toHaveLength(8);
    expect(items[0]).toBe("¡VOTA DENTRO! ¿QUÉ CONSTRUIMOS?");
    expect(items[1]).toContain("TITULAR");
  });

  it("is unchanged while the poll is closed or absent", () => {
    const current = [art({ title: "Uno" }), art({ title: "Dos" })];
    expect(tickerItems(current, labelOf, null)).toEqual(tickerItems(current, labelOf));
    expect(tickerItems(current, labelOf, null).some((t) => t.includes("VOTA"))).toBe(false);
  });
});

describe("pollPercents", () => {
  it("rounds each option over the total and is all zeros with no votes", () => {
    expect(pollPercents([3, 1])).toEqual([75, 25]);
    expect(pollPercents([1, 1, 1])).toEqual([33, 33, 33]);
    expect(pollPercents([0, 0])).toEqual([0, 0]);
    expect(pollPercents([])).toEqual([]);
  });
});

describe("closesAtFor", () => {
  // 2026-12-08 is a Tuesday. Winter: Madrid is UTC+1, so 23:59:59 local = 22:59:59Z.
  const tuesday = new Date("2026-12-08T10:00:00Z");

  it("resolves the next Thursday, Friday and Sunday at 23:59:59 Madrid time (SC-61)", () => {
    expect(closesAtFor("thursday", tuesday).toISOString()).toBe("2026-12-10T22:59:59.000Z");
    expect(closesAtFor("friday", tuesday).toISOString()).toBe("2026-12-11T22:59:59.000Z");
    expect(closesAtFor("sunday", tuesday).toISOString()).toBe("2026-12-13T22:59:59.000Z");
  });

  it("closes tonight when today is the chosen day, and next week once it has passed", () => {
    const thursdayNoon = new Date("2026-12-10T11:00:00Z");
    expect(closesAtFor("thursday", thursdayNoon).toISOString()).toBe("2026-12-10T22:59:59.000Z");
    expect(closesAtFor("thursday", new Date("2026-12-11T09:00:00Z")).toISOString()).toBe(
      "2026-12-17T22:59:59.000Z",
    );
  });

  it("uses Madrid's date, not UTC's, around midnight", () => {
    // 23:30 UTC on Wednesday is already Thursday 00:30 in Madrid.
    expect(closesAtFor("thursday", new Date("2026-12-09T23:30:00Z")).toISOString()).toBe(
      "2026-12-10T22:59:59.000Z",
    );
  });

  it("follows daylight saving time", () => {
    // Summer: UTC+2, so 23:59:59 local = 21:59:59Z.
    expect(closesAtFor("sunday", new Date("2026-07-01T10:00:00Z")).toISOString()).toBe(
      "2026-07-05T21:59:59.000Z",
    );
    // The week the clocks go forward (2026-03-29): Friday is winter time, Sunday summer time.
    const march = new Date("2026-03-25T10:00:00Z");
    expect(closesAtFor("friday", march).toISOString()).toBe("2026-03-27T22:59:59.000Z");
    expect(closesAtFor("sunday", march).toISOString()).toBe("2026-03-29T21:59:59.000Z");
  });
});

describe("tickerItems with server notices", () => {
  it("adds at most two notices after the headlines (SC-72)", () => {
    const current = [art({ title: "Uno" }), art({ title: "Dos" })];
    const items = tickerItems(current, labelOf, null, 8, [
      "Torneos · Copa Furret",
      "Gobierno · Avistamientos",
      "Redacción · Tercero",
    ]);
    expect(items).toHaveLength(4);
    expect(items[1]).toContain("UNO");
    expect(items.slice(2)).toEqual(["TORNEOS · COPA FURRET", "GOBIERNO · AVISTAMIENTOS"]);
  });

  it("keeps the notices after a full strip of headlines and the vote item", () => {
    const current = Array.from({ length: 10 }, (_, i) => art({ title: `Titular ${i}` }));
    const items = tickerItems(current, labelOf, "¡Vota dentro! ¿Qué?", 8, ["A · uno"]);
    expect(items).toHaveLength(9);
    expect(items[0]).toBe("¡VOTA DENTRO! ¿QUÉ?");
    expect(items[8]).toBe("A · UNO");
  });

  it("is unchanged with no notices", () => {
    const current = [art({ title: "Uno" })];
    expect(tickerItems(current, labelOf)).toEqual(tickerItems(current, labelOf, null, 8, []));
  });
});

describe("quizResult", () => {
  it("returns the most picked letter", () => {
    expect(quizResult([0, 0, 1])).toBe("a");
    expect(quizResult([2, 1, 2])).toBe("c");
    expect(quizResult([1, 1, 1])).toBe("b");
  });

  it("gives a tie to the first letter in a/b/c order", () => {
    expect(quizResult([1, 2, 0])).toBe("a");
    expect(quizResult([2, 1, 2, 1])).toBe("b");
    expect(quizResult([2, 1])).toBe("b");
  });

  it("is null with no valid answer and ignores unanswered questions", () => {
    expect(quizResult([])).toBeNull();
    expect(quizResult([null, undefined])).toBeNull();
    expect(quizResult([null, 2, null])).toBe("c");
  });
});
