import { describe, expect, it } from "vitest";
import {
  IMAGE_MAX_CHARS,
  htmlToMarkdown,
  markdownFilename,
} from "./htmlToMarkdown";

describe("htmlToMarkdown", () => {
  it("converts headings, paragraphs and inline marks", () => {
    const md = htmlToMarkdown(
      "<h1>Equipo Sol</h1><h2>Plan</h2><p>Uno <strong>fuerte</strong>, <em>suave</em>, <s>fuera</s> y <code>x=1</code>.</p>",
    );
    expect(md).toBe(
      "# Equipo Sol\n\n## Plan\n\nUno **fuerte**, *suave*, ~~fuera~~ y `x=1`.\n",
    );
  });

  it("decodes entities and escapes markdown characters in text", () => {
    expect(htmlToMarkdown("<p>a &amp; b *c*</p>")).toBe("a & b \\*c\\*\n");
  });

  it("converts nested bullet and ordered lists", () => {
    const md = htmlToMarkdown(
      "<ul><li>A<ul><li>A1</li><li>A2</li></ul></li><li>B</li></ul><ol><li>uno</li><li>dos<ol><li>x</li></ol></li></ol>",
    );
    expect(md).toBe("- A\n  - A1\n  - A2\n- B\n\n1. uno\n2. dos\n   1. x\n");
  });

  it("converts CKEditor to-do lists", () => {
    const md = htmlToMarkdown(
      '<ul class="todo-list"><li><label class="todo-list__label"><input type="checkbox" disabled="disabled"><span class="todo-list__label__description">Pendiente</span></label></li>' +
        '<li><label class="todo-list__label"><input type="checkbox" disabled="disabled" checked="checked"><span class="todo-list__label__description">Hecha</span></label></li></ul>',
    );
    expect(md).toBe("- [ ] Pendiente\n- [x] Hecha\n");
  });

  it("converts quotes, code blocks and rules", () => {
    const md = htmlToMarkdown(
      '<blockquote><p>cita</p></blockquote><pre><code class="language-ts">const a = 1 &lt; 2;\nb();</code></pre><hr>',
    );
    expect(md).toBe("> cita\n\n```ts\nconst a = 1 < 2;\nb();\n```\n\n---\n");
  });

  it("converts tables with the first row as header", () => {
    const md = htmlToMarkdown(
      '<figure class="table"><table><tbody><tr><th>Mon</th><th>Tipo</th></tr><tr><td>Garchomp</td><td>a|b</td></tr></tbody></table></figure>',
    );
    expect(md).toBe("| Mon | Tipo |\n| --- | --- |\n| Garchomp | a\\|b |\n");
  });

  it("converts links and wikilinks", () => {
    const md = htmlToMarkdown(
      '<p>Ver <a href="https://x.es/a">sitio</a> y <a class="wikilink" data-title="Equipo Sol">equipo</a></p>',
    );
    expect(md).toBe("Ver [sitio](https://x.es/a) y [[Equipo Sol]]\n");
  });

  it("converts a legacy callout into a labelled quote", () => {
    const md = htmlToMarkdown(
      '<div class="callout" data-kind="warn"><p>Cuidado</p></div>',
    );
    expect(md).toBe("> **warn**\n>\n> Cuidado\n");
  });

  it("embeds small images and skips data images over 200 KB with a note", () => {
    const small = `<img src="data:image/png;base64,AAAA" alt="a">`;
    expect(htmlToMarkdown(small)).toBe("![a](data:image/png;base64,AAAA)\n");
    const big = `<figure class="image"><img src="data:image/png;base64,${"A".repeat(IMAGE_MAX_CHARS)}"></figure>`;
    expect(htmlToMarkdown(big, { imageNote: "[omitida]" })).toBe("[omitida]\n");
  });

  it("returns an empty string for an empty note and survives broken markup", () => {
    expect(htmlToMarkdown("")).toBe("");
    expect(htmlToMarkdown("<p>abierto <strong>sin cerrar")).toBe(
      "abierto **sin cerrar**\n",
    );
    expect(htmlToMarkdown("</div><p>x</p></p>")).toBe("x\n");
  });

  it("writes cards as one line each, in the caller's words", () => {
    const html =
      '<div class="nt-card nt-card-pokemon" data-nt-card="pokemon" data-nt-dex="25" data-nt-form="base" data-nt-name="Pikachu"><span class="nt-card-art">#025</span><span class="nt-card-body"><a href="/x">Pikachu</a></span></div>' +
      '<div class="nt-card" data-nt-card="pokemon" data-nt-dex="37" data-nt-form="alola" data-nt-name="Vulpix"></div>' +
      '<div class="nt-card nt-card-location" data-nt-card="location" data-nt-x="-405" data-nt-y="70" data-nt-z="1296" data-nt-dim="minecraft:the_nether" data-nt-at="2026-12-12T15:38"><span>-405, 70, 1296</span></div>';
    expect(htmlToMarkdown(html, { locationLabel: "Ubicación", dimensionName: () => "Nether" })).toBe(
      "**#025 Pikachu**\n\n**#037 Vulpix** (alola)\n\n**Ubicación:** -405, 70, 1296 (Nether, 2026-12-12 15:38)\n",
    );
    expect(htmlToMarkdown(html)).toContain("**Location:** -405, 70, 1296 (The nether, 2026-12-12 15:38)");
  });

  it("stays fast on a 64 KB note", () => {
    const html = "<p>línea <strong>negrita</strong> con texto</p>".repeat(1500);
    const t = Date.now();
    const md = htmlToMarkdown(html);
    expect(md.length).toBeGreaterThan(30000);
    expect(Date.now() - t).toBeLessThan(1000);
  });
});

describe("markdownFilename", () => {
  it("sanitises the title and adds .md", () => {
    expect(markdownFilename('a/b:c*"d"?')).toBe("a b c d.md");
    expect(markdownFilename("  ..oculta  ")).toBe("oculta.md");
  });
  it("falls back when the title is empty", () => {
    expect(markdownFilename("", "nota")).toBe("nota.md");
    expect(markdownFilename("///", "nota")).toBe("nota.md");
  });
});
