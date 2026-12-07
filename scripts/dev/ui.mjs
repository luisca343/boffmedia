// Terminal rendering for the launchers (dev.mjs, prod-local.mjs): colours, the
// logo + wordmark banner, section rules, boxes, and the formatter that turns
// the API's pino JSON into readable lines.
// No runtime dependencies on purpose — this runs before anything else is
// known-good. The logo pixels are baked by build-logo.mjs.
import { LOGO } from './logo-art.mjs';

const forced = process.env.FORCE_COLOR && process.env.FORCE_COLOR !== '0';
const enabled = (process.stdout.isTTY || forced) && !process.env.NO_COLOR;
const truecolor =
  enabled &&
  (/truecolor|24bit/i.test(process.env.COLORTERM ?? '') ||
    !!process.env.WT_SESSION || // Windows Terminal
    process.env.TERM_PROGRAM === 'vscode');

/** xterm-256 cube index for terminals without 24-bit colour. */
const cube = (r, g, b) =>
  16 + 36 * Math.round((r / 255) * 5) + 6 * Math.round((g / 255) * 5) + Math.round((b / 255) * 5);
const fgCode = ([r, g, b]) => (truecolor ? `38;2;${r};${g};${b}` : `38;5;${cube(r, g, b)}`);
const bgCode = ([r, g, b]) => (truecolor ? `48;2;${r};${g};${b}` : `48;5;${cube(r, g, b)}`);

const sgr = (open, close) => (s) => (enabled ? `\x1b[${open}m${s}\x1b[${close}m` : String(s));
export const c = {
  bold: sgr(1, 22),
  dim: sgr(2, 22),
  italic: sgr(3, 23),
  red: sgr(31, 39),
  green: sgr(32, 39),
  yellow: sgr(33, 39),
  blue: sgr(34, 39),
  magenta: sgr(35, 39),
  cyan: sgr(36, 39),
  gray: sgr(90, 39),
  rgb: (r, g, b) => (s) => (enabled ? `\x1b[${fgCode([r, g, b])}m${s}\x1b[39m` : String(s)),
};

// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*m/g;
export const visibleLength = (s) => s.replace(ANSI, '').length;

// ── Brand ───────────────────────────────────────────────────────────────────
// Sampled from the logo itself (build-logo.mjs output): solid red body, warm
// ramp through orange and amber into the yellow base.
export const BRAND = {
  red: [253, 67, 46],
  orange: [253, 123, 51],
  amber: [254, 173, 55],
  yellow: [253, 214, 59],
};
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const shade = (rgb, f) => rgb.map((v) => Math.round(v * f));
/** Brand ramp, t = 0 (red) … 1 (yellow). Red holds for the first half, like the logo. */
export function brandAt(t) {
  if (t <= 0.45) return BRAND.red;
  if (t <= 0.7) return mix(BRAND.red, BRAND.orange, (t - 0.45) / 0.25);
  if (t <= 0.85) return mix(BRAND.orange, BRAND.amber, (t - 0.7) / 0.15);
  return mix(BRAND.amber, BRAND.yellow, (t - 0.85) / 0.15);
}
export const brand = (t) => (s) => c.rgb(...brandAt(t))(s);

// ── Logo ────────────────────────────────────────────────────────────────────
// Half blocks: each cell shows two vertical pixels (▀ = top in the foreground
// colour, bottom in the background colour), so a 24 px logo is 24 × 12 cells
// with square pixels. Without colour it still draws the silhouette.
const parsePx = (hex) => (hex === '------' ? null : [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)));

export function logoRows(size) {
  const px = LOGO[size].map((row) => row.match(/.{6}/g).map(parsePx));
  const rows = [];
  for (let y = 0; y < px.length; y += 2) {
    let line = '';
    for (let x = 0; x < px[y].length; x++) {
      const top = px[y][x];
      const bottom = px[y + 1]?.[x] ?? null;
      if (!top && !bottom) line += ' ';
      else if (!enabled) line += top && bottom ? '█' : top ? '▀' : '▄';
      else if (top && bottom) line += `\x1b[${fgCode(top)};${bgCode(bottom)}m▀\x1b[0m`;
      else if (top) line += `\x1b[${fgCode(top)}m▀\x1b[0m`;
      else line += `\x1b[${fgCode(bottom)}m▄\x1b[0m`;
    }
    rows.push(line);
  }
  return rows;
}

