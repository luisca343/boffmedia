import { describe, expect, it } from "vitest";
import {
  BLOCK_CELLS_MAX,
  diffBlocks,
  diffHtml,
  htmlToBlocks,
  isUnchanged,
} from "./htmlDiff";

describe("htmlToBlocks", () => {
  it("splits on block ends, strips tags and decodes entities", () => {
    expect(
      htmlToBlocks(
        "<h1>Equipo</h1><p>Uno &amp; <b>dos</b><br>tres</p><ul><li>a</li><li> b </li></ul>",
      ),
    ).toEqual(["Equipo", "Uno & dos", "tres", "a", "b"]);
  });
  it("keeps table cells apart in a row", () => {
    expect(
      htmlToBlocks(
        "<table><tr><th>Movimiento</th><th>PP</th></tr><tr><td>Surf</td><td>15</td></tr></table>",
      ),
    ).toEqual(["Movimiento PP", "Surf 15"]);
  });
  it("keeps the parts of a card apart", () => {
    expect(
      htmlToBlocks(
        '<div class="nt-card" data-nt-card="pokemon"><span class="nt-card-art">#130</span><span class="nt-card-body"><a class="nt-card-link" href="/x">Gyarados</a></span></div>' +
          '<div class="nt-card" data-nt-card="location"><span class="nt-card-body"><span class="nt-card-coords">-405, 70, 1296</span><span class="nt-card-sub">Nether · hoy</span></span></div>',
      ),
    ).toEqual(["#130 Gyarados", "-405, 70, 1296 Nether · hoy"]);
  });
  it("drops scripts and empty blocks", () => {
    expect(htmlToBlocks("<p></p><script>alert(1)</script><p>hola</p>")).toEqual(
      ["hola"],
    );
    expect(htmlToBlocks(null)).toEqual([]);
  });
});

describe("diffBlocks", () => {
  it("marks nothing for equal text", () => {
    expect(isUnchanged(diffBlocks(["a", "b"], ["a", "b"]))).toBe(true);
  });
  it("marks a block only the version has as add and one only the current has as del", () => {
    const out = diffBlocks(["a", "viejo", "c"], ["a", "c", "nuevo"]);
    expect(out.map((b) => [b.kind, b.text])).toEqual([
      ["same", "a"],
      ["add", "viejo"],
      ["same", "c"],
      ["del", "nuevo"],
    ]);
  });
  it("marks changed words inside a paired block", () => {
    const out = diffBlocks(["el plan viejo sigue"], ["el plan nuevo sigue"]);
    expect(out).toHaveLength(2);
    expect(out[0].kind).toBe("add");
    expect(
      out[0].segs?.filter((s) => s.kind === "add").map((s) => s.text),
    ).toEqual(["viejo"]);
    expect(out[1].kind).toBe("del");
    expect(
      out[1].segs?.filter((s) => s.kind === "del").map((s) => s.text),
    ).toEqual(["nuevo"]);
  });
  it("handles an empty side", () => {
    expect(diffBlocks([], ["x"]).map((b) => b.kind)).toEqual(["del"]);
    expect(diffBlocks(["x"], []).map((b) => b.kind)).toEqual(["add"]);
  });
  it("stays bounded on a huge note: past the cap the middle is marked whole", () => {
    const n = Math.ceil(Math.sqrt(BLOCK_CELLS_MAX)) + 50;
    const a = Array.from({ length: n }, (_, i) => `a${i}`);
    const b = Array.from({ length: n }, (_, i) => `b${i}`);
    const started = Date.now();
    const out = diffBlocks(["head", ...a, "tail"], ["head", ...b, "tail"]);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(out[0]).toEqual({ kind: "same", text: "head" });
    expect(out[out.length - 1]).toEqual({ kind: "same", text: "tail" });
    expect(out.filter((x) => x.kind === "add")).toHaveLength(n);
    expect(out.filter((x) => x.kind === "del")).toHaveLength(n);
  });
  it("diffHtml compares note HTML", () => {
    expect(diffHtml("<p>a</p><p>b</p>", "<p>a</p>").map((b) => b.kind)).toEqual(
      ["same", "add"],
    );
  });
});
