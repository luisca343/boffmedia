// Markdown export (RF-51, D8): note HTML -> Markdown for the editor's own block set. No DOM and no
// dependency (a small tokeniser + tree walk, like htmlDiff.ts), so it also runs in the node test
// environment. Linear in the size of the note: a 64 KB body is a few thousand nodes.
//
// Block set: headings, paragraphs, lists (nested, ordered, to-do), quotes, code blocks, tables,
// horizontal rules, images, and the legacy `div.callout[data-kind]`. Inline: bold, italic,
// strike, code, links and wikilinks (`[[Title]]`). Anything else keeps its text.

import { dimensionLabel, parseCardAttrs, stampLabel } from "./cards";

/** Images embedded as data: URIs above this many characters are left out of the file. */
export const IMAGE_MAX_CHARS = 200 * 1024;

export interface MarkdownOptions {
  /** The line that stands in for a skipped image (already translated by the caller). */
  imageNote?: string;
  /** The word that leads a location card line (translated by the caller). */
  locationLabel?: string;
  /** Dimension id -> the words the reader sees (translated by the caller). */
  dimensionName?: (dimension: string) => string;
}

interface El {
  tag: string;
  attrs: Record<string, string>;
  kids: Node[];
}
type Node = El | string;

const VOID = new Set([
  "br",
  "hr",
  "img",
  "input",
  "meta",
  "link",
  "col",
  "wbr",
]);
const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: String.fromCharCode(34),
  apos: "'",
  nbsp: " ",
};

function decode(s: string): string {
  if (s.indexOf("&") < 0) return s;
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code =
        e[1] === "x" || e[1] === "X"
          ? parseInt(e.slice(2), 16)
          : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000
        ? String.fromCodePoint(code)
        : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

const ATTR_RE =
  /([a-zA-Z_:][-\w:.]*)(?:\s*=\s*(?:\x22([^\x22]*)\x22|\x27([^\x27]*)\x27|([^\s\x22\x27>]+)))?/g;

function parseAttrs(src: string): Record<string, string> {
  const out: Record<string, string> = {};
  ATTR_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ATTR_RE.exec(src))) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return out;
}

/** HTML -> tree. Forgiving: stray closing tags are ignored, unclosed tags close at the end. */
function parse(html: string): El {
  const root: El = { tag: "#root", attrs: {}, kids: [] };
  const stack: El[] = [root];
  const re =
    /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:\x22[^\x22]*\x22|\x27[^\x27]*\x27|[^>\x22\x27])*)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const text = (s: string) => {
    if (s) stack[stack.length - 1].kids.push(decode(s));
  };
  while ((m = re.exec(html))) {
    text(html.slice(last, m.index));
    last = re.lastIndex;
    if (!m[2]) continue; // comment
    const tag = m[2].toLowerCase();
    if (m[1]) {
      // closing: pop to the nearest matching open element, if there is one
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    if (tag === "script" || tag === "style") {
      const end = html.toLowerCase().indexOf(`</${tag}`, last);
      last = end < 0 ? html.length : end;
      re.lastIndex = last;
      continue;
    }
    const el: El = { tag, attrs: parseAttrs(m[3]), kids: [] };
    stack[stack.length - 1].kids.push(el);
    if (!VOID.has(tag) && !/\/\s*$/.test(m[3])) stack.push(el);
  }
  text(html.slice(last));
  return root;
}

function hasClass(el: El, name: string): boolean {
  return (el.attrs.class ?? "").split(/\s+/).includes(name);
}

function textOf(n: Node): string {
  if (typeof n === "string") return n;
  if (n.tag === "br") return "\n";
  return n.kids.map(textOf).join("");
}

const BLOCKS = new Set([
  "p",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "table",
  "hr",
  "figure",
  "thead",
  "tbody",
  "tr",
  "td",
  "th",
  "section",
  "article",
]);

function escapeText(s: string): string {
  return s.replace(/[\\*\x60]/g, "\\$&");
}

function isWikilink(el: El): boolean {
  return (
    el.tag === "a" &&
    (hasClass(el, "wikilink") || el.attrs["data-title"] !== undefined)
  );
}

interface Ctx {
  note: string;
  locationLabel: string;
  dimensionName: (dimension: string) => string;
}

function image(el: El, ctx: Ctx): string {
  const src = el.attrs.src ?? "";
  if (!src) return "";
  if (/^data:/i.test(src) && src.length > IMAGE_MAX_CHARS) return ctx.note;
  const alt = (el.attrs.alt ?? "").replace(/[[\]]/g, "");
  return `![${alt}](${src.replace(/\)/g, "%29").replace(/ /g, "%20")})`;
}

