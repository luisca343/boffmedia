#!/usr/bin/env node
// `pnpm prod:local` — build the two PRODUCTION images and run them on this
// machine, with the same launcher UI as `pnpm dev`.
//
// What it proves that `pnpm dev` cannot: the real standalone builds — `nest
// build` + `pnpm deploy --prod` for the API, Next's standalone output for the
// web — start and serve, with production's NODE_ENV, logging and asset mounts.
// What it does NOT reproduce: the server's volumes and env files. The API gets
// apps/api/.env, the web gets apps/web/.env.production.local, which is also
// the file its build bakes NEXT_PUBLIC_* values from.
//
// `node scripts/dev/prod-local.mjs --help` lists the flags.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { banner, box, brand, c, clock, formatApiLog, formatSlowGroup, parseSlowQuery, rule, seconds, section } from './ui.mjs';
import { gitInfo, onLines } from './proc.mjs';
import { App } from './app.mjs';
import { checkNode, checkPorts, readEnvFile } from './preflight.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const apiDir = path.join(root, 'apps', 'api');
const webDir = path.join(root, 'apps', 'web');
const WEB_ENV_FILE = path.join(webDir, '.env.production.local');

const argv = new Set(process.argv.slice(2));
const flags = {
  api: !argv.has('--web-only'),
  web: !argv.has('--api-only'),
  build: !argv.has('--no-build'),
  discord: argv.has('--discord'),
  verbose: argv.has('--verbose') || argv.has('-v'),
  kill: argv.has('--kill'),
};
if (argv.has('--help') || argv.has('-h')) {
  console.log(`
  ${c.bold('pnpm prod:local')} [flags]   build the production images and run them here

  --no-build      reuse the last local images (boffmedia-api:local, boffmedia-web:local)
  --api-only      only the API image
  --web-only      only the web image
  --discord       let the API log the Discord bot in (off by default)
  --verbose, -v   full docker build output and verbose API logs
  --kill          free busy ports without asking

  Needs Docker Desktop running. The API reads apps/api/.env; the web image is
  BUILT from apps/web/.env.production.local, so NEXT_PUBLIC_* values (the API
  URL included) are whatever that file says.
`);
  process.exit(0);
}

const IMAGES = { api: 'boffmedia-api:local', web: 'boffmedia-web:local' };
const CONTAINERS = { api: 'boffmedia-api-local', web: 'boffmedia-web-local' };

const apiEnvFile = readEnvFile(apiDir, path.join(apiDir, '.env'));
const API_PORT = Number(apiEnvFile.PORT) || 34301;
const SOCKET_PORT = Number(apiEnvFile.SOCKET_PORT) || 34304;
const WEB_PORT = Number(process.env.WEB_PORT) || 3000;

// ── Output ──────────────────────────────────────────────────────────────────
const TAG = {
  dev: brand(0)(' PRD '),
  api: c.rgb(45, 212, 191)(' API '),
  web: c.rgb(167, 139, 250)(' WEB '),
};
let verbose = flags.verbose;
const out = (tag, line) => process.stdout.write(`${c.gray(clock())} ${TAG[tag]}${c.gray('│')} ${line}\n`);
const say = (line) => out('dev', line);

const docker = (args, opts = {}) => spawnSync('docker', args, { encoding: 'utf8', windowsHide: true, ...opts });

