/**
 * The host contract every Boffmedia tool talks to, mirroring `configureUi()` in
 * `@boffmedia/ui`. A tool NEVER reaches for `next/*`, `@tauri-apps/*` or `fetch`
 * on its own — everything host-shaped goes through the capabilities configured
 * here, so the same tool code runs inside `apps/web` and `apps/desktop`.
 *
 * i18n is deliberately NOT part of this contract: tools keep riding on
 * `@boffmedia/ui`'s `configureUi()` (`useTranslate`/`useLocale`), which both
 * hosts already wire.
 */

/**
 * What a tool can hand to `saveFile`. A `ReadableStream` is the reason this
 * capability exists at all: a `.prefab` export can run to multiple GB, and the
 * launcher must stream it to disk in chunks rather than marshal it across the
 * Tauri IPC boundary as one message.
 */
export type SaveFileData = Blob | ArrayBuffer | Uint8Array | ReadableStream<Uint8Array>;

export interface SaveFileRequest {
  /** File name proposed to the user; the host may let them change it. */
  suggestedName: string;
  data: SaveFileData;
  /** Advisory only — web uses it for the blob type, native hosts ignore it. */
  mimeType?: string;
  /**
   * Extension filters for hosts with a native dialog, e.g.
   * `[{ name: "Structure", extensions: ["nbt", "schem"] }]`. Web ignores it.
   */
  filters?: Array<{ name: string; extensions: string[] }>;
}

export type SaveFileResult =
  /** `path` is only present on hosts with a real filesystem. */
  | { status: "saved"; path?: string }
  | { status: "cancelled" };

/**
 * Whether a call needs the player's Boffmedia session.
 *
 * `optional` is the DEFAULT and the important one: most tool endpoints are
 * `@Public()` (all of `/tools/mhwilds/*`, for instance), and D4 promises the
 * Tools section works with no account at all. An `optional` call therefore
 * attaches a session when one happens to exist — some endpoints personalise
 * their answer — and proceeds anonymously when it does not, instead of
 * failing closed.
 *
 * `required` is for the genuinely per-user calls (a saved collection, a
 * tracker) and fails fast with `needsSignin` rather than sending an anonymous
 * request the API will only reject.
 */
export type ToolApiAuth = "optional" | "required";

export interface ToolApiRequest {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
  /** Defaults to `"optional"` — see {@link ToolApiAuth}. */
  auth?: ToolApiAuth;
}

/**
 * What both hosts throw on a failed API call, so a tool can branch on the
 * failure without knowing which host it is running in. Without this the web
 * host threw a bare `Error` with the status stringified into the message and
 * the launcher threw Tauri's own error shape — nothing portable to catch.
 */
export class ToolApiError extends Error {
  /** HTTP status, or 0 when the request never got an answer. */
  readonly status: number;
  /** The session is gone or was rejected: the tool should offer sign-in. */
  readonly needsSignin: boolean;
  /**
   * Machine-readable cause where the host can tell one: `server_unreachable`
   * (never arrived) and `server_down` (5xx) mirror the codes the launcher
   * shell already switches on for its outage notice.
   */
  readonly code?: string;

  constructor(
    message: string,
    options: { status?: number; needsSignin?: boolean; code?: string } = {},
  ) {
    super(message);
    this.name = "ToolApiError";
    this.status = options.status ?? 0;
    this.needsSignin = options.needsSignin ?? false;
    this.code = options.code;
  }
}

/**
 * A call whose answer arrives in pieces. See {@link ToolApi.stream}.
 *
 * `onMessage` replaces the resolved value rather than supplementing it: a
 * stream has no single body to return, and buffering one would defeat the
 * entire point of asking for a stream.
 */
export interface ToolStreamRequest<T = unknown> extends ToolApiRequest {
  /**
   * Called once per frame, in arrival order, with the frame's `data:` payload
   * already parsed from JSON.
   *
   * A frame that is not valid JSON is SKIPPED rather than thrown, because a
   * long server-side job must not be abandoned over one malformed line — and
   * because that is exactly what the web implementation this seam replaces has
   * always done.
   */
  onMessage: (data: T) => void;
}