function inline(nodes: Node[], ctx: Ctx): string {
  let out = "";
  for (const n of nodes) {
    if (typeof n === "string") {
      out += escapeText(n.replace(/\s+/g, " "));
      continue;
    }
    switch (n.tag) {
      case "br":
        out += "  \n";
        break;
      case "strong":
      case "b": {
        const s = inline(n.kids, ctx);
        out += s.trim() ? wrap(s, "**") : s;
        break;
      }
      case "em":
      case "i": {
        const s = inline(n.kids, ctx);
        out += s.trim() ? wrap(s, "*") : s;
        break;
      }
      case "s":
      case "del":
      case "strike": {
        const s = inline(n.kids, ctx);
        out += s.trim() ? wrap(s, "~~") : s;
        break;
      }
      case "code": {
        const s = textOf(n).replace(/\n/g, " ");
        const fence = s.includes("`") ? "``" : "`";
        out += s ? `${fence}${s}${fence}` : "";
        break;
      }
      case "a": {
        if (isWikilink(n)) {
          const title = (n.attrs["data-title"] ?? textOf(n))
            .replace(/\s+/g, " ")
            .trim();
          out += title ? `[[${title}]]` : "";
        } else {
          const label = inline(n.kids, ctx);
          const href = n.attrs.href ?? "";
          out += href
            ? `[${label || escapeText(href)}](${href.replace(/\)/g, "%29")})`
            : label;
        }
        break;
      }
      case "img":
        out += image(n, ctx);
        break;
      case "input":
        break;
      default:
        out += inline(n.kids, ctx);
    }
  }
  return out;
}

/** Wraps keeping the surrounding spaces outside the markers (`** a **` is not bold). */
function wrap(s: string, mark: string): string {
  const lead = /^\s*/.exec(s)![0];
  const trail = /\s*$/.exec(s)![0];
  return `${lead}${mark}${s.trim()}${mark}${trail}`;
}

function isTodo(el: El): boolean {
  return hasClass(el, "todo-list");
}

function todoState(li: El): boolean | null {
  const find = (n: Node): boolean | null => {
    if (typeof n === "string") return null;
    if (n.tag === "input" && (n.attrs.type ?? "").toLowerCase() === "checkbox")
      return n.attrs.checked !== undefined;
    for (const k of n.kids) {
      const r = find(k);
      if (r !== null) return r;
    }
    return null;
  };
  return find(li);
}

