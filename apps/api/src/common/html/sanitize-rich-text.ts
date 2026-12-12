import sanitizeHtml from 'sanitize-html';

/**
 * The write-side half of the rich-text XSS gate.
 *
 * CKEditor is an editor, not a sanitizer. The build the web app ships
 * (`apps/web/src/ckeditor5/src/ckeditor.ts`) enables `SourceEditing`,
 * `HtmlEmbed` and `GeneralHtmlSupport`, so anyone who can reach the newsroom
 * or the notes editor can type a `<script>` and the API used to store it
 * verbatim — `.trim()` was the only thing standing between an author and a
 * stored XSS on every reader of that article.
 *
 * The allowlist below is derived from what that CKEditor build actually
 * emits, not from a generic "safe HTML" list. Its twin is
 * `apps/web/src/lib/sanitizeHtml.ts` — deliberately the same library with the
 * same options, so the two files are diffable line by line. Change one and you
 * must change the other. They are not a shared package: the only thing worth
 * sharing is a list of strings, and a workspace package would have to be
 * registered in `scripts/typecheck-sequential.js` to be type-checked at all.
 *
 * `sanitize-html` is pinned to `~2.13.x` on purpose. From 2.14 it depends on
 * htmlparser2 v9+, which is ESM-only; `nest build` emits CJS and Node 22.6
 * (what this API runs on) cannot `require()` an ES module, so a newer version
 * type-checks, builds, and then throws ERR_REQUIRE_ESM on the first request.
 * Widen the range only after the runtime moves to Node >= 22.12.
 */

/**
 * Tags the enabled plugins produce. The non-obvious ones:
 * - `figure`/`figcaption`  — Image + ImageCaption, Table + TableCaption
 * - `label`/`input`        — TodoList renders one disabled checkbox per item
 * - `colgroup`/`col`       — emitted by the table column-resize downcast
 * - `oembed`               — MediaEmbed's data format (`<figure class="media">`)
 * - `div`                  — the `.callout` blocks NotesEditor's `htmlSupport`
 *                            round-trips, plus CKEditor's page-break markup
 */
const ALLOWED_TAGS = [
  'p',
  'br',
  'hr',
  'span',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'ins',
  'mark',
  'small',
  'sub',
  'sup',
  'code',
  'pre',
  'kbd',
  'blockquote',
  'figure',
  'figcaption',
  'img',
  'a',
  'ul',
  'ol',
  'li',
  'label',
  'input',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'caption',
  'colgroup',
  'col',
  'oembed',
];

/**
 * Inline styles survive because Alignment, FontColor/Size/Family, IndentBlock
 * and ImageResize all write them — dropping `style` would visibly break every
 * existing article. `url(` is refused outright rather than scheme-checked:
 * nothing CKEditor emits needs it, and it is the one CSS construct that can
 * still fetch or execute. Braces and angle brackets are refused so a value can
 * never close the declaration and start a new rule.
 */