// ── Wordmark ────────────────────────────────────────────────────────────────
// "ANSI Shadow" letterforms, assembled per letter so the columns always line up.
const GLYPHS = {
  B: ['██████╗ ', '██╔══██╗', '██████╔╝', '██╔══██╗', '██████╔╝', '╚═════╝ '],
  O: [' ██████╗ ', '██╔═══██╗', '██║   ██║', '██║   ██║', '╚██████╔╝', ' ╚═════╝ '],
  F: ['███████╗', '██╔════╝', '█████╗  ', '██╔══╝  ', '██║     ', '╚═╝     '],
  M: ['███╗   ███╗', '████╗ ████║', '██╔████╔██║', '██║╚██╔╝██║', '██║ ╚═╝ ██║', '╚═╝     ╚═╝'],
  E: ['███████╗', '██╔════╝', '█████╗  ', '██╔══╝  ', '███████╗', '╚══════╝'],
  D: ['██████╗ ', '██╔══██╗', '██║  ██║', '██║  ██║', '██████╔╝', '╚═════╝ '],
  I: ['██╗', '██║', '██║', '██║', '██║', '╚═╝'],
  A: [' █████╗ ', '██╔══██╗', '███████║', '██╔══██║', '██║  ██║', '╚═╝  ╚═╝'],
};
const WORD = 'BOFFMEDIA';
export const WORDMARK_WIDTH = [...WORD].reduce((n, ch) => n + GLYPHS[ch][0].length, 0);

/**
 * The wordmark, lit like the logo: the same top-to-bottom red → yellow ramp,
 * with the box-drawing "shadow" strokes in a darker shade of their row so the
 * letters read as extruded rather than outlined.
 */
export function wordmarkRows() {
  return Array.from({ length: 6 }, (_, r) => {
    const face = brandAt(r / 5);
    const edge = shade(face, 0.5);
    return [...WORD]
      .map((ch) => GLYPHS[ch][r])
      .join('')
      .replace(/█+/g, (m) => c.rgb(...face)(m))
      .replace(/[╗╔╝╚║═]+/g, (m) => c.rgb(...edge)(m));
  });
}

/** A rule that runs the brand ramp left to right. */
export function rule(width, char = '━') {
  if (!enabled) return char.repeat(width);
  return Array.from({ length: width }, (_, i) => c.rgb(...brandAt(i / Math.max(1, width - 1)))(char)).join('');
}

/** Places `right` beside the logo, vertically centred on it. */
export function besideLogo(size, right) {
  const logo = logoRows(size);
  const top = Math.max(0, Math.floor((logo.length - right.length) / 2));
  return logo.map((l, i) => `  ${l}   ${right[i - top] ?? ''}`).join('\n');
}

/**
 * Logo + wordmark + two info lines, picked to fit the terminal:
 *   ≥ 106 cols  28 px logo beside the full wordmark (24 px from 100)
 *   ≥  60 cols  20 px logo beside a letter-spaced name
 *   narrower    one line
 * Below 24 px the logo loses the notch in its "S", so smaller sizes are not
 * offered; the rule under the banner runs the logo's own red → yellow ramp.
 */
export function banner({ subtitle, meta = '' }) {
  const cols = process.stdout.columns ?? 100;
  const wide = [28, 24].find((size) => cols >= 2 + size + 3 + WORDMARK_WIDTH + 2);
  if (wide) {
    const right = [...wordmarkRows(), '', c.bold(subtitle), c.dim(meta)];
    return `\n${besideLogo(wide, right)}\n\n  ${rule(wide + 3 + WORDMARK_WIDTH)}\n`;
  }
  if (cols >= 60) {
    const name = [...WORD].map((ch, i) => c.bold(brand(i / (WORD.length - 1))(ch))).join(' ');
    const right = [name, '', c.bold(subtitle), c.dim(meta)];
    const width = Math.min(cols - 4, 20 + 3 + Math.max(visibleLength(subtitle), visibleLength(meta), 17));
    return `\n${besideLogo(20, right)}\n\n  ${rule(width)}\n`;
  }
  return `\n  ${c.bold(brand(0)('BOFFMEDIA'))}  ${c.dim(subtitle)}\n  ${rule(Math.max(10, cols - 4))}\n`;
}

/** `━━ preflight ─────────` — a section header in the log stream. */
export function section(title) {
  const cols = Math.min(process.stdout.columns ?? 100, 110);
  const tail = Math.max(4, cols - 8 - title.length);
  return `\n  ${rule(2)} ${c.bold(title)} ${c.gray('─'.repeat(tail))}`;
}

