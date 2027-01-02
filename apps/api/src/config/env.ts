import { z } from 'zod';
import { isIP } from 'node:net';

/**
 * The schema, exported separately from the parsed value so it can be exercised
 * against a synthetic environment. `env` below is the real parse of
 * `process.env`, which happens ONCE at import time — that is the fail-fast this
 * file exists for, and it is why every consumer imports the value rather than
 * calling `parseEnv` themselves.
 */
export const envSchema = z
  .object({
    // App
    NODE_ENV: z.string().default('development'),
    PORT: z.coerce.number().default(34301),
    METRICS_SCRAPE_TOKEN: z
      .string()
      .regex(/^[A-Za-z0-9_-]{32,}$/)
      .or(z.literal('').transform(() => undefined))
      .optional(),
    THROTTLE_TRUSTED_PROXY_IPS: z
      .string()
      .default('')
      .transform((value) =>
        value.trim() ? value.split(',').map((address) => address.trim()) : [],
      )
      .pipe(
        z.array(
          z
            .string()
            .refine(
              (address) => isIP(address) !== 0 && !address.includes('%'),
              'Expected an IPv4 or IPv6 address',
            ),
        ),
      ),
    // WebSocket gateway port. Kept env-driven so it can move without a code
    // change; 34304 stays the effective default.
    SOCKET_PORT: z.coerce.number().default(34304),
    // Public base URL of the web app — used to build reset/verify links.
    WEB_URL: z.string().default('http://localhost:3000'),
    // Public base URL of the asset tree (no trailing slash) — the origin that
    // `config/asset-url.ts` prefixes onto stored, relative asset paths. Unset =
    // the URLs come out root-relative, which is right whenever the API and the
    // assets share an origin.
    PUBLIC_DIR: z.string().optional(),
    // Filesystem root of the writable uploads store. Unset = <cwd>/var/uploads.
    // Keep it on local disk: these files are read on ordinary page loads, and
    // the laboon mount is network storage.
    UPLOADS_ROOT: z.string().optional(),
    // Filesystem root of the read-only asset tree. Unset = <cwd>/public, which
    // is the bind-mount path in both dev and the container; set it only when the
    // tree lives somewhere else on disk.
    PUBLIC_ROOT: z.string().optional(),
    // Filesystem root of the GDPR data-export archives. Unset = <cwd>/var/exports.
    // Deliberately NOT under UPLOADS_ROOT: that tree is served statically at
    // /uploads, and an export is the single most concentrated pile of one
    // person's data the system can produce. It is only ever read back through an
    // authenticated route.
    DATA_EXPORT_ROOT: z.string().optional(),
    // How long a built export stays downloadable. It is a full copy of one
    // person's data sitting on disk, so it is short-lived by design; the user
    // can always ask again.
    DATA_EXPORT_TTL_DAYS: z.coerce.number().default(7),
    // Minimum gap between two export requests from the same account. Building
    // one reads ~50 tables, so this is the rate limit that matters — the HTTP
    // throttler only stops a burst, not one request an hour forever.
    DATA_EXPORT_COOLDOWN_HOURS: z.coerce.number().default(24),

    // Database (MySQL)
    DB_HOST: z.string(),
    DB_PORT: z.coerce.number().default(3306),
    DB_USER: z.string(),
    DB_PASSWORD: z.string(),
    DB_NAME: z.string(),
    // Wingull game-server database (read alongside the main DB).
    WINGULL_DB_NAME: z.string(),
    // Drizzle-kit migrations only.
    DATABASE_URL: z.string().optional(),

    // Auth
    JWT_SECRET: z.string().min(32),
    // AES-256-GCM key (64 hex characters) for the few secrets that must be
    // stored recoverably rather than hashed — today only the TOTP shared
    // secrets behind admin 2FA. See `_utils/crypto/secret-box.ts`.
    //
    // Optional so dev and the test suite boot without it, exactly like
    // TERAS_API_TOKEN: when it is unset, enrolling a second factor FAILS rather
    // than falling back to storing the secret in the clear, so an admin account
    // on a box without the key simply cannot finish enrolment.
    SECRET_ENCRYPTION_KEY: z
      .string()
      .regex(/^[0-9a-fA-F]{64}$/, 'must be 64 hex characters')
      .optional(),
    GOOGLE_CLIENT_ID: z.string(),
    GOOGLE_CLIENT_SECRET: z.string(),
    GOOGLE_CALLBACK_URL: z.string().optional(),
    // Public URL of the web app, used to build absolute links in Discord
    // announcements. Falls back to the production host when unset.
    NEXTAUTH_URL: z.string().optional(),
    // MewTube / MewTwitch server content. Optional: when a key is unset the
    // endpoints that need it answer MEDIA_UPSTREAM_NOT_CONFIGURED (503) instead
    // of the API failing to boot. TWITCH_CLIENT_ID/SECRET also serve the Twitch
    // OAuth code exchange; the YouTube key may be the web's key or a second one.
    YOUTUBE_API_KEY: z.string().optional(),
    TWITCH_CLIENT_ID: z.string().optional(),
    TWITCH_CLIENT_SECRET: z.string().optional(),

    // Minecraft / game server
    MC_WORLD: z.string(),
    WINGULL_REWARDS: z.enum(['off', 'on']).optional(),
    STARBANK_VEHICLE_SERVER: z.string().uuid().optional(),
    // Wingull plugin HTTP API base URL.
    WINGULL_API: z.string(),
    // Bearer token this API sends on every call to WINGULL_API (the teras mod's HTTP
    // server). Must equal the mod's `TerasConfig.httpToken`; teras then rejects any
    // call without it, reads included. Optional: when unset no header is sent, which
    // only works while the mod's httpToken is also blank. Set this one first, then the
    // mod's. Not the same secret as TERAS_API_TOKEN (the opposite direction).
    WINGULL_API_TOKEN: z.string().optional(),
    // The Minecraft mod's opaque outbound token — must equal its
    // `TerasConfig.apiToken`, which the mod sends as `Authorization: Bearer`
    // only when that config value is non-empty (it defaults to ""). Authenticates
    // server-to-server money/admin and item-grant calls. Optional so dev/tests run
    // without it; when unset, server auth is unavailable and the mod is locked out
    // (JWT still works). NOT a JWT — see GameOrUserAuthGuard.
    TERAS_API_TOKEN: z.string().optional(),
    // Wigglypop marketplace. OFF until the game server ships /takepokemon + /takeitems.
    // While it is off, a sale only moves money (buyer → escrow → seller) and the two players
    // hand the Pokémon over in-game themselves; the API never calls givePokemon, because
    // without a matching take that would DUPLICATE the mon.
    //
    // The compensation saga this flag used to be waiting on now exists
    // (WigglypopSagaService): delivery is outbox-driven, every phase writes an intent
    // marker before its call, and an interrupted call is escalated rather than replayed.
    // The remaining blocker is the plugin itself — both routes still 404, so flipping this
    // on today fails every take. See WigglypopCustodyService.
    WIGGLYPOP_ATOMIC_CUSTODY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    // Kill switch for «Lo busco» alerts: when false (default) a new listing never notifies
    // anyone about a matching saved search. Saved searches themselves work either way.
    WIGGLYPOP_SAVED_SEARCH_ALERTS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    // Kill switch for the ChatApp direct-message notice: when true, a DM sent to a player who is
    // in game (and has not muted the chat nor blocked the sender) shows one line there, at most
    // once per sender and recipient every 5 minutes. Off by default; never carries message text.
    CHATAPP_DM_INGAME_NOTICE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    // How long an atomic order may sit mid-delivery before the saga sweeper calls
    // it crashed. It MUST outlast the outbox's own retry ladder (1s + 5s + 30s +
    // 5m + 1h ≈ 65 min), or the sweeper escalates orders the dispatcher is still
    // legitimately retrying and a human gets paged for nothing.
    WIGGLYPOP_SAGA_STALE_MINUTES: z.coerce.number().default(120),

    // Discord / StreamElements
    //
    // The bot can run in EITHER of two shapes and the switch below is what
    // chooses (A1):
    //
    //   - its own process, `dist/discord-main.js` from the same image, with the
    //     API container setting DISCORD_BOT_ENABLED=false. This is the intended
    //     production shape: a bot restart no longer restarts the API, an API
    //     deploy no longer drops the gateway session, and @discordjs/voice stops
    //     sharing a heap with a Playwright browser.
    //   - in-process with the HTTP server, which is what it did before A1 and
    //     what a deployment that has not been split yet still does. Nothing
    //     forbids it.
    //
    // Optional exactly like TERAS_API_TOKEN above: with no token the whole
    // Discord subtree — the gateway client and all 19 command providers — is
    // never registered, and the API serves HTTP and websockets as usual. A
    // missing token degrades; it does not crash. (The dedicated bot process is
    // the one place that treats it as fatal, because there it means the
    // container has nothing to do.)
    DISCORD_KEY: z.string().optional(),
    // The guild every slash command is registered to. It was the literal
    // '516237304101339156' in seven source files -- a per-deployment fact
    // compiled into the code, so a staging bot could only ever answer in the
    // production guild. Defaulted rather than required so nothing breaks for a
    // deployment that has not set it.
    DISCORD_GUILD_ID: z.string().default('516237304101339156'),
    // A second guild that gets ONLY the voice commands (/join, /setvoz). Not
    // global commands: the bot can be invited by anyone, and every message it
    // reads aloud spends our StreamElements key.
    DISCORD_VOICE_GUILD_ID: z.string().default('964961849810493540'),
    // Explicit kill switch, independent of the token, for the case where the
    // bot IS the thing misbehaving and you want it off without hunting down the
    // secret. Same enum/transform idiom as WIGGLYPOP_ATOMIC_CUSTODY above.
    DISCORD_BOT_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    STREAMELEMENTS_KEY: z.string().optional(),
    // Discord webhook for tournament announcements. TOURNAMENTS_* takes
    // precedence; both optional — announcements are silently disabled if unset.
    TOURNAMENTS_DISCORD_WEBHOOK_URL: z.string().optional(),
    DISCORD_WEBHOOK_URL: z.string().optional(),

    // Pokémon Showdown battle simulator websocket endpoint.
    SHOWDOWN_SERVER_URL: z
      .string()
      .default('wss://sim3.psim.us/showdown/websocket'),

    // Email (Resend). When RESEND_API_KEY is unset the MailService logs the
    // email to the console instead of sending (dev fallback).
    RESEND_API_KEY: z.string().optional(),
    // boffmedia.es — the domain actually verified in Resend, and the one the
    // rest of the app uses (production cookies are pinned to .boffmedia.es).
    // The old .com default made Resend refuse every send with a 403, which
    // MailService logs and swallows: the outbox then marked the row delivered
    // and no email existed anywhere.
    MAIL_FROM: z.string().default('BoffMedia <no-reply@boffmedia.es>'),

    // Third-party APIs
    GEMINI_API_KEY: z.string().optional(),

    // Error tracking (Sentry SaaS). Optional exactly like TERAS_API_TOKEN and
    // SECRET_ENCRYPTION_KEY above, and for a stronger reason: unset means the
    // SDK is never even require()d, so dev, CI and the test suite carry no
    // Sentry at all and print nothing about it. See common/observability/sentry.ts.
    SENTRY_DSN: z.string().optional(),
    // Overrides the environment tag; defaults to NODE_ENV. Set it when several
    // deploys share a NODE_ENV ('staging' and 'production' are both 'production').
    SENTRY_ENVIRONMENT: z.string().optional(),
    // Release tag for correlating events with a build. Unset = `api@<the version
    // in apps/api/package.json>`, which is enough to tell two deploys apart only
    // if that version is bumped; set this to the commit sha in CI if it is not.
    SENTRY_RELEASE: z.string().optional(),
    // Performance tracing, off by default: the API already reports latency
    // through Prometheus, and a span per request is the expensive half of Sentry.
    SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0),

    // Launcher pack distribution. The CurseForge key never
    // reaches the launcher: since 16 July 2026 edge.forgecdn.net 401s without an
    // `x-api-key` header, and an embedded key is an extracted key, so every CF
    // byte is proxied by us. Optional so dev/tests boot without it — the proxy
    // route reports 503 while it is unset instead of failing obscurely.
    CURSEFORGE_API_KEY: z.string().optional(),
    // Where override blobs live, content-addressed by their sha512. Deliberately
    // OUTSIDE PUBLIC_DIR: overrides are gated by the pack ACL, and anything under
    // the static root would be world-readable by URL.
    //
    // CURRENTLY INERT, like DESKTOP_RELEASE_DIR below: both stores resolve
    // through `laboonPath()` (cwd + /laboon) so uploads work with zero env
    // setup. Kept in the schema because deploy envs already set them; setting
    // one changes nothing until `config/paths.ts`'s TEMP note is unwound.
    PACK_BLOB_DIR: z.string().optional(),
    // Boffmedia App auto-update artifacts (Tauri v2 updater). Inert for the same
    // reason as PACK_BLOB_DIR and, like it, deliberately OUTSIDE PUBLIC_DIR:
    // the bytes are served by a controller route so downloads stay countable
    // and the layout on disk is not part of the public contract.
    DESKTOP_RELEASE_DIR: z.string().optional(),
    // Public origin used by the Desktop update and download endpoints.
    DESKTOP_UPDATE_BASE_URL: z
      .string()
      .trim()
      .transform((value, ctx) => {
        if (!value) return undefined;
        const url = URL.parse(value);
        if (
          !url ||
          !/^https?:\/\/[^/?#\\]+\/?$/i.test(value) ||
          url.username ||
          url.password
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              'Must be an HTTP(S) origin without credentials, path, query or fragment',
          });
          return z.NEVER;
        }
        return url.origin;
      })
      .optional(),
    // D15. The ed25519 PRIVATE key that signs pack manifests, base64 PKCS#8
    // DER. Generate one with `node scripts/generate-pack-signing-key.mjs`.
    //
    // Optional, and the launcher does not verify yet -- that ORDER is the whole
    // design. A client that requires a signature ahead of a server that
    // produces one bricks every install in the field, so the server signs for a
    // full release cycle before any launcher checks. Unset means the signed
    // endpoint answers 503; it never serves an unsigned body from a signed
    // route, because a client that later trusts that route would accept it.
    //
    // Asymmetric on purpose: the public half is served at
    // GET /packs/launcher/manifest-key and it does not matter who reads it. A
    // symmetric secret compiled into a downloadable binary -- the second of
    // four reverted attempts at D15 -- defends against nobody.
    PACK_SIGNING_PRIVATE_KEY: z.string().optional(),

    // Browser / manga scraper
    CHROME_PATH: z.string().optional(),
    MANGA_BROWSER_WS_ENDPOINT: z.string().optional(),
    MANGA_SCRAPER_PROXY: z.string().optional(),
    MANGA_SCRAPER_PROXY_LIST_URL: z.string().optional(),

    // Randomizer (FVX jar runner)
    RANDOMIZER_JAR: z.string().optional(),
    RANDOMIZER_JAVA: z.string().default('java'),
    RANDOMIZER_SCRATCH_DIR: z.string().optional(),
    RANDOMIZER_MAX_CONCURRENCY: z.coerce.number().default(2),
    RANDOMIZER_TIMEOUT_MS: z.coerce.number().default(180000),
    // Settings shim (JSON ↔ .rnqs converter)
    RANDOMIZER_SHIM_JAR: z.string().optional(),
    RANDOMIZER_SHIM_MAX_CONCURRENCY: z.coerce.number().default(2),
    RANDOMIZER_SHIM_TIMEOUT_MS: z.coerce.number().default(30000),

    // Pokémon Showdown log scraper
    // Google Sheets API key file path (relative to cwd or absolute).
    POKEMON_LOG_SERVICE_KEY_FILE: z.string().optional(),
    // The Pokémon Showdown username to identify as the local player in battle logs.
    POKEMON_LOG_LOCAL_PLAYER: z.string().optional(),

    // Data retention windows: daily sweep removes old rows beyond their retention
    // period. Set any to 0 to disable that sweep. All times are parsed as positive
    // integers; durations are in days for notifications/invites, months for audits.
    // Deletes are bounded by LIMIT and loop until fewer rows match; a first run
    // against a large table will not lock it for minutes or blow the binlog.
    RETENTION_NOTIFICATIONS_DAYS: z.coerce.number().default(90), // read only
    RETENTION_AUDIT_MONTHS: z.coerce.number().default(12), // boffmedia + pack + randomizer
    RETENTION_GOBIERNO_AUDIT_MONTHS: z.coerce.number().default(12), // rotom_gobierno_auditoria
    RETENTION_EVENT_INVITES_GRACE_DAYS: z.coerce.number().default(30), // expired + grace
    RETENTION_NOTE_VERSIONS_KEEP: z.coerce.number().default(20), // most recent N per note
    RETENTION_NOTE_TRASH_DAYS: z.coerce.number().default(30), // trashed notes are hard-deleted after N days; 0 disables
    RETENTION_OUTBOX_DAYS: z.coerce.number().default(30), // DELIVERED rows only; failed ones are kept
    /**
     * How long a SOFT-DELETED account (`boffmedia_users.deleted_at`) is kept
     * before the daily sweep hard-deletes it and everything hanging off it.
     *
     * 30 days because that is the window the deletion itself promises: the row
     * is already scrubbed of every PII field the moment the user asks, so this
     * is not "we keep your data for a month" — it is how long the tombstone and
     * the pseudonymous rows that reference it survive, which is the standard
     * grace period for an accidental or coerced deletion and comfortably inside
     * the "without undue delay" of GDPR art. 17. Set to 0 to disable erasure.
     */
    RETENTION_DELETED_USER_DAYS: z.coerce.number().default(30),

    // Upload limits (A16: image dimension cap, A17: per-user daily quota)
    // Maximum image width and height in pixels. Prevents decompression bombs.
    // 8000×8000 is a safe limit for sharp processing on standard hardware.
    MAX_IMAGE_WIDTH: z.coerce.number().default(8000),
    MAX_IMAGE_HEIGHT: z.coerce.number().default(8000),
    // Per-user daily blob upload quota in MB (A17). 0 = unlimited.
    // Default 5GB/day per user for pack blob uploads (very generous for legitimate use).
    UPLOAD_DAILY_QUOTA_MB: z.coerce.number().default(5120),
    // Minimum free disk space required before accepting blob uploads in MB.
    // Rejects uploads when free space drops below this threshold.
    // Default 10GB to keep some breathing room on shared storage.
    UPLOAD_MIN_FREE_SPACE_MB: z.coerce.number().default(10240),

    // A14: Resend webhook secret for signature verification. HMAC-SHA256(body, secret).
    // Unset = webhooks cannot be verified and will be rejected as hostile.
    RESEND_WEBHOOK_SECRET: z.string().optional(),

    // A19: Per-user daily token budget for FicusAI (LLM usage). In tokens.
    // Default 100k tokens/day per user. 0 = unlimited.
    FICUSAI_DAILY_TOKEN_BUDGET: z.coerce
      .number()
      .int()
      .nonnegative()
      .max(1_000_000_000)
      .default(100000),
  })
  .superRefine((cfg, ctx) => {
    // In production a missing/localhost WEB_URL would silently ship localhost
    // links (password reset, launcher approval). Fail at boot instead.
    if (cfg.NODE_ENV === 'production') {
      const web = cfg.WEB_URL;
      if (!web || /localhost|127\.0\.0\.1/.test(web)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['WEB_URL'],
          message:
            'WEB_URL must be set to the public web origin in production (not localhost)',
        });
      }
      if (!cfg.DESKTOP_UPDATE_BASE_URL?.startsWith('https://')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DESKTOP_UPDATE_BASE_URL'],
          message: 'Must be set to the public HTTPS API origin in production',
        });
      }
    }
  });