const SAFE_CSS_VALUE = [
  /^(?!.*(?:url\s*\(|expression\s*\(|javascript:))[^;{}<>]+$/i,
];

const STYLED_PROPERTIES = [
  'color',
  'background-color',
  'background',
  'font-size',
  'font-family',
  'font-weight',
  'font-style',
  'text-align',
  'text-decoration',
  'text-indent',
  'margin',
  'margin-left',
  'margin-right',
  'margin-top',
  'margin-bottom',
  'padding',
  'padding-left',
  'padding-right',
  'padding-top',
  'padding-bottom',
  'width',
  'height',
  'aspect-ratio',
  'vertical-align',
  'border',
  'border-color',
  'border-style',
  'border-width',
  'border-radius',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'list-style-type',
  'white-space',
];

/**
 * Notas cards (Pokémon and location stamp): `div.nt-card` carrying `data-nt-*`.
 * The attributes are the data; the inner markup is only what a static reader
 * (public page, print, version preview) draws. The `*` rule would let any class
 * and any `data-*` through, so this transform runs first and keeps ONLY the
 * values the card builders in `notas/_utils/cards.ts` can produce: a fixed kind,
 * digits, a short slug, a bounded name. No style, no handler, no URL — the one
 * link is `a.nt-card-link`, held to the Pokédex entry route below.
 * Twin: `apps/web/src/lib/sanitizeHtml.ts` keeps the same block.
 */
const CARD_CLASSES = ['nt-card', 'nt-card-pokemon', 'nt-card-location'];
const CARD_ATTRS: Record<string, { kinds: string[]; test: RegExp }> = {
  'data-nt-dex': { kinds: ['pokemon'], test: /^\d{1,5}$/ },
  'data-nt-form': { kinds: ['pokemon'], test: /^[a-z0-9][a-z0-9_.-]{0,39}$/ },
  'data-nt-name': { kinds: ['pokemon'], test: /^[^<>"\r\n\t]{1,60}$/ },
  'data-nt-x': { kinds: ['location'], test: /^-?\d{1,9}$/ },
  'data-nt-y': { kinds: ['location'], test: /^-?\d{1,9}$/ },
  'data-nt-z': { kinds: ['location'], test: /^-?\d{1,9}$/ },
  'data-nt-dim': { kinds: ['location'], test: /^[a-z0-9_.:/-]{1,64}$/ },
  'data-nt-at': {
    kinds: ['location'],
    test: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,
  },
};
const CARD_LINK_HREF =
  /^\/smartrotom\/pokedex\/entrada\/\d{1,5}\/[a-z0-9][a-z0-9_.-]{0,39}$/;

function cardDiv(attribs: sanitizeHtml.Attributes): sanitizeHtml.Attributes {
  const kind = attribs['data-nt-card'];
  if (kind !== 'pokemon' && kind !== 'location') {
    // Not a card: whatever else the div carries stays, but no data-nt-* does.
    const rest: sanitizeHtml.Attributes = {};
    for (const [k, v] of Object.entries(attribs)) {
      if (!k.startsWith('data-nt-')) rest[k] = v;
    }
    return rest;
  }
  // A card keeps only its classes and its validated data: no style, id or title.
  const out: sanitizeHtml.Attributes = {};
  const classes = (attribs.class ?? '')
    .split(/\s+/)
    .filter((c) => CARD_CLASSES.includes(c));
  if (classes.length) out.class = classes.join(' ');
  out['data-nt-card'] = kind;
  for (const [name, rule] of Object.entries(CARD_ATTRS)) {
    const value = attribs[name];
    if (
      rule.kinds.includes(kind) &&
      value !== undefined &&
      rule.test.test(value)
    ) {
      out[name] = value;
    }
  }
  return out;
}

function cardLink(attribs: sanitizeHtml.Attributes): sanitizeHtml.Attributes {
  if (!/(^|\s)nt-card-link(\s|$)/.test(attribs.class ?? '')) return attribs;
  const out = { ...attribs };
  if (!CARD_LINK_HREF.test(out.href ?? '')) delete out.href;
  return out;
}

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    // `on*` handlers are absent by construction — anything not named here is
    // dropped, so there is no handler list to keep up to date.
    '*': ['class', 'style', 'id', 'dir', 'lang', 'title'],
    a: ['href', 'target', 'rel', 'name', 'data-title'],
    img: ['src', 'alt', 'srcset', 'sizes', 'width', 'height', 'loading'],
    span: ['data-mention'],
    div: [
      'data-kind',
      'data-nt-card',
      'data-nt-dex',
      'data-nt-form',
      'data-nt-name',
      'data-nt-x',
      'data-nt-y',
      'data-nt-z',
      'data-nt-dim',
      'data-nt-at',
    ],
    input: ['type', 'checked', 'disabled', 'value'],
    td: ['colspan', 'rowspan', 'headers'],
    th: ['colspan', 'rowspan', 'headers', 'scope'],
    col: ['span'],
    colgroup: ['span'],
    oembed: ['url'],
  },
  transformTags: {
    div: (tagName, attribs) => ({ tagName, attribs: cardDiv(attribs) }),
    a: (tagName, attribs) => ({ tagName, attribs: cardLink(attribs) }),
  },
  allowedStyles: {
    '*': Object.fromEntries(STYLED_PROPERTIES.map((p) => [p, SAFE_CSS_VALUE])),
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  // Base64UploadAdapter stores pasted images inline as `data:image/...`, so
  // `<img>` needs `data:` — and only `<img>`. `data:text/html` on an `<a>` is
  // an XSS in every browser that still navigates to it.
  allowedSchemesByTag: { img: ['http', 'https', 'data'] },
  allowedSchemesAppliedToAttributes: ['href', 'src', 'srcset', 'url'],
  // A disallowed tag normally keeps its text; these lose theirs with it,
  // otherwise `<script>alert(1)</script>` would come back out as the visible
  // string "alert(1)". `noscript` is the addition to sanitize-html's default.
  nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript'],
};

/**
 * Strip anything the editor cannot legitimately have produced.
 *
 * Returns `''` for empty input rather than throwing: callers pass optional DTO
 * fields straight through, and an absent body is a validation concern, not a
 * sanitizer one.
 */
export function sanitizeRichText(html: string | null | undefined): string {
  if (!html) return '';
  return sanitizeHtml(html, OPTIONS);
}
