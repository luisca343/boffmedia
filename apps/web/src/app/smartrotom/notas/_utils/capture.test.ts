import { describe, expect, it } from "vitest";
import { titleAndBody } from "./capture";

describe("titleAndBody", () => {
  it("takes the first line as title and the rest as paragraphs", () => {
    const r = titleAndBody("Precio de bayas\nLa vi en Cerezo\n\nSegunda línea");
    expect(r.title).toBe("Precio de bayas");
    expect(r.content).toBe("<h1>Precio de bayas</h1><p>La vi en Cerezo</p><p>Segunda línea</p>");
  });

  it("gives an empty paragraph when there is no body", () => {
    expect(titleAndBody("Solo título").content).toBe("<h1>Solo título</h1><p><br></p>");
  });

  it("caps the title at 120 characters", () => {
    expect(titleAndBody("x".repeat(200)).title).toHaveLength(120);
  });

  it("escapes html in title and body", () => {
    const r = titleAndBody("<b>t</b>\na & <i>");
    expect(r.content).toBe("<h1>&lt;b&gt;t&lt;/b&gt;</h1><p>a &amp; &lt;i&gt;</p>");
  });
});