// ── Preflight ───────────────────────────────────────────────────────────────
async function preflight() {
  const problems = [];
  if (!checkNode(say)) problems.push('Node version');

  const info = docker(['info', '--format', '{{.ServerVersion}}']);
  const dockerUp = info.status === 0 && info.stdout.trim();
  say(`${dockerUp ? c.green('✔') : c.red('✖')} Docker${dockerUp ? ` ${info.stdout.trim()}` : c.red('  not running — start Docker Desktop and retry')}`);
  if (!dockerUp) problems.push('Docker');

  if (flags.api) {
    const ok = fs.existsSync(path.join(apiDir, '.env'));
    say(`${ok ? c.green('✔') : c.red('✖')} apps/api/.env`);
    if (!ok) problems.push('apps/api/.env');
    const host = apiEnvFile.DB_HOST ?? '';
    if (/^(localhost|127\.0\.0\.1|::1)$/.test(host)) {
      say(`${c.yellow('!')} DB_HOST is ${host}: inside a container that is the container itself — using host.docker.internal instead`);
    }
  }
  if (flags.web) {
    const ok = fs.existsSync(WEB_ENV_FILE);
    say(`${ok ? c.green('✔') : c.red('✖')} apps/web/.env.production.local ${c.gray('(build secret + runtime env)')}`);
    if (!ok) problems.push('apps/web/.env.production.local');
    else {
      const baked = readEnvFile(apiDir, WEB_ENV_FILE).NEXT_PUBLIC_API;
      if (baked) {
        let host = baked;
        try {
          host = new URL(baked).host;
        } catch {
          /* not a URL; show as-is */
        }
        const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
        say(`${local ? c.green('✔') : c.yellow('!')} web build talks to ${c.bold(host)}${local ? '' : c.yellow(' — NOT the local API container (NEXT_PUBLIC_API is baked in at build time)')}`);
      }
    }
  }

  const ports = [
    ...(flags.web ? [[WEB_PORT, 'web']] : []),
    ...(flags.api ? [[API_PORT, 'api'], [SOCKET_PORT, 'api sockets']] : []),
  ];
  problems.push(...(await checkPorts(ports, { say, kill: flags.kill })));
  return problems;
}

// ── Build ───────────────────────────────────────────────────────────────────
const gitSha = (() => {
  const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' });
  const sha = r.status === 0 ? r.stdout.trim() : 'unknown';
  const dirty = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).stdout?.trim();
  return dirty ? `${sha.slice(0, 12)}-dirty` : sha;
})();

/**
 * `docker build --progress=plain`, condensed: one line per step that did real
 * work (with its time), a count of cached steps, and on failure the failing
 * step's own output. --verbose passes everything through.
 */
