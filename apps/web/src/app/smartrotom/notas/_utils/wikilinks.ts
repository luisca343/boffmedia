// Title parsing for the [[ picker and Ctrl Intro, plus the outline, and (SL2) resolving link titles
// against the live notes and deriving backlinks from the API's link index.
// A wikilink is authored as <a class="wikilink" data-title="Title">…</a> and may
// also appear as raw [[Title]] before the editor converts it.

export interface OutlineEntry {
  level: 1 | 2 | 3;
  text: string;
}

/** Titles referenced by a note's content (deduped, order-preserving). */
export function extractLinks(html: string): string[] {
  const titles = new Set<string>();
  const anchorRe = /data-title="([^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = anchorRe.exec(html || ""))) titles.add(decodeEntities(m[1]).trim());
  const rawRe = /\[\[([^\]]+)\]\]/g;
  while ((m = rawRe.exec(html || ""))) titles.add(m[1].trim());
  return [...titles].filter(Boolean);
}

/** Document outline (h1/h2/h3) for the context panel. */
export function outline(html: string): OutlineEntry[] {
  const out: OutlineEntry[] = [];
  const re = /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html || ""))) {
    const text = m[2].replace(/<[^>]*>/g, "").trim();
    if (text) out.push({ level: Number(m[1]) as 1 | 2 | 3, text });
  }
  return out;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

// ---- link index (RF-20, RF-24) ----

/** One row of GET /documents/index: a live note's outgoing wikilink titles and its snippet. */
export interface LinkIndexEntry {
  id: number;
  links: string[];
  snippet: string;
}

interface TitledNote {
  id: number;
  title: string;
}

/** Case-, accent-preserving, whitespace-insensitive key for comparing wikilink titles. */
export function linkKey(title: string): string {
  return (title || "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Live note id for a link title, or null when nothing has that title (shown "sin crear", never an error). */
export function resolve(title: string, notes: readonly TitledNote[]): number | null {
  const key = linkKey(title);
  if (!key) return null;
  for (const n of notes) if (linkKey(n.title) === key) return n.id;
  return null;
}

/** Notes (other than `id`) whose body links to `id`'s current title, with the linking note's snippet. */
export function backlinks(
  id: number,
  index: readonly LinkIndexEntry[],
  notes: readonly TitledNote[],
): { id: number; title: string; snippet: string }[] {
  const target = notes.find((n) => n.id === id);
  if (!target) return [];
  const key = linkKey(target.title);
  if (!key) return [];
  const byId = new Map(notes.map((n) => [n.id, n]));
  const out: { id: number; title: string; snippet: string }[] = [];
  for (const e of index) {
    if (e.id === id) continue;
    const from = byId.get(e.id);
    if (!from) continue;
    if (e.links.some((l) => linkKey(l) === key)) out.push({ id: from.id, title: from.title, snippet: e.snippet });
  }
  return out;
}

/** The note's outgoing links, each resolved to a live note id or null (unresolved). */
export function outgoing(
  id: number,
  index: readonly LinkIndexEntry[],
  notes: readonly TitledNote[],
): { title: string; id: number | null }[] {
  const entry = index.find((e) => e.id === id);
  if (!entry) return [];
  return entry.links.map((title) => ({ title, id: resolve(title, notes) }));
}
