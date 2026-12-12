/**
 * List-row preview of a note, derived at read time from the first 1200
 * characters of its HTML. Pure: no I/O, no DOM library.
 */

const SNIPPET_MAX = 140;

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, body: string) => {
      if (body[0] === '#') {
        const code =
          body[1] === 'x' || body[1] === 'X'
            ? parseInt(body.slice(2), 16)
            : parseInt(body.slice(1), 10);
        if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return ' ';
        return String.fromCodePoint(code);
      }
      return NAMED_ENTITIES[body.toLowerCase()] ?? match;
    },
  );
}

/** Tags -> text. Block and cell boundaries become spaces so words do not fuse. */
export function toPlainText(html: string): string {
  const withoutImages = html
    .replace(/<img\b[^>]*>?/gi, ' ')
    // A tag cut in half by the 1200-char head has no closing '>'.
    .replace(/<[^>]*$/, ' ');
  const spaced = withoutImages.replace(
    /<\/?(?:p|div|h[1-6]|li|ul|ol|tr|td|th|table|thead|tbody|blockquote|pre|figure|figcaption|br|hr)\b[^>]*>/gi,
    ' ',
  );
  const stripped = spaced.replace(/<[^>]*>/g, '');
  return decodeEntities(stripped).replace(/\s+/g, ' ').trim();
}

function cutOnWord(text: string): string {
  if (text.length <= SNIPPET_MAX) return text;
  const head = text.slice(0, SNIPPET_MAX);
  const lastSpace = head.lastIndexOf(' ');
  const cut = lastSpace > 0 ? head.slice(0, lastSpace) : head;
  return `${cut.replace(/[\s.,;:!?-]+$/, '')}…`;
}

export function toSnippet(
  html: string | null | undefined,
  title: string,
): string {
  if (!html) return '';

  let body = html.trimStart();
  const heading = /^<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/i.exec(body);
  if (heading) {
    const headingText = toPlainText(heading[2]).toLowerCase();
    if (
      headingText === (title ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
    ) {
      body = body.slice(heading[0].length);
    }
  }

  return cutOnWord(toPlainText(body));
}