/** What `parseEnv` throws. Carries the formatted report as its message. */
export class EnvValidationError extends Error {
  constructor(
    message: string,
    /** One entry per offending variable, in schema order. */
    readonly problems: { key: string; message: string }[],
  ) {
    super(message);
    this.name = 'EnvValidationError';
  }
}

/**
 * Render a ZodError over `process.env` as something an operator can act on.
 *
 * A raw ZodError is a JSON dump of `issues` with a `path` array per entry, and
 * at boot it arrives wrapped in a Nest stack trace. The variable name — the
 * only part anyone needs — is the hardest thing in it to find. This flattens
 * each issue to `KEY — message`, keeps them ALL (zod collects every issue, so a
 * fresh deploy learns about all twelve missing variables in one restart instead
 * of one per attempt), and names the file that lists every key with its default.
 *
 * `source` is read back rather than trusting the issue: in zod 4 a missing key
 * and a malformed one are both `invalid_type`, and the only field that told
 * them apart (`received`) is absent exactly in the missing case. Asking the
 * environment whether the key is there is the check that cannot rot.
 */
function formatIssues(
  error: z.ZodError,
  source: NodeJS.ProcessEnv,
): { message: string; problems: { key: string; message: string }[] } {
  const problems = error.issues.map((issue) => {
    const key = issue.path.length ? issue.path.join('.') : '(root)';
    const missing = source[key] === undefined || source[key] === '';
    const message = missing ? 'is required but is not set' : issue.message;
    return { key, message };
  });

  const count = problems.length;
  const lines = [
    'Invalid environment: the API cannot start.',
    '',
    ...problems.map((p) => `  ${p.key} — ${p.message}`),
    '',
    `${count} problem${count === 1 ? '' : 's'}. Every key, its default and how to`,
    'generate the secrets: apps/api/.env.example',
  ];

  return { message: lines.join('\n'), problems };
}

