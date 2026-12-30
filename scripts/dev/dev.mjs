#!/usr/bin/env node
// Boffmedia dev launcher: `pnpm dev` (or `pnpm dev:win`, same thing).
//
// Runs the web app (Next) and the API (Nest) together, with:
//   - a preflight that catches the usual reasons a boot hangs or dies
//     (old Node, missing .env, a port still held by a previous run, DB down);
//   - a transpile-only API build (api-build.mjs) instead of `nest start
//     --watch`, which type-checked the whole API on every boot (274 s, 2.5 GB);
//   - compact, colour-coded logs, with a full JSON log file per session;
//   - ready timings, a watchdog for stalled boots, crash recovery, and keys.
//
// `node scripts/dev/dev.mjs --help` lists the flags.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { banner, box, brand, c, clock, formatApiLog, formatSlowGroup, parseSlowQuery, rule, seconds, section } from './ui.mjs';
import { canConnect, gitInfo } from './proc.mjs';
import { createApiBuilder } from './api-build.mjs';
import { App } from './app.mjs';
import { startWingullTunnel } from './wingull-tunnel.mjs';
import { startMariaDbTunnel } from './db-tunnel.mjs';
import { checkNode, checkPorts, readEnvFile } from './preflight.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const apiDir = path.join(root, 'apps', 'api');
const webDir = path.join(root, 'apps', 'web');

// ── Flags ───────────────────────────────────────────────────────────────────
const argv = new Set(process.argv.slice(2));
const flags = {
  api: !argv.has('--web-only'),
  web: !argv.has('--api-only'),
  discord: argv.has('--discord'),
  typed: argv.has('--typed'),
  lowMemory: argv.has('--low-memory'),
  verbose: argv.has('--verbose') || argv.has('-v'),
  kill: argv.has('--kill'),
};
if (argv.has('--help') || argv.has('-h')) {
  console.log(`
  ${c.bold('pnpm dev')} [flags]        ${c.dim('(pnpm dev:win is the same command)')}

  --api-only      start only the API
  --web-only      start only the web app
  --discord       let the API log the Discord bot in (off by default in dev)
  --typed         run the API through \`nest start --watch\` (full tsc). Slow,
                  but its OpenAPI matches production exactly: use it before
                  \`pnpm generate:shared\`
  --low-memory    have Turbopack free cached data from RAM after saving to disk
  --verbose, -v   start with verbose logs (toggle any time with v)
  --kill          free busy ports without asking
`);
  process.exit(0);
}

// ── Env (only the keys the launcher needs) ──────────────────────────────────
// Nothing here is printed except the ports and DB host:port.
const apiEnv = { ...readEnvFile(apiDir, path.join(apiDir, '.env')), ...process.env };
const API_PORT = Number(apiEnv.PORT) || 34301;
const SOCKET_PORT = Number(apiEnv.SOCKET_PORT) || 34304;
const WEB_PORT = Number(process.env.WEB_PORT) || 3000;
const databaseTunnel = new AbortController();

// ── Output ──────────────────────────────────────────────────────────────────
const TAG = {
  dev: brand(0)(' DEV '),
  api: c.rgb(45, 212, 191)(' API '),
  web: c.rgb(167, 139, 250)(' WEB '),
};
let verbose = flags.verbose;
function out(tag, line) {
  process.stdout.write(`${c.gray(clock())} ${TAG[tag]}${c.gray('│')} ${line}\n`);
}
const say = (line) => out('dev', line);