/**
 * The API seam. Web resolves this to a plain `fetch` against the public
 * API; the launcher routes it through an authenticated Rust proxy (the browser
 * cannot reach the OS keychain where its session JWT lives, and the webview
 * has no cookie for the API origin). Tools that need it must declare `api` in
 * `requiredCapabilities` so a host lacking it can hide them instead of
 * crashing at click time.
 *
 * Both hosts return the API's response body VERBATIM — envelope
 * (`{ success, statusCode, data }`) included — so tool code sees one shape
 * regardless of host, and both throw {@link ToolApiError} on failure.
 */
export interface ToolApi {
  /** Path is relative to the host's API root, e.g. `/scrape/myrient`. */
  request<T = unknown>(path: string, init?: ToolApiRequest): Promise<T>;
  /**
   * A server-sent-events call: the response is a sequence of `data:` frames
   * carrying JSON, and the promise settles when the stream ends.
   *
   * Separate from `request` rather than a flag on it because the two cannot
   * share a return type — `request` resolves WITH the body, and there is no
   * body here to resolve with. Progress for a long server-side job (Myrient's
   * bulk download is the first) is the case this exists for.
   *
   * The launcher cannot reuse its ordinary proxy for this: that command reads
   * the whole response and hands it back as one value, which for a stream
   * means every frame arrives at once, after the job it was reporting on has
   * already finished. So it streams natively instead and forwards frames over
   * an IPC channel.
   */
  stream<T = unknown>(path: string, init: ToolStreamRequest<T>): Promise<void>;
}

/**
 * KV seam. Kept even though Dexie/IndexedDB works in WebView2, because the
 * desktop host may later want these bytes under the launcher's profile
 * directory rather than inside the webview's origin storage.
 */