/**
 * Validate an environment. Pure: it throws, it does not print and it does not
 * exit, so a spec can drive it with a synthetic `process.env`. The
 * printing-and-exiting half is below.
 */
export function parseEnv(source: NodeJS.ProcessEnv): z.infer<typeof envSchema> {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const { message, problems } = formatIssues(result.error, source);
  throw new EnvValidationError(message, problems);
}

/**
 * The boot path. A bad environment is not an exception to be handled — nothing
 * downstream can do anything useful with a missing JWT_SECRET — so this prints
 * the report and stops the process, rather than letting a ZodError surface
 * through Nest's bootstrap as a stack trace whose useful half is a `path`
 * array. `process.exitCode` plus a rethrow would leave this module
 * half-evaluated for the 72 files that import it; exiting here is the honest
 * end.
 */
function loadEnv(): z.infer<typeof envSchema> {
  try {
    return parseEnv(process.env);
  } catch (error) {
    if (!(error instanceof EnvValidationError)) throw error;
    // console, not the Nest logger: this runs before the app — and therefore
    // the logger — exists.
    console.error('\n' + error.message + '\n');
    process.exit(1);
  }
}

export const env = loadEnv();

export const desktopUpdateOrigin =
  env.DESKTOP_UPDATE_BASE_URL ?? `http://localhost:${env.PORT}`;