// ── Preflight ───────────────────────────────────────────────────────────────
async function preflight() {
  const problems = [];
  if (!checkNode(say)) problems.push('Node version');

  if (flags.api) {
    const hasEnv = fs.existsSync(path.join(apiDir, '.env'));
    say(`${hasEnv ? c.green('✔') : c.red('✖')} apps/api/.env${hasEnv ? '' : c.red('  missing — copy apps/api/.env.example')}`);
    if (!hasEnv) problems.push('apps/api/.env');
  }
  if (flags.web) {
    const webEnv = ['.env.development.local', '.env.local', '.env'].find((f) => fs.existsSync(path.join(webDir, f)));
    say(`${webEnv ? c.green('✔') : c.yellow('!')} apps/web/${webEnv ?? '.env.development.local'}${webEnv ? '' : c.yellow('  missing — see apps/web/.env.example')}`);
  }

  const ports = [
    ...(flags.web ? [[WEB_PORT, 'web']] : []),
    ...(flags.api ? [[API_PORT, 'api'], [SOCKET_PORT, 'api sockets']] : []),
  ];
  problems.push(...(await checkPorts(ports, { say, kill: flags.kill })));

  if (flags.api && apiEnv.DEV_DB_SSH_HOST && !problems.length) {
    try {
      const mode = await startMariaDbTunnel({
        sshHost: apiEnv.DEV_DB_SSH_HOST,
        host: apiEnv.DB_HOST,
        port: Number(apiEnv.DB_PORT),
        signal: databaseTunnel.signal,
        onDisconnect: () => say(c.red('database SSH tunnel stopped — restart pnpm dev to reconnect')),
      });
      say(c.green('✔') + ' database SSH tunnel ' + mode + ' at 127.0.0.1:' + apiEnv.DB_PORT);
    } catch (error) {
      if (!databaseTunnel.signal.aborted) say(c.red('database SSH tunnel: ' + error.message));
      problems.push('database SSH tunnel');
    }
  } else if (flags.api && apiEnv.DB_HOST && !problems.length) {
    const dbPort = Number(apiEnv.DB_PORT) || 3306;
    const up = await canConnect(dbPort, apiEnv.DB_HOST, 3000);
    say(`${up ? c.green('✔') : c.yellow('!')} database ${apiEnv.DB_HOST}:${dbPort}${up ? '' : c.yellow('  not reachable — the API will fail its first query')}`);
  }
  if (flags.api && apiEnv.DEV_WINGULL_CONTAINER && !problems.length) {
    try {
      await startWingullTunnel(apiEnv, databaseTunnel.signal);
      say(c.green('OK') + ' Wingull development tunnel at 127.0.0.1:14370');
    } catch (error) {
      say(c.red('Wingull tunnel: ' + error.message));
      problems.push('Wingull tunnel');
    }
  }
  return problems;
}

// ── API ─────────────────────────────────────────────────────────────────────
const pad2 = (n) => String(n).padStart(2, '0');
const now = new Date();
const sessionStamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
const sessionLog = path.join('logs', `dev-${sessionStamp}.log`);
const KEEP_LOGS = 5;

function pruneLogs() {
  const dir = path.join(apiDir, 'logs');
  if (!fs.existsSync(dir)) return;
  const sessions = fs
    .readdirSync(dir)
    .filter((f) => /^dev-\d{8}-\d{6}\.log$/.test(f))
    .sort()
    .reverse();
  for (const f of sessions.slice(KEEP_LOGS - 1)) fs.rmSync(path.join(dir, f), { force: true });
}

let builder;
let blockedBySyntax = false;

// Slow-query warnings arrive in bursts: scheduled jobs fire together on the
// minute, queue for the same pool connections and all finish at once. Lines
// with the same SQL inside a short window are folded into one "×N" line.
const slowGroups = new Map();
let slowTimer;
function flushSlow() {
  for (const group of slowGroups.values()) out('api', formatSlowGroup(group, { verbose }));
  slowGroups.clear();
}
function queueSlow(q) {
  const key = `${q.op}|${q.sql}`;
  if (!slowGroups.has(key)) slowGroups.set(key, []);
  slowGroups.get(key).push(q);
  clearTimeout(slowTimer);
  slowTimer = setTimeout(flushSlow, 400);
}

function apiLine(line) {
  if (line.startsWith('{')) {
    let j;
    try {
      j = JSON.parse(line);
    } catch {
      /* fall through as text */
    }
    if (j) {
      if (typeof j.msg === 'string') api.lastLine = j.msg;
      const slow = typeof j.msg === 'string' && parseSlowQuery(j.msg);
      if (slow) return queueSlow(slow);
      const text = formatApiLog(j, { verbose });
      if (text) out('api', text);
      return;
    }
  }
  if (line.trim()) {
    api.lastLine = line.trim();
    out('api', line);
  }
}

