import { readFileSync } from 'fs';
import { join } from 'path';
import type { INestApplication } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import type { Logger } from 'nestjs-pino';
import { env } from '@/config/env';
import { isDiscordBotEnabled } from '@/discord/_main/discord.config';

/**
 * Where a boot spends its time, and what the process came up with.
 *
 * Nest buffers every log line until the module graph has initialised, so a
 * slow or stuck boot used to be silent: nothing in `docker logs` said whether
 * it was loading modules, running onModuleInit hooks or building the OpenAPI
 * document. main.ts marks each phase; reportBoot() logs them once, as ONE
 * structured line (production stdout stays strictly JSON), plus a framed
 * summary when a human is watching a real terminal (`docker run -it`).
 */
const marks: Array<[phase: string, at: number]> = [];

/** Record the end of a boot phase. Times are ms since the process started. */
export function markBoot(phase: string): void {
  marks.push([phase, performance.now()]);
}

function phases(): Record<string, number> {
  const out: Record<string, number> = {};
  let prev = 0;
  for (const [phase, at] of marks) {
    out[phase] = Math.round(at - prev);
    prev = at;
  }
  return out;
}

function scheduledJobs(app: INestApplication) {
  try {
    const registry = app.get(SchedulerRegistry);
    return {
      cron: registry.getCronJobs().size,
      intervals: registry.getIntervals().length,
      timeouts: registry.getTimeouts().length,
    };
  } catch {
    return undefined;
  }
}

function packageVersion(): string | undefined {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'))
      .version;
  } catch {
    return undefined;
  }
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

export function reportBoot(
  app: INestApplication,
  logger: Logger,
  port: number | string,
): void {
  // Nest runs every onModuleInit/onApplicationBootstrap hook inside listen(),
  // so this last phase is the app's own init work plus binding the port.
  markBoot('hooks+listen');
  // ConfigService hands back the raw env string.
  const httpPort = Number(port);
  const totalMs = Math.round(performance.now());
  const jobs = scheduledJobs(app);
  const boot = {
    totalMs,
    phasesMs: phases(),
    commit: process.env.BOFFMEDIA_COMMIT?.slice(0, 12) ?? 'dev',
    image: process.env.BOFFMEDIA_IMAGE_TAG,
    version: packageVersion(),
    node: process.versions.node,
    env: env.NODE_ENV,
    pid: process.pid,
    ports: { http: httpPort, sockets: env.SOCKET_PORT },
    rssMb: Math.round(process.memoryUsage().rss / 1e6),
    features: {
      discordBot: isDiscordBotEnabled(),
      sentry: Boolean(env.SENTRY_DSN),
      packSigning: Boolean(env.PACK_SIGNING_PRIVATE_KEY),
    },
    jobs,
  };

  const phaseText = Object.entries(boot.phasesMs)
    .map(([k, v]) => `${k} ${secs(v)}`)
    .join(' · ');
  // `msg` inside the object, not as a second argument: nestjs-pino reads a
  // trailing string as the log CONTEXT, and the message would be lost.
  // deploy.sh greps "Boot complete in" out of `docker logs`.
  logger.log(
    {
      msg:
        `Boot complete in ${secs(totalMs)} (${phaseText})` +
        (jobs ? ` · ${jobs.cron} cron jobs` : ''),
      boot,
    },
    'Bootstrap',
  );

  // Under the dev launcher stdout is piped (it draws its own summary), and in
  // a detached container there is no terminal: both get the JSON line only.
  if (process.stdout.isTTY) {
    const on = (v: boolean) => (v ? 'on' : 'off');
    const rows = [
      `BOFFMEDIA API  ·  ${boot.env}  ·  ${boot.commit}${boot.image ? `  ·  ${boot.image}` : ''}`,
      '',
      `ready in   ${secs(totalMs)}   (${phaseText})`,
      `listening  :${httpPort} http  ·  :${env.SOCKET_PORT} sockets`,
      `runtime    node ${boot.node}  ·  pid ${boot.pid}  ·  ${boot.rssMb} MB rss`,
      `features   discord ${on(boot.features.discordBot)}  ·  sentry ${on(boot.features.sentry)}  ·  pack signing ${on(boot.features.packSigning)}`,
      ...(jobs
        ? [
            `jobs       ${jobs.cron} cron  ·  ${jobs.intervals} interval  ·  ${jobs.timeouts} timeout`,
          ]
        : []),
    ];
    const width = Math.max(...rows.map((r) => r.length));
    process.stdout.write(
      `\n╭${'─'.repeat(width + 2)}╮\n` +
        rows.map((r) => `│ ${r.padEnd(width)} │`).join('\n') +
        `\n╰${'─'.repeat(width + 2)}╯\n\n`,
    );
  }
}
