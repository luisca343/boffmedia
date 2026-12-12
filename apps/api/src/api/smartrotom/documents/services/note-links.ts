/**
 * Wiki links in a note body: `<a class="wikilink" data-title="…">`.
 * Pure: no I/O, no DOM library.
 */
import { decodeEntities } from './note-snippet';

const ANCHOR = /<a\b[^>]*>/gi;
const CLASS_ATTR = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
const TITLE_ATTR = /\bdata-title\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

/** Distinct wiki titles of a note, in order of first appearance. */
export function extractWikiTitles(html: string | null | undefined): string[] {
  if (!html) return [];
  const seen = new Set<string>();
  const titles: string[] = [];
  for (const [tag] of html.matchAll(ANCHOR)) {
    const cls = CLASS_ATTR.exec(tag);
    const classes = (cls?.[1] ?? cls?.[2] ?? '').split(/\s+/);
    if (!classes.includes('wikilink')) continue;
    const attr = TITLE_ATTR.exec(tag);
    if (!attr) continue;
    const title = decodeEntities(attr[1] ?? attr[2] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!title) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    titles.push(title);
  }
  return titles;
}