/** Rounded box; with `title`, the title sits in the top border. */
export function box(lines, { color = c.gray, title } = {}) {
  const width = Math.max(...lines.map(visibleLength), title ? visibleLength(title) + 2 : 0);
  const pad = (l) => l + ' '.repeat(width - visibleLength(l));
  const top = title
    ? `${color('╭─')} ${title} ${color('─'.repeat(Math.max(0, width - visibleLength(title) - 1)) + '╮')}`
    : color(`╭${'─'.repeat(width + 2)}╮`);
  return [top, ...lines.map((l) => `${color('│')} ${pad(l)} ${color('│')}`), color(`╰${'─'.repeat(width + 2)}╯`)]
    .map((l) => `  ${l}`)
    .join('\n');
}

export const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;
export const clock = (d = new Date()) => d.toTimeString().slice(0, 8);

// ── API log formatting ──────────────────────────────────────────────────────
const LEVEL = {
  10: c.gray('trace'),
  20: c.gray('debug'),
  30: c.green(' info'),
  40: c.yellow(' warn'),
  50: c.red('error'),
  60: c.red(c.bold('fatal')),
};

// Boot-time chatter: one line per module, route and gateway subscription.
// Hundreds of lines per boot that say nothing a "ready" line does not.
const NOISY_CONTEXTS = new Set([
  'InstanceLoader',
  'RoutesResolver',
  'RouterExplorer',
  'WebSocketsController',
  'NestFactory',
  'NestApplication',
  // Per-request "[REQUEST] …" / "[SUCCESS] …" pair; the access line below
  // already says the same thing in one line.
  'ResponseInterceptor',
]);

function statusColor(code) {
  if (code >= 500) return c.red;
  if (code >= 400) return c.yellow;
  if (code >= 300) return c.cyan;
  return c.green;
}

/**
 * `slow query 8610.1ms [select] select … from `boffmedia_outbox` …` →
 * `{ ms, op, table, sql }`, or null for any other message.
 */
export function parseSlowQuery(msg) {
  const m = /^slow query ([\d.]+)ms \[(\w+)\] (.*)$/s.exec(msg);
  if (!m) return null;
  const sql = m[3];
  const table = /\b(?:from|update|into|join)\s+`?([\w.]+)`?/i.exec(sql)?.[1] ?? '?';
  return { ms: Number(m[1]), op: m[2], table, sql };
}

/** One display line for a group of identical slow queries. */
export function formatSlowGroup(group, { verbose }) {
  const ms = Math.max(...group.map((q) => q.ms));
  const count = group.length > 1 ? c.bold(` ×${group.length}`) : '';
  const head = `${LEVEL[40]} ${c.magenta('[DbMetrics]')} slow ${c.yellow(seconds(ms))} · ${group[0].op} ${c.bold(group[0].table)}${count}`;
  return verbose ? `${head}\n${c.gray(`        ${group[0].sql}`)}` : head;
}

/**
 * One pino JSON object → one display line, or null to hide it.
 * Compact (default): access lines, info from app code, every warn/error.
 * Verbose: everything, plus error stacks.
 */
export function formatApiLog(j, { verbose }) {
  const level = j.level ?? 30;
  const msg = typeof j.msg === 'string' ? j.msg : '';

  if ((msg === 'request completed' || msg === 'request errored') && j.req) {
    const status = j.res?.statusCode ?? 0;
    if (!verbose && j.req.method === 'OPTIONS') return null;
    const ms = j.responseTime ?? 0;
    const time = ms >= 1000 ? c.yellow(`${ms}ms`) : c.gray(`${ms}ms`);
    const method = c.bold(j.req.method.padEnd(6));
    const err = j.err?.message ? `  ${c.red(j.err.message)}` : '';
    return `${method} ${j.req.url} ${statusColor(status)(status)} ${time}${err}`;
  }

  if (!verbose) {
    if (level < 30) return null;
    if (level < 40 && NOISY_CONTEXTS.has(j.context)) return null;
    if (level < 40 && / subscribed to the /.test(msg)) return null;
  }

  // Nest passes a string context; `logger.error(msg, details)` passes an object.
  const ctx = typeof j.context === 'string' ? c.magenta(`[${j.context}] `) : '';
  let line = `${LEVEL[level] ?? level} ${ctx}${msg}`;
  if (j.context && typeof j.context === 'object') line += ' ' + c.gray(JSON.stringify(j.context).slice(0, 200));
  if (j.err?.message && !msg.includes(j.err.message)) line += `  ${c.red(j.err.message)}`;
  if (level >= 50 && j.err?.stack) {
    const frames = j.err.stack
      .split('\n')
      .slice(1)
      .filter((f) => verbose || !f.includes('node_modules'))
      .slice(0, verbose ? 20 : 4);
    if (frames.length) line += '\n' + frames.map((f) => c.gray(`        ${f.trim()}`)).join('\n');
  }
  return line;
}