function list(el: El, ctx: Ctx, depth: number): string[] {
  const ordered = el.tag === "ol";
  const todo = isTodo(el);
  const lines: string[] = [];
  let i = parseInt(el.attrs.start ?? "1", 10);
  if (!Number.isFinite(i)) i = 1;
  for (const li of el.kids) {
    if (typeof li === "string" || li.tag !== "li") continue;
    const marker = ordered ? `${i++}. ` : "- ";
    const pad = " ".repeat(marker.length);
    const state = todo ? todoState(li) : null;
    const box = state === null ? "" : state ? "[x] " : "[ ] ";
    // Everything that is not a nested list is the item's own text; nested lists hang below it.
    const own: Node[] = [];
    const nested: El[] = [];
    for (const k of li.kids) {
      if (typeof k !== "string" && (k.tag === "ul" || k.tag === "ol"))
        nested.push(k);
      else own.push(k);
    }
    const text = inline(own, ctx)
      .replace(/\s*\n\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    lines.push(`${marker}${box}${text}`);
    for (const sub of nested)
      for (const l of list(sub, ctx, depth + 1)) lines.push(pad + l);
  }
  return lines;
}

function cell(el: El, ctx: Ctx): string {
  return inline(el.kids, ctx)
    .replace(/\s*\n\s*/g, " ")
    .replace(/\|/g, "\\|")
    .trim();
}

function table(el: El, ctx: Ctx): string {
  const rows: El[] = [];
  const collect = (n: El) => {
    for (const k of n.kids) {
      if (typeof k === "string") continue;
      if (k.tag === "tr") rows.push(k);
      else if (
        k.tag === "thead" ||
        k.tag === "tbody" ||
        k.tag === "tfoot" ||
        k.tag === "table"
      )
        collect(k);
    }
  };
  collect(el);
  if (!rows.length) return "";
  const grid = rows.map((r) =>
    r.kids
      .filter(
        (c): c is El =>
          typeof c !== "string" && (c.tag === "td" || c.tag === "th"),
      )
      .map((c) => cell(c, ctx)),
  );
  const cols = Math.max(1, ...grid.map((r) => r.length));
  const line = (r: string[]) =>
    `| ${Array.from({ length: cols }, (_, i) => r[i] ?? "").join(" | ")} |`;
  const out = [
    line(grid[0]),
    `| ${Array.from({ length: cols }, () => "---").join(" | ")} |`,
  ];
  for (const r of grid.slice(1)) out.push(line(r));
  return out.join("\n");
}

function prefixLines(s: string, prefix: string): string {
  return s
    .split("\n")
    .map((l) => (l ? prefix + l : prefix.trimEnd()))
    .join("\n");
}

/** Block children -> blocks (strings joined by a blank line). Loose inline runs become paragraphs. */
function blocks(nodes: Node[], ctx: Ctx): string[] {
  const out: string[] = [];
  let run: Node[] = [];
  const flush = () => {
    if (!run.length) return;
    const s = inline(run, ctx).trim();
    if (s) out.push(s);
    run = [];
  };
  for (const n of nodes) {
    if (typeof n === "string" || !BLOCKS.has(n.tag)) {
      // an image alone in a figure is handled below; plain inline stays in the run
      run.push(n);
      continue;
    }
    flush();
    const b = block(n, ctx);
    if (b) out.push(b);
  }
  flush();
  return out;
}

function block(el: El, ctx: Ctx): string {
  switch (el.tag) {
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6": {
      const t = inline(el.kids, ctx)
        .replace(/\s*\n\s*/g, " ")
        .trim();
      return t ? `${"#".repeat(Number(el.tag[1]))} ${t}` : "";
    }
    case "p": {
      return inline(el.kids, ctx).trim();
    }
    case "ul":
    case "ol":
      return list(el, ctx, 0).join("\n");
    case "blockquote":
      return prefixLines(blocks(el.kids, ctx).join("\n\n"), "> ");
    case "pre": {
      const code = el.kids.find(
        (k): k is El => typeof k !== "string" && k.tag === "code",
      );
      const lang =
        /(?:^|\s)language-([\w+#-]+)/.exec(code?.attrs.class ?? "")?.[1] ?? "";
      const body = textOf(code ?? el).replace(/\n+$/, "");
      const fence = body.includes("```") ? "````" : "```";
      return `${fence}${lang}\n${body}\n${fence}`;
    }
    case "table":
      return table(el, ctx);
    case "hr":
      return "---";
    case "div":
      if (hasClass(el, "nt-card")) {
        const card = parseCardAttrs(el.attrs);
        if (card?.kind === "pokemon") {
          const form = card.form === "base" ? "" : ` (${card.form.replace(/[_.-]+/g, " ")})`;
          return `**#${String(card.dex).padStart(3, "0")} ${escapeText(card.name)}**${form}`;
        }
        if (card?.kind === "location")
          return `**${ctx.locationLabel}:** ${card.x}, ${card.y}, ${card.z} (${ctx.dimensionName(card.dimension)}, ${stampLabel(card.at)})`;
      }
      if (hasClass(el, "callout")) {
        const kind = el.attrs["data-kind"] || "info";
        const inner = blocks(el.kids, ctx).join("\n\n");
        return prefixLines(`**${kind}**${inner ? `\n\n${inner}` : ""}`, "> ");
      }
      return blocks(el.kids, ctx).join("\n\n");
    case "figure": {
      // figure.table wraps a table; figure.image wraps an img (+ figcaption, kept as text)
      return blocks(el.kids, ctx).join("\n\n");
    }
    default:
      return blocks(el.kids, ctx).join("\n\n");
  }
}

/** Converts a note's HTML body to Markdown. Never throws; an empty note gives an empty string. */
export function htmlToMarkdown(
  html: string,
  opts: MarkdownOptions = {},
): string {
  if (!html) return "";
  const ctx: Ctx = {
    note: opts.imageNote ?? "[image omitted: too large]",
    locationLabel: opts.locationLabel ?? "Location",
    dimensionName: opts.dimensionName ?? dimensionLabel,
  };
  const md = blocks(parse(html).kids, ctx).join("\n\n");
  return md ? md + "\n" : "";
}

/** A safe download name from a note title: no path or reserved characters, bounded, `.md` appended. */
export function markdownFilename(title: string, fallback = "note"): string {
  // Reserved characters and control codes become spaces (a loop, not a regex, to keep quotes out of it).
  const bad = new Set([
    "\\",
    "/",
    ":",
    "*",
    "?",
    String.fromCharCode(34),
    "<",
    ">",
    "|",
  ]);
  let spaced = "";
  for (const ch of title || "")
    spaced += bad.has(ch) || ch.charCodeAt(0) < 32 ? " " : ch;
  const clean = spaced
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, 80)
    .trim();
  return `${clean || fallback}.md`;
}