const api = new App({
  name: 'api',
  port: API_PORT,
  out,
  onReady: () => onAppReady(),
  restartKey: 'r',
  silentBootHint: 'no output yet — Nest holds its logs until every module has initialised',
  readyPattern: /Nest application successfully started/,
  async start() {
    const env = {
      DEV_LOG_FORMAT: 'json',
      DEV_LOG_FILE: sessionLog,
      ...(flags.discord ? {} : { DISCORD_BOT_ENABLED: 'false' }),
    };
    if (flags.typed) {
      const nest = createRequire(path.join(apiDir, 'package.json')).resolve('@nestjs/cli/bin/nest.js');
      return {
        cwd: apiDir,
        args: [nest, 'start', '--watch', '--preserveWatchOutput'],
        env: { ...env, NODE_OPTIONS: '--max-old-space-size=6144' },
        onLine: apiLine,
      };
    }
    const result = builder.build();
    if (result.emitted) {
      out('api', c.dim(`transpiled ${result.emitted}/${result.total} files in ${seconds(result.ms)}${result.emitted === result.total ? ' (first run fills the cache; later boots reuse it)' : ''}`));
    }
    if (result.errors.length) {
      blockedBySyntax = true;
      for (const e of result.errors) out('api', c.red(path.relative(root, e)));
      out('api', c.yellow('syntax errors — not booting. Save a fix and it starts by itself.'));
      return null;
    }
    blockedBySyntax = false;
    const spec = builder.childSpec();
    return {
      cwd: apiDir,
      args: spec.args,
      env: { ...env, ...spec.env, NODE_OPTIONS: '--max-old-space-size=2560' },
      onLine: apiLine,
    };
  },
});

// ── Web ─────────────────────────────────────────────────────────────────────
const web = new App({
  name: 'web',
  port: WEB_PORT,
  out,
  onReady: () => onAppReady(),
  restartKey: 'w',
  readyPattern: /Ready in/,
  async start() {
    const next = createRequire(path.join(webDir, 'package.json')).resolve('next/dist/bin/next');
    return {
      cwd: webDir,
      args: [next, 'dev', '-p', String(WEB_PORT)],
      env: flags.lowMemory ? { BOFFMEDIA_DEV_LOW_MEMORY: '1' } : {},
      onLine: (line) => {
        if (!line.trim()) return;
        web.lastLine = line.trim();
        out('web', line);
      },
    };
  },
});

// ── Status ──────────────────────────────────────────────────────────────────
const apps = [...(flags.web ? [web] : []), ...(flags.api ? [api] : [])];
const startedAt = Date.now();
let summaryShown = false;

function statusBox() {
  const row = (app, label) => {
    const dot = { ready: c.green('●'), booting: c.yellow('◌'), crashed: c.red('✖'), stopped: c.gray('○') }[app.state];
    const when = app.state === 'ready' ? `ready in ${seconds(app.readyMs)}`.padEnd(15) : app.state.padEnd(15);
    return `${dot} ${c.bold(label.padEnd(5))} ${when} ${c.cyan(`http://localhost:${app.port}`)}`;
  };
  const detail = (label, value) => `        ${c.dim(label.padEnd(15))} ${value}`;
  const lines = [];
  if (flags.web) lines.push(row(web, 'WEB'));
  if (flags.api) {
    lines.push(row(api, 'API'));
    lines.push(detail('docs', c.cyan(`http://localhost:${API_PORT}/reference`)));
    lines.push(detail('log file', c.dim(path.join('apps/api', sessionLog).replace(/\\/g, '/'))));
    lines.push(detail('mode', c.dim(`${flags.typed ? 'typed (nest + tsc)' : 'transpile-only'} · discord ${flags.discord ? 'on' : 'off'}`)));
  }
  return box(lines, { title: `${c.bold(brand(0)('BOFFMEDIA'))} ${c.gray('·')} ${c.bold('dev')}` });
}