export interface ToolStorage {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

/**
 * Where the shared asset tree lives, from the point of view of the document the
 * tool is rendering into.
 *
 * The tree (`@boffmedia/asset-paths`, and every url the API returns inside a
 * payload) is addressed by ROOT-RELATIVE paths — `/smartrotom/img/...`. On the
 * web that resolves against the page origin, which serves those bytes. In the
 * launcher it resolves against `tauri://localhost`, where nothing is served and
 * the image silently renders as a broken frame, so the desktop host prefixes
 * the website's origin instead.
 *
 * A path that is already absolute is returned untouched, so a tool may pass an
 * api-supplied url through without first deciding which kind it got.
 */
export type ToolAssetUrl = (path: string) => string;

/**
 * A path on the PUBLIC WEBSITE, resolved to something a human can open.
 *
 * This is not `assetUrl` and the difference bites: `assetUrl` sends a
 * root-relative path to wherever the BYTES live, which in the launcher is the
 * `boffasset://` cache — an origin that exists only inside that one process.
 * A share link built with it is dead the moment it leaves the machine, which is
 * exactly what "copy link" produces. `siteUrl` resolves against the website
 * instead, so the result is openable by the person it was pasted to.
 *
 * Identity on the web (the page IS the site). An already-absolute url is
 * returned untouched.
 */
export type ToolSiteUrl = (path: string) => string;

/**
 * A path on the API, resolved to an ABSOLUTE url a browser can be pointed at.
 *
 * The third and last of the URL resolvers, and it exists because the first two
 * cannot answer this question: `assetUrl` names where the shared asset TREE is
 * (the launcher's on-disk cache), `siteUrl` names where the WEBSITE is, and
 * neither is where the API serves a file from.
 *
 * This is for links a person opens — a download the host hands to a browser or
 * to the system — NOT for making requests. A request goes through
 * {@link ToolApi}, which is the only thing that attaches the session; a url
 * built here carries no credential, so it must only ever address a public
 * endpoint. The Myrient library's `serve-file` is the first: the response is a
 * `Content-Disposition: attachment` of a file that can run to several GB, which
 * is precisely the case that must not be pulled through a JSON call.
 */
export type ToolApiUrl = (path: string) => string;

/**
 * Whether the tool can reach anything beyond this machine.
 *
 * This exists because "the list is empty" and "the list could not be fetched"
 * look identical on screen, and the tools have been shipping the first when
 * they meant the second. A tool that knows the difference can say so.
 *
 * Two facts are folded into one answer on purpose. The browser's own
 * `navigator.onLine` only knows whether the machine has a link; the desktop
 * shell additionally knows whether the Boffmedia API is answering, which is the
 * failure a player actually hits (a working wifi connection and a 502 upstream
 * is indistinguishable from an outage, from inside a tool). A host reports
 * offline when EITHER is true, because either one means the same thing to the
 * tool: do not expect an answer.
 */
export interface ToolNetwork {
  isOnline(): boolean;
  /** Subscribe to changes; returns the unsubscribe. */
  subscribe(listener: (online: boolean) => void): () => void;
}

import type { ToolData } from "./data";
import type { ToolSession } from "./session";

export interface ToolHost {
  saveFile(request: SaveFileRequest): Promise<SaveFileResult>;
  /** Open a URL in the system browser (the launcher already does this). */
  openUrl(url: string): Promise<void> | void;
  storage: ToolStorage;
  api: ToolApi;
  assetUrl: ToolAssetUrl;
  /** See {@link ToolSiteUrl} — for links a person will open, not for bytes. */
  siteUrl: ToolSiteUrl;
  /** See {@link ToolApiUrl} — a public API url to open, never to request. */
  apiUrl: ToolApiUrl;
  network: ToolNetwork;
  /** Durable per-tool storage and the outbound write queue. See `data.ts`. */
  data: ToolData;
  /** Who is using the tool, if anyone. See `session.ts`. */
  session: ToolSession;
}

export type ToolCapability = keyof ToolHost;

let host: ToolHost | null = null;

/** Called once at host bootstrap, before any tool renders. */
export function configureToolHost(next: ToolHost): void {
  host = next;
}

export function getToolHost(): ToolHost {
  if (!host) {
    throw new Error(
      "@boffmedia/tool-kit: configureToolHost() was never called. " +
        "The host must configure its capabilities before rendering a tool.",
    );
  }
  return host;
}

/** Non-throwing probe, for registry filtering and feature gating. */
export function hasToolHost(): boolean {
  return host !== null;
}

export function saveFile(request: SaveFileRequest): Promise<SaveFileResult> {
  return getToolHost().saveFile(request);
}

export function openUrl(url: string): Promise<void> | void {
  return getToolHost().openUrl(url);
}

export function toolStorage(): ToolStorage {
  return getToolHost().storage;
}

export function toolApi(): ToolApi {
  return getToolHost().api;
}

/** See {@link ToolAssetUrl}. */
export function assetUrl(path: string): string {
  return getToolHost().assetUrl(path);
}

/** See {@link ToolSiteUrl}. */
export function siteUrl(path: string): string {
  return getToolHost().siteUrl(path);
}

/**
 * {@link siteUrl}, made ABSOLUTE for a link someone else will open.
 *
 * `siteUrl` is the identity on the web, so it returns a root-relative path
 * there, which is a dead link once pasted anywhere else. The launcher already
 * answers with the website's absolute origin (its own `VITE_BOFF_WEB_URL`,
 * defaulting to the production site). A root-relative result is therefore
 * resolved against the page's origin, which on the web IS the public site.
 * No origin is invented here, and no new host capability is needed.
 */
export function publicSiteUrl(path: string): string {
  const resolved = hasToolHost() ? siteUrl(path) : path;
  if (/^[a-z][a-z0-9+.-]*:/i.test(resolved) || typeof window === "undefined") return resolved;
  return new URL(resolved, window.location.origin).toString();
}

/** See {@link ToolApiUrl}. */
export function apiUrl(path: string): string {
  return getToolHost().apiUrl(path);
}

export function toolNetwork(): ToolNetwork {
  return getToolHost().network;
}

/** This tool's durable document store. `namespace` is the tool's id. */
export function toolDb(namespace: string) {
  return getToolHost().data.db(namespace);
}

/** This tool's outbound write queue. `namespace` is the tool's id. */
export function toolOutbox(namespace: string) {
  return getToolHost().data.outbox(namespace);
}

export function toolSession(): ToolSession {
  return getToolHost().session;
}