function buildImage(name, args) {
  return new Promise((resolve) => {
    const started = Date.now();
    const steps = new Map(); // id → { title, lines[] }
    let cached = 0;
    let built = 0;
    let failed = null;
    out(name, `${c.bold('building')} ${IMAGES[name]} ${c.gray(`(commit ${gitSha.slice(0, 12)})`)}`);
    const child = spawn('docker', ['build', '--progress=plain', ...args], {
      cwd: root,
      env: { ...process.env, DOCKER_BUILDKIT: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const onLine = (line) => {
      if (verbose) out(name, c.gray(line));
      const m = /^#(\d+) (.*)$/.exec(line);
      if (!m) return;
      const [, id, rest] = m;
      const step = steps.get(id) ?? { title: '', lines: [] };
      steps.set(id, step);
      if (rest.startsWith('[')) step.title = rest;
      else if (rest === 'CACHED') cached++;
      else if (rest.startsWith('DONE ')) {
        const secs = parseFloat(rest.slice(5));
        if (step.title) {
          built++;
          if (!verbose && secs >= 1) out(name, `  ${c.green('✔')} ${step.title.slice(0, 100)} ${c.gray(`${secs.toFixed(1)}s`)}`);
        }
      } else if (rest.startsWith('ERROR')) {
        failed = { title: step.title, error: rest, lines: step.lines.slice(-30) };
      } else {
        step.lines.push(rest);
      }
    };
    onLines(child.stdout, onLine);
    onLines(child.stderr, onLine);
    child.on('exit', (code) => {
      const took = seconds(Date.now() - started);
      if (code === 0) {
        out(name, `${c.green('●')} built in ${c.bold(took)} ${c.gray(`· ${built} steps ran · ${cached} cached`)}`);
        return resolve(true);
      }
      out(name, c.red(`✖ build failed after ${took}${failed?.title ? ` in ${failed.title}` : ''}`));
      for (const l of failed?.lines ?? []) out(name, c.gray(`    ${l}`));
      if (failed?.error) out(name, c.red(`    ${failed.error}`));
      resolve(false);
    });
  });
}

const buildArgs = {
  api: () => ['-f', 'apps/api/Dockerfile', '-t', IMAGES.api, '--build-arg', `GIT_SHA=${gitSha}`, '--build-arg', 'IMAGE_TAG=local', '.'],
  web: () => [
    '-f', 'apps/web/Dockerfile', '-t', IMAGES.web,
    '--secret', `id=web_env,src=${WEB_ENV_FILE}`,
    // Same role as the workflow's hash: a changed env file must rebuild the bundle.
    '--build-arg', `WEB_CONFIG_HASH=${crypto.createHash('sha256').update(fs.readFileSync(WEB_ENV_FILE)).digest('hex')}`,
    '--build-arg', `GIT_SHA=${gitSha}`, '--build-arg', 'IMAGE_TAG=local',
    '.',
  ],
};

// ── Run ─────────────────────────────────────────────────────────────────────
// Bind mounts use --mount, not -v: a Windows path's drive colon breaks -v's
// src:dst:opts syntax. Junctions (apps/*/public) are resolved to their target.
function bind(src, dst, readonly = true) {
  if (!fs.existsSync(src)) return [];
  return ['--mount', `type=bind,src=${fs.realpathSync(src)},dst=${dst}${readonly ? ',readonly' : ''}`];
}

const stopContainer = (name) =>
  new Promise((resolve) => {
    const p = spawn('docker', ['rm', '-f', name], { stdio: 'ignore', windowsHide: true });
    p.on('exit', resolve);
    p.on('error', resolve);
  });

const slowGroups = new Map();
let slowTimer;
function apiLine(line) {
  if (line.startsWith('{')) {
    let j;
    try {
      j = JSON.parse(line);
    } catch {
      /* text */
    }
    if (j) {
      if (typeof j.msg === 'string') api.lastLine = j.msg;
      const slow = typeof j.msg === 'string' && parseSlowQuery(j.msg);
      if (slow) {
        const key = `${slow.op}|${slow.sql}`;
        if (!slowGroups.has(key)) slowGroups.set(key, []);
        slowGroups.get(key).push(slow);
        clearTimeout(slowTimer);
        slowTimer = setTimeout(() => {
          for (const g of slowGroups.values()) out('api', formatSlowGroup(g, { verbose }));
          slowGroups.clear();
        }, 400);
        return;
      }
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
  readyPattern: /Boot complete in|Nest application successfully started/,
  out,
  onReady: () => onAppReady(),
  restartKey: 'r',
  autoRestart: false, // a production container that crashes should be looked at
  silentBootHint: 'no output yet — Nest holds its logs until every module has initialised',
  async start() {
    await stopContainer(CONTAINERS.api);
    // Values are handed to `docker run` through ITS environment (`-e KEY` with
    // no value), never on the command line, and parsed by dotenv: docker's own
    // --env-file keeps quotes literally, which breaks any quoted value.
    const env = { ...apiEnvFile, NODE_ENV: 'production' };
    if (/^(localhost|127\.0\.0\.1|::1)$/.test(env.DB_HOST ?? '')) env.DB_HOST = 'host.docker.internal';
    if (!flags.discord) env.DISCORD_BOT_ENABLED = 'false';
    const keyFile = fs.readdirSync(apiDir).find((f) => /^boffmedia-[0-9a-f]+\.json$/.test(f));
    return {
      command: 'docker',
      args: [
        'run', '--rm', '--name', CONTAINERS.api,
        '-p', `${API_PORT}:${API_PORT}`, '-p', `${SOCKET_PORT}:${SOCKET_PORT}`,
        '--add-host', 'host.docker.internal:host-gateway',
        ...Object.keys(env).flatMap((k) => ['-e', k]),
        ...bind(path.join(apiDir, 'public'), '/app/public'),
        ...bind(path.join(apiDir, 'var', 'uploads'), '/app/var/uploads', false),
        ...bind(path.join(apiDir, 'laboon'), '/app/laboon', false),
        ...(keyFile ? bind(path.join(apiDir, keyFile), `/app/${keyFile}`) : []),
        IMAGES.api,
      ],
      env,
      onLine: apiLine,
      onStop: () => stopContainer(CONTAINERS.api),
    };
  },
});

const web = new App({
  name: 'web',
  port: WEB_PORT,
  readyPattern: /ready in|Ready in/,
  out,
  onReady: () => onAppReady(),
  restartKey: 'w',
  autoRestart: false,
  async start() {
    await stopContainer(CONTAINERS.web);
    return {
      command: 'docker',
      args: [
        'run', '--rm', '--name', CONTAINERS.web,
        '-p', `${WEB_PORT}:3000`,
        // Same mounts as deploy.sh's web branch, pointed at this checkout.
        ...bind(path.join(webDir, 'public'), '/app/apps/web/public'),
        ...bind(path.join(webDir, 'public'), '/app/public'),
        ...bind(WEB_ENV_FILE, '/app/apps/web/.env.local'),
        IMAGES.web,
      ],
      env: {},
      onLine: (line) => {
        if (!line.trim()) return;
        web.lastLine = line.trim();
        out('web', line);
      },
      onStop: () => stopContainer(CONTAINERS.web),
    };
  },
});

// ── Status, keys, lifecycle ─────────────────────────────────────────────────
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
  return box(
    [
      ...(flags.web ? [row(web, 'WEB')] : []),
      ...(flags.api ? [row(api, 'API')] : []),
      detail('images', c.dim(apps.map((a) => IMAGES[a.name]).join(' · '))),
      detail('commit', c.dim(gitSha.slice(0, 18))),
      detail('mode', c.dim(`production containers · discord ${flags.discord ? 'on' : 'off'}`)),
    ],
    { title: `${c.bold(brand(0)('BOFFMEDIA'))} ${c.gray('·')} ${c.bold('local prod')}` },
  );
}
const key = (k, label) => `${c.bold(brand(0)(k))} ${c.dim(label)}`;
const KEYS = [
  key('r', 'restart api'),
  key('w', 'restart web'),
  key('v', 'verbose'),
  key('s', 'status'),
  key('o', 'open web'),
  key('q', 'quit (removes the containers)'),
].join(c.gray('  ·  '));

function onAppReady() {
  if (summaryShown || !apps.every((a) => a.state === 'ready')) return;
  summaryShown = true;
  process.stdout.write(`${section(`all up in ${seconds(Date.now() - startedAt)}`)}\n\n${statusBox()}\n\n  ${KEYS}\n\n`);
}

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (process.stdin.isTTY) process.stdin.setRawMode(false);
  say('stopping containers…');
  await Promise.all(apps.map((a) => a.stop()));
  say(`bye — session lasted ${seconds(Date.now() - startedAt)}`);
  process.stdout.write(`  ${rule(40)}\n`);
  process.exit(code);
}
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());

function bindKeys() {
  if (!process.stdin.isTTY) return;
  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on('keypress', (_s, key) => {
    if (!key) return;
    if ((key.ctrl && key.name === 'c') || key.name === 'q') return shutdown();
    if (key.name === 'r' && flags.api) api.run('restarting the container (r)');
    if (key.name === 'w' && flags.web) web.run('restarting the container (w)');
    if (key.name === 'v') {
      verbose = !verbose;
      say(`verbose logs ${verbose ? c.green('on') : c.gray('off')}`);
    }
    if (key.name === 's') process.stdout.write(`\n${statusBox()}\n\n`);
    if (key.name === 'o' && flags.web) {
      const [cmd, args] =
        process.platform === 'win32' ? ['cmd', ['/c', 'start', '', `http://localhost:${WEB_PORT}`]] : ['open', [`http://localhost:${WEB_PORT}`]];
      spawn(cmd, args, { stdio: 'ignore', detached: true }).unref();
    }
  });
}

async function main() {
  const git = gitInfo(root);
  process.stdout.write(
    banner({
      subtitle: ['local prod', flags.web && `web :${WEB_PORT}`, flags.api && `api :${API_PORT}`].filter(Boolean).join('  ·  '),
      meta: [git.branch && `${git.branch} @ ${git.short}${git.dirty ? '*' : ''}`, `node ${process.versions.node}`, !flags.build && 'no build']
        .filter(Boolean)
        .join('  ·  '),
    }),
  );
  process.stdout.write(section('preflight') + '\n');
  const problems = await preflight();
  if (problems.length) {
    say(c.red(`can't start: ${problems.join(', ')}`));
    process.exit(1);
  }

  if (flags.build) {
    process.stdout.write(section('building images') + '\n');
    // One at a time: two parallel builds fight over the same disk and CPU and
    // finish later than two sequential ones.
    for (const a of apps) {
      if (!(await buildImage(a.name, buildArgs[a.name]()))) return shutdown(1);
    }
    process.stdout.write('\n');
  } else {
    for (const a of apps) {
      if (docker(['image', 'inspect', IMAGES[a.name]]).status !== 0) {
        say(c.red(`${IMAGES[a.name]} does not exist yet — run without --no-build once`));
        return shutdown(1);
      }
    }
  }

  process.stdout.write(section('starting containers') + '\n');
  bindKeys();
  for (const a of apps) a.run();
  if (!process.stdin.isTTY) say(c.dim('stdin is not a terminal — keyboard shortcuts are off; Ctrl+C to stop'));
}

main().catch((err) => {
  say(c.red(err?.stack ?? String(err)));
  shutdown(1);
});