// Key caps in the brand red, labels dim: the eye finds the letter first.
const key = (k, label) => `${c.bold(brand(0)(k))} ${c.dim(label)}`;
const KEYS = [
  key('r', 'restart api'),
  key('w', 'restart web'),
  key('v', 'verbose'),
  key('s', 'status'),
  key('o', 'open web'),
  key('c', 'clear'),
  key('q', 'quit'),
].join(c.gray('  ·  '));

function onAppReady() {
  if (summaryShown || !apps.every((a) => a.state === 'ready')) return;
  summaryShown = true;
  process.stdout.write(`${section(`all up in ${seconds(Date.now() - startedAt)}`)}\n\n${statusBox()}\n\n  ${KEYS}\n\n`);
}

// ── Keys ────────────────────────────────────────────────────────────────────
function openUrl(url) {
  const [cmd, args] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).unref();
}

function bindKeys() {
  if (!process.stdin.isTTY) return;
  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on('keypress', (_s, key) => {
    if (!key) return;
    if ((key.ctrl && key.name === 'c') || key.name === 'q') return shutdown();
    switch (key.name) {
      case 'r':
        if (flags.api) api.run('restarting (r)');
        break;
      case 'w':
        if (flags.web) web.run('restarting (w)');
        break;
      case 'v':
        verbose = !verbose;
        say(`verbose logs ${verbose ? c.green('on') : c.gray('off')}`);
        break;
      case 's':
        process.stdout.write(`\n${statusBox()}\n\n`);
        break;
      case 'o':
        if (flags.web) openUrl(`http://localhost:${WEB_PORT}`);
        break;
      case 'c':
        process.stdout.write('\x1b[2J\x1b[3J\x1b[H');
        process.stdout.write(`\n${statusBox()}\n\n  ${KEYS}\n\n`);
        break;
      case 'h':
        say(KEYS);
        break;
    }
  });
}

// ── Lifecycle ───────────────────────────────────────────────────────────────
let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  if (process.stdin.isTTY) process.stdin.setRawMode(false);
  say('stopping…');
  stopWatching?.();
  await Promise.all(apps.map((a) => a.stop()));
  databaseTunnel.abort();
  say(`bye — session lasted ${seconds(Date.now() - startedAt)}`);
  process.stdout.write(`  ${rule(40)}\n`);
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('SIGHUP', shutdown);

let stopWatching;

async function main() {
  const subtitle = ['dev launcher', flags.web && `web :${WEB_PORT}`, flags.api && `api :${API_PORT}`]
    .filter(Boolean)
    .join('  ·  ');
  const git = gitInfo(root);
  const meta = [
    git.branch && `${git.branch} @ ${git.short}${git.dirty ? '*' : ''}`,
    `node ${process.versions.node}`,
    flags.typed && 'typed',
    flags.discord && 'discord on',
  ]
    .filter(Boolean)
    .join('  ·  ');
  process.stdout.write(banner({ subtitle, meta }));
  process.stdout.write(section('preflight') + '\n');

  const problems = await preflight();
  if (shuttingDown) return;
  if (problems.length) {
    databaseTunnel.abort();
    say(c.red(`can't start: ${problems.join(', ')}`));
    process.exit(1);
  }
  process.stdout.write(section('starting') + '\n');

  if (flags.api) {
    pruneLogs();
    if (!flags.typed) {
      builder = createApiBuilder({ apiDir });
      stopWatching = builder.watch(({ files, errors, ms }) => {
        const names = files.map((f) => path.basename(f)).slice(0, 3).join(', ') + (files.length > 3 ? ` +${files.length - 3}` : '');
        if (errors.length) {
          for (const e of errors) out('api', c.red(path.relative(root, e)));
          out('api', c.yellow('syntax errors — keeping the running server until they are fixed'));
          return;
        }
        api.run(`↻ ${names} changed (${ms}ms) — restarting`);
      });
    }
  }

  bindKeys();
  // Web first: Next's first compile is the longer pole, so it overlaps the API boot.
  if (flags.web) web.run();
  if (flags.api) api.run();
  if (!blockedBySyntax && !process.stdin.isTTY) say(c.dim('stdin is not a terminal — keyboard shortcuts are off; Ctrl+C to stop'));
}

main().catch((err) => {
  say(c.red(err?.stack ?? String(err)));
  shutdown();
});
