// Version preview diff (RF-43): note HTML -> plain-text blocks -> block LCS -> word LCS inside the
// blocks that changed. No DOM and no dependency, so it also runs in the node test environment.
//
// Direction: `diffBlocks(version, current)` reads from the restore point of view. A block that only
// the version has is `add` (restoring brings it back); a block that only the current text has is `del`
// (restoring drops it). Both tables are capped so a 64 KB note cannot freeze the tab: past the cap the
// untouched middle falls back to whole-block marks.

export type DiffKind = "same" | "add" | "del";

export interface DiffSeg {
  text: string;
  /** `same` words are shown plain; `add`/`del` words are the ones that differ inside a paired block. */
  kind: DiffKind;
}

export interface DiffBlock {
  kind: DiffKind;
  text: string;
  /** Word-level pieces, only for blocks that were paired with a changed block on the other side. */
  segs?: DiffSeg[];
}

/** Most cells of a block-level LCS table (rows x columns after the common ends are trimmed). */
export const BLOCK_CELLS_MAX = 2_000_000;
/** Most cells of a word-level LCS table for one pair of blocks. */
export const WORD_CELLS_MAX = 160_000;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decode(s: string): string {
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

/** Note HTML as trimmed, non-empty plain-text blocks (one per paragraph, heading, list item...). */
export function htmlToBlocks(html: string | null | undefined): string[] {
  if (!html) return [];
  const text = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "")
    // A card (div.nt-card) is spans side by side: a space between its parts, or they run together.
    .replace(/<div\b[^>]*\bdata-nt-card=[^>]*>[\s\S]*?<\/div\s*>/gi, (card) =>
      card.replace(/<\/(span|a)\s*>/gi, " "),
    )
    // Cells are separate words in a row; a space (not a break) keeps the row as one block.
    .replace(/<\/(td|th)\s*>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(
      /<\/(p|h[1-6]|li|div|blockquote|pre|tr|ul|ol|table|figure|figcaption|section|article)\s*>/gi,
      "\n",
    )
    .replace(/<[^>]*>/g, "");
  return decode(text)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/**
 * Index pairs of a longest common subsequence of `a` and `b` (by ===), or null when the table would
 * pass `cap` cells. Classic table walk; Uint16 rows when the shorter side fits.
 */
function lcsPairs<T>(
  a: readonly T[],
  b: readonly T[],
  cap: number,
): Array<[number, number]> | null {
  const n = a.length;
  const m = b.length;
  if (!n || !m) return [];
  if ((n + 1) * (m + 1) > cap) return null;
  const w = m + 1;
  const t =
    Math.min(n, m) < 65535
      ? new Uint16Array((n + 1) * w)
      : new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      t[i * w + j] =
        a[i] === b[j]
          ? t[(i + 1) * w + j + 1] + 1
          : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
    }
  }
  const out: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push([i, j]);
      i++;
      j++;
    } else if (t[(i + 1) * w + j] >= t[i * w + j + 1]) i++;
    else j++;
  }
  return out;
}

function push(segs: DiffSeg[], text: string, kind: DiffKind) {
  if (!text) return;
  const last = segs[segs.length - 1];
  if (last && last.kind === kind) last.text += text;
  else segs.push({ text, kind });
}

/**
 * Word-level pieces for one pair: `mine` is the block being shown, `other` the one it is paired with.
 * Words only in `mine` get `kind`; null when the pair is too big for the word table.
 */
function wordSegs(
  mine: string,
  other: string,
  kind: DiffKind,
): DiffSeg[] | null {
  const a = mine.split(/(\s+)/).filter(Boolean);
  const b = other.split(/(\s+)/).filter(Boolean);
  const pairs = lcsPairs(a, b, WORD_CELLS_MAX);
  if (!pairs) return null;
  const segs: DiffSeg[] = [];
  let i = 0;
  for (const [pi] of pairs) {
    for (; i < pi; i++) push(segs, a[i], /^\s+$/.test(a[i]) ? "same" : kind);
    push(segs, a[i], "same");
    i++;
  }
  for (; i < a.length; i++)
    push(segs, a[i], /^\s+$/.test(a[i]) ? "same" : kind);
  return segs;
}

function blockOf(text: string, kind: DiffKind, other?: string): DiffBlock {
  if (kind === "same" || other == null) return { kind, text };
  const segs = wordSegs(text, other, kind);
  return segs ? { kind, text, segs } : { kind, text };
}

/** The version's blocks with changes marked against the current blocks. See the header for direction. */
export function diffBlocks(
  version: readonly string[],
  current: readonly string[],
): DiffBlock[] {
  let start = 0;
  while (
    start < version.length &&
    start < current.length &&
    version[start] === current[start]
  )
    start++;
  let vEnd = version.length;
  let cEnd = current.length;
  while (
    vEnd > start &&
    cEnd > start &&
    version[vEnd - 1] === current[cEnd - 1]
  ) {
    vEnd--;
    cEnd--;
  }
  const v = version.slice(start, vEnd);
  const c = current.slice(start, cEnd);
  const out: DiffBlock[] = version
    .slice(0, start)
    .map((text) => ({ kind: "same", text }));

  // Walk the common blocks; the gaps between them are runs of changed blocks.
  const pairs = lcsPairs(v, c, BLOCK_CELLS_MAX);
  const anchors: Array<[number, number]> = pairs ?? [];
  const gap = (vFrom: number, vTo: number, cFrom: number, cTo: number) => {
    const adds = v.slice(vFrom, vTo);
    const dels = c.slice(cFrom, cTo);
    // The k-th changed block on each side is probably the same paragraph edited: word-diff them.
    const both = Math.min(adds.length, dels.length);
    adds.forEach((text, k) =>
      out.push(blockOf(text, "add", k < both ? dels[k] : undefined)),
    );
    dels.forEach((text, k) =>
      out.push(blockOf(text, "del", k < both ? adds[k] : undefined)),
    );
  };
  let vi = 0;
  let ci = 0;
  for (const [pv, pc] of anchors) {
    gap(vi, pv, ci, pc);
    out.push({ kind: "same", text: v[pv] });
    vi = pv + 1;
    ci = pc + 1;
  }
  gap(vi, v.length, ci, c.length);

  for (const text of version.slice(vEnd)) out.push({ kind: "same", text });
  return out;
}

/** Convenience: note HTML on both sides. */
export function diffHtml(
  versionHtml: string,
  currentHtml: string,
): DiffBlock[] {
  return diffBlocks(htmlToBlocks(versionHtml), htmlToBlocks(currentHtml));
}

/** True when nothing differs. */
export function isUnchanged(blocks: readonly DiffBlock[]): boolean {
  return blocks.every((b) => b.kind === "same");
}
