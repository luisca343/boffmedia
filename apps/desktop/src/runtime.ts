import { Channel, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";

import {
  MOCK_ACCOUNT,
  MOCK_CRASH_LOG,
  MOCK_DIAGNOSIS,
  MOCK_SETTINGS,
  mockCatalogCategories,
  mockContent,
  mockExtraFiles,
  mockHandMods,
  mockDirEntries,
  mockWorlds,
  mockCatalogProject,
  mockCatalogResolve,
  mockCatalogSearch,
  mockCatalogVersions,
  mockGameVersions,
  mockLoaderVersions,
  mockLocalPacks,
  mockLogs,
  mockServerStatus,
} from "./services/mock";
import type { PackManifest } from "@boffmedia/pack-schema";
import type {
  CatalogCategory,
  ModFile,
  ModProject,
  ModSearchHit,
  ModSearchPage,
  ResolveSource,
  ResolvedFile,
} from "@boffmedia/ui";

import type {
  Account,
  EmulatorStatus,
  GameState,
  GameVersion,
  InstallPhase,
  InstallState,
  InstanceRuntime,
  JavaChoice,
  JvmArgVerdict,
  JvmChoice,
  LoaderVersion,
  LogLine,
  Activation,
  FeatureSetResult,
  HandMod,
  MemoryChoice,
  ModGraph,
  OptionalFeature,
  OptionalFile,
  OptionalGroup,
  OptionalSelect,
  ProvideFileError,
  PublishPlan,
  PublishResult,
  ProvideFileResult,
  ResolvedRuntime,
  RetainedVersion,
  RomScanResult,
  RuntimeSource,
  ServerStatus,
  Settings,
  ToolPackAvailable,
  ToolPackDoneEvent,
  ToolPackErrorEvent,
  ToolPackInstalled,
  ToolPackPhase,
  ToolPackProgress,
  ToolPackSource,
  ToolPackStatus,
  ToolPackSummary,
} from "./services/types";

export type {
  Activation,
  EmulatorStatus,
  FeatureSetResult,
  GameVersion,
  InstanceRuntime,
  JavaChoice,
  JvmArgVerdict,
  JvmChoice,
  LoaderVersion,
  MemoryChoice,
  OptionalFeature,
  OptionalFile,
  OptionalGroup,
  OptionalSelect,
  PackManifest,
  PublishPlan,
  PublishResult,
  ResolvedRuntime,
  RetainedVersion,
  RomScanResult,
  RuntimeSource,
  ServerStatus,
  ToolPackAvailable,
  ToolPackDoneEvent,
  ToolPackErrorEvent,
  ToolPackInstalled,
  ToolPackPhase,
  ToolPackProgress,
  ToolPackSource,
  ToolPackStatus,
  ToolPackSummary,
};

// The single boundary between the renderer and the Rust shell. Keeping it in
// one module means the six screens never import @tauri-apps directly, so they
// stay runnable in a plain browser — which is where most UI work happens, since
// the desktop build needs a Windows machine or WSLg.

export type RuntimeInfo = {
  platform: string;
  arch: string;
  tauri: string;
  appVersion: string;
};

/** True when running inside the Tauri shell rather than a browser tab. */
export function isDesktop(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function getRuntimeInfo(): Promise<RuntimeInfo | null> {
  if (!isDesktop()) return null;
  try {
    const info = await invoke<{
      platform: string;
      arch: string;
      tauri: string;
      app_version: string;
    }>("runtime_info");
    return {
      platform: info.platform,
      arch: info.arch,
      tauri: info.tauri,
      appVersion: info.app_version,
    };
  } catch {
    // Never let a shell failure blank the UI — browser mode is a valid state.
    return null;
  }
}

// ── Auth ───────────────────────────────────────────────────────────────────
// The Rust side owns every token. What crosses this boundary is a code to show
// the user and, afterwards, a uuid + username — never an access or refresh
// token.

export type DeviceCode = {
  userCode: string;
  verificationUri: string;
  expiresIn: number;
};

// Re-exported rather than redeclared. Two separate definitions of "an account"
// had already drifted apart — this one lacked the skin the other required — and
// the only reason it type-checked was that every call site rebuilt the object
// by hand. There is one wire shape; this is it.
export type { Account };

/** Rust serialises with serde's snake_case field names. */
type RawDeviceCode = {
  user_code: string;
  verification_uri: string;
  expires_in: number;
};

export type AuthFailure = {
  message: string;
  needsSignin: boolean;
  code?: string;
};

/** What asFailure says when the rejection carried no message. Screens that map
 *  failures to localised text compare against it. Neutral on purpose: it is
 *  shown for any command, not only sign-in. */
export const UNEXPECTED_FAILURE = "Ha ocurrido un error inesperado.";

export function asFailure(err: unknown): AuthFailure {
  // Tauri rejects with the serialised AuthFailure; anything else is a bug in
  // the bridge rather than something the player can act on.
  const e = err as { message?: string; needs_signin?: boolean; code?: string };
  return {
    message: typeof e?.message === "string" && e.message ? e.message : UNEXPECTED_FAILURE,
    // Only a real Rust NeedsSignin flips this. Defaulting it true made every
    // install/launch failure (a randomizer gate, a mismatched ROM) look like an
    // expired session and fire a spurious Microsoft sign-in prompt + retry.
    needsSignin: e?.needs_signin === true,
    // Carried through so the caller can map a machine code (randomizer_*,
    // store_error) to its own message. asFailure must not drop it.
    code: e?.code,
  };
}

/** Step 1 — the code the user types at microsoft.com/link. */
export async function authBegin(): Promise<DeviceCode> {
  const raw = await invoke<RawDeviceCode>("auth_begin");
  return {
    userCode: raw.user_code,
    verificationUri: raw.verification_uri,
    expiresIn: raw.expires_in,
  };
}

/** Step 2 — resolves only once the user finishes in the browser. Long-running:
 *  the device code stays valid for about fifteen minutes. */
export async function authAwait(): Promise<Account> {
  try {
    return await invoke<Account>("auth_await");
  } catch (err) {
    throw asFailure(err);
  }
}

/** Stop the Minecraft sign-in in progress. Idempotent, never throws, and a
 *  no-op in a browser where there is no Rust side to stop. */
export async function authCancel(): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("auth_cancel");
  } catch {
    // Nothing to undo if the cancel itself failed; the renderer has moved on.
  }
}

/** Silent sign-in from the stored refresh token. `null` = no stored session.
 *  A THROW means the credential store itself failed, which must not be
 *  mistaken for a first run. */
export async function authRestore(): Promise<Account | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<Account | null>("auth_restore");
  } catch (err) {
    throw asFailure(err);
  }
}

/** Enter offline mode as the last active account. Only succeeds when that
 *  account really signed in on this machine before — the Rust side checks the
 *  credential store, see `auth_offline`. The session it returns can launch
 *  installed packs into singleplayer and nothing else. */
export async function authOffline(): Promise<Account> {
  if (!isDesktop()) return MOCK_ACCOUNT;
  try {
    return await invoke<Account>("auth_offline");
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Boffmedia launcher session ─────────────────────────────────────────────
//
// The launcher signs in with a BOFFMEDIA account, not a Minecraft one: packs,
// events, entitlement and downloads are all Boffmedia-level facts. Microsoft is
// asked for only when a Minecraft pack is actually installed or launched.

export interface BoffDeviceCode {
  userCode: string;
  verificationUri: string;
  expiresIn: number;
  intervalSeconds: number;
}

export interface BoffAccount {
  id: number;
  username: string;
  mcUuid: string | null;
  /** The website avatar, as an ABSOLUTE url — the API resolves it, because
   *  the column holds relative paths as often as Discord CDN urls and a
   *  relative one resolves against `tauri://localhost` and fetches nothing.
   *  Null when the account never set one: the switcher draws its monogram,
   *  which keeps several accounts distinguishable where a shared default
   *  silhouette would not. */
  avatarUrl: string | null;
  /** What this account may SEE — the Tools grid hides an admin-only tool from
   *  an account without the role. Never a permission: the API refuses the call
   *  either way. Empty for an offline restore, since the roster does not cache
   *  roles (they arrive with the sign-in approval and again from `/me`). */
  roles: string[];
}

/** A row in the Boffmedia account switcher: only `active` has the live session
 *  `authed()` is sending; the rest can be switched to without a browser trip. */
export type BoffAccountEntry = BoffAccount & { active: boolean };

export interface BoffDevicePoll {
  status: "pending" | "approved" | "denied" | "expired";
  user: BoffAccount | null;
}

const MOCK_BOFF_ACCOUNT: BoffAccount = {
  id: 1,
  username: "Trainer",
  mcUuid: MOCK_ACCOUNT.uuid,
  avatarUrl: null,
  // Admin, so that any browser-dev path which DOES adopt this account can reach
  // the admin-only tools. Costs nothing: the account is a fiction that never
  // leaves the renderer, and the real API refuses the calls regardless.
  //
  // Note what this does NOT do today: the boot restore in `state/app.tsx`
  // returns early when `!isDesktop()`, so `dev:renderer` never dispatches
  // `boff/done` and the tool session stays `anonymous`. A `requiredRoles` tool
  // (Steam Keys) is therefore hidden in browser dev — the fail-safe working as
  // designed, but it means that one screen cannot be worked on there.
  roles: ["BOFF_ADMIN"],
};

/** The website this launcher belongs to. Used for the links the launcher hands
 *  to the system browser — a relative URL from a Tauri custom protocol resolves
 *  against `tauri://localhost` and goes nowhere. */
export function webBaseUrl(): string {
  const fromEnv = import.meta.env?.VITE_BOFF_WEB_URL as string | undefined;
  return (fromEnv && fromEnv.trim()) || "https://boffmedia.es";
}

export async function boffDeviceStart(): Promise<BoffDeviceCode> {
  if (!isDesktop()) {
    return {
      userCode: "K7QM-3BXR",
      verificationUri: "https://boffmedia.es/app/autorizar",
      expiresIn: 600,
      intervalSeconds: 2,
    };
  }
  try {
    return await invoke<BoffDeviceCode>("boff_device_start");
  } catch (err) {
    throw asFailure(err);
  }
}

/** One poll. The caller sets the cadence — see the interval the start call
 *  returned — so a ten-minute wait never parks a request anywhere. */
export async function boffDevicePoll(): Promise<BoffDevicePoll> {
  if (!isDesktop()) return { status: "approved", user: MOCK_BOFF_ACCOUNT };
  try {
    return await invoke<BoffDevicePoll>("boff_device_poll");
  } catch (err) {
    throw asFailure(err);
  }
}

/** The stored 30-day session, if it is still live. `null` = sign in again. */
export async function boffSessionRestore(): Promise<BoffAccount | null> {
  if (!isDesktop()) return MOCK_BOFF_ACCOUNT;
  try {
    return await invoke<BoffAccount | null>("boff_session_restore");
  } catch (err) {
    throw asFailure(err);
  }
}

/** Sign out of the ACTIVE Boffmedia account. Resolves to whoever is active
 *  afterwards — another signed-in account is promoted — or null when that was
 *  the last one and BoffSignIn is due. */
export async function boffSignOut(): Promise<BoffAccount | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<BoffAccount | null>("boff_sign_out");
  } catch (err) {
    throw asFailure(err);
  }
}

/** Every signed-in Boffmedia account, active one flagged. Offline and cheap —
 *  reads the roster, never the network. */
export async function boffAccounts(): Promise<BoffAccountEntry[]> {
  if (!isDesktop()) return [{ ...MOCK_BOFF_ACCOUNT, active: true }];
  try {
    return await invoke<BoffAccountEntry[]>("boff_accounts");
  } catch {
    // Degrade to "just the account you are signed in as" rather than blocking
    // the shell on a roster it could not read.
    return [];
  }
}

/** Make a known Boffmedia account active. Swaps the token every API call and the
 *  randomizer send use, so the pack library reloads for the new account. */
export async function boffSwitch(id: number): Promise<BoffAccount> {
  if (!isDesktop()) return MOCK_BOFF_ACCOUNT;
  try {
    return await invoke<BoffAccount>("boff_switch", { id });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Abandon a pending Boffmedia device authorization. Local-only: the server
 *  code expires on its own, and clearing `pending` is what stops a late
 *  approval from being committed by a stray poll. */
export async function boffDeviceCancel(): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("boff_device_cancel");
  } catch {
    /* nothing to abandon is not an error the player can act on */
  }
}

/** Enter OFFLINE mode as the last active Boffmedia account: no network, only
 *  the stored token proving a prior sign-in on this machine. Installed packs
 *  play from the on-disk manifest cache; every API call still fails until the
 *  connection returns. */
export async function boffOffline(): Promise<BoffAccount> {
  if (!isDesktop()) return MOCK_BOFF_ACCOUNT;
  try {
    return await invoke<BoffAccount>("boff_offline");
  } catch (err) {
    throw asFailure(err);
  }
}

/** Re-run `/me` against the stored active Boffmedia token, so a session that
 *  died mid-use surfaces as a sign-in rather than as "packs stopped loading".
 *  Resolves to the live account, or null when the session is gone and
 *  BoffSignIn is due. */
export async function boffRevalidate(): Promise<BoffAccount | null> {
  if (!isDesktop()) return MOCK_BOFF_ACCOUNT;
  try {
    return await invoke<BoffAccount | null>("boff_revalidate");
  } catch (err) {
    throw asFailure(err);
  }
}

/** Signs out of EVERY account and forgets them. Per-account sign-out is
 *  `authRemove`. */
export async function authLogout(): Promise<void> {
  if (!isDesktop()) return;
  await invoke("auth_logout");
}

/** A row in the account switcher. Only the `active` one has a live session
 *  behind it; the rest are names the launcher can resolve on demand. */
export type AccountEntry = Account & { active: boolean };

/** Offline and cheap — reads the roster, never the network. */
export async function authAccounts(): Promise<AccountEntry[]> {
  if (!isDesktop()) return [];
  try {
    return await invoke<AccountEntry[]>("auth_accounts");
  } catch {
    // The switcher degrades to "just the account you are signed in as" rather
    // than blocking the whole shell on a roster it could not read.
    return [];
  }
}

/** Make a known account active. Runs the full refresh chain, so it is as slow
 *  as a silent sign-in — the caller should show progress. */
export async function authSwitch(uuid: string): Promise<Account> {
  if (!isDesktop())
    throw asFailure({
      message:
        "Cambiar de cuenta solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<Account>("auth_switch", { uuid });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Forget one account. Resolves to whoever is active afterwards, or null when
 *  that was the last one and the sign-in screen is due. */
export async function authRemove(uuid: string): Promise<Account | null> {
  if (!isDesktop())
    throw asFailure({
      message: "Quitar cuentas solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<Account | null>("auth_remove", { uuid });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Open Microsoft's page in the SYSTEM browser, with the code pre-filled.
 *  Never navigate the launcher window there: an embedded Microsoft login is
 *  precisely what the device-code flow exists to avoid. */
export async function authOpenVerification(fallbackUrl: string): Promise<void> {
  if (!isDesktop()) {
    window.open(fallbackUrl, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    await invoke("auth_open_verification");
  } catch (err) {
    throw asFailure(err);
  }
}

/** Open an arbitrary external URL in the SYSTEM browser. Unlike
 *  {@link authOpenVerification}, which only opens the pending Microsoft code,
 *  this honours the URL it is given — the Boffmedia device-flow page and the
 *  randomizer event link both live in the API/website, not in `AuthState`. */
export async function openUrl(url: string): Promise<void> {
  if (!isDesktop()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    await invoke("open_url", { url });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Copy text, working in the Tauri webview and in a plain browser tab.
 *  Returns false rather than throwing so the UI can just say "copy failed"
 *  next to a code the user can still select by hand. */
export async function copyText(text: string): Promise<boolean> {
  try {
    // Requires a secure context; tauri://localhost qualifies, but a plain
    // http:// dev server on a LAN address does not — hence the fallback.
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "");
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(el);
      return ok;
    } catch {
      return false;
    }
  }
}

/** Get the stable per-installation ID for telemetry and rollouts.
 *  Returns a random UUID persisted locally. */
export async function getInstallId(): Promise<string> {
  if (!isDesktop()) {
    // Return a mock UUID for browser mode
    return "00000000-0000-0000-0000-000000000000";
  }
  try {
    return await invoke<string>("get_install_id");
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Pack registry ──────────────────────────────────────────────────────────
// The HTTP lives in Rust: minting a pack session needs the Minecraft access
// token for Mojang's join handshake, and that token never crosses this
// boundary. What comes back is already access-filtered by the server.

export type WirePackVersion = {
  id: string;
  name: string;
  /** Null for non-minecraft packs (the API sends null). */
  minecraft: string | null;
  loader: string | null;
  loaderVersion: string | null;
  /** Present for emulator packs — the system the pack targets. */
  emulatorKind?: "mgba" | "melonds" | null;
  fileCount: number;
  /** How many things the player can switch on or off. Optional here because a
   *  cached listing written before this field existed must still parse — the
   *  Rust side has the matching `#[serde(default)]` for the same reason. */
  optionalFeatureCount?: number;
  /** What changed in this version. Optional for the same reason as
   *  `optionalFeatureCount`: a cached listing written before the field existed
   *  must still parse. */
  changelog?: string | null;
  createdAt: string;
};

export type WireGalleryImage = {
  url: string;
  alt?: string | null;
};

export type WirePack = {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  description?: string | null;
  iconUrl: string | null;
  gallery?: WireGalleryImage[];
  accessKind: "public" | "password" | "allowlist";
  /** The game type this pack targets. Always present — the API resolves it. */
  gameType?: "minecraft" | "emulator" | "zomboid" | "stardew";
  /** The Quick Play target — set only for server packs (from the registry).
   *  `port` is absent for a bare SRV host; `host` can be absent on a legacy
   *  `{}` row, which still counts as a server pack (shown "unavailable"). */
  server?: { host?: string | null; port?: number | null } | null;
  latestVersion: WirePackVersion | null;
};

/** Whether the backend is answering, as three states the UI phrases
 *  differently — see the Rust `ServerHealth`. */
export type ServerHealth = {
  status: "ok" | "unreachable" | "down";
  httpStatus: number | null;
  detail: string | null;
};

/** Probe the API. NEVER throws and never needs a session: it is the thing that
 *  has to still work when everything else is failing, including for a player
 *  who never signed in. In a browser there is no Rust side and no API to probe,
 *  so `dev:renderer` reports healthy rather than painting a false alarm over
 *  every screen. */
export async function serverHealth(): Promise<ServerHealth> {
  if (!isDesktop()) return { status: "ok", httpStatus: 200, detail: null };
  try {
    return await invoke<ServerHealth>("server_health");
  } catch (err) {
    // The command itself is infallible on the Rust side, so reaching here means
    // the IPC bridge failed. Reporting "unreachable" is still the honest
    // answer: nothing can be fetched either way.
    return { status: "unreachable", httpStatus: null, detail: String(err) };
  }
}

/** Every pack this UUID may install. Throws an {@link AuthFailure}.
 *  `WirePack`/`WirePackVersion` carry `#[serde(rename_all = "camelCase")]`
 *  on the Rust side, so the payload is already in this shape — mapping it from
 *  snake_case silently produced a library of packs with no version. */
export async function packsList(): Promise<WirePack[]> {
  try {
    return await invoke<WirePack[]>("packs_list");
  } catch (err) {
    throw asFailure(err);
  }
}

/** ISO timestamps of the last launch, keyed by pack id. Never throws: a
 *  missing play history is cosmetic. */
export async function playsGet(): Promise<Record<string, string>> {
  try {
    return await invoke<Record<string, string>>("plays_get");
  } catch {
    return {};
  }
}

/** Total playtime in milliseconds per pack. Never throws: missing playtime is
 *  cosmetic. */
export async function playtimeGet(): Promise<Record<string, number>> {
  try {
    return await invoke<Record<string, number>>("playtime_get");
  } catch {
    return {};
  }
}

/** The manifest to install from — already validated against the generated
 *  schema types on the Rust side, so this is the exact shape the installer
 *  will read. */
export async function packManifest(
  packId: string,
  password?: string,
): Promise<unknown> {
  try {
    return await invoke<unknown>("pack_manifest", {
      packId,
      password: password ?? null,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Emu-M3 — the last-good manifest cached on disk for `slug`, or null when
 *  none was ever stored. Never throws and never hits the network: it is the
 *  offline fallback for {@link packManifest}, letting an installed emulator
 *  pack relaunch with no connection. Browser mode has no cache, so null. */
export async function packManifestCached(
  slug: string,
): Promise<unknown | null> {
  if (!isDesktop()) return null;
  try {
    return (
      (await invoke<unknown | null>("pack_manifest_cache", { slug })) ?? null
    );
  } catch {
    return null;
  }
}

/** Redeem an invite code; resolves to the pack id it unlocked. */
export async function inviteRedeem(code: string): Promise<string> {
  try {
    return await invoke<string>("invite_redeem", { code });
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Install / launch ───────────────────────────────────────────────────────
// Progress and game output arrive as Tauri events, never as return values: an
// install is minutes long and the renderer must paint while it runs.
//
// In a browser there is no Rust side, so the same event names are served by a
// tiny in-process bus that the mock install and launch below publish to. The
// reducer therefore has ONE code path, and `dev:renderer` keeps a moving
// progress bar and a live log.

export const EVENT_INSTALL_PROGRESS = "install://progress";
export const EVENT_INSTALL_DONE = "install://done";
export const EVENT_GAME_LOG = "game://log";
export const EVENT_GAME_STATE = "game://state";
/** Per-file download state while an add-a-mod install is in flight. Separate
 *  from `install://progress`, which describes the ONE pack-wide bar: these
 *  events are row-level and must not put the pack card into "instalando". */
export const EVENT_CONTENT_FILE = "content://file";

/** A tool pack's install progress/outcome — see `tool_packs.rs` and
 *  `ToolManifest.dataPack` in `@boffmedia/tool-kit`. Namespaced `pack://`
 *  rather than reusing `install://` because these describe a single asset
 *  archive for one tool, not a whole modpack instance. */
export const EVENT_PACK_PROGRESS = "pack://progress";
export const EVENT_PACK_DONE = "pack://done";
export const EVENT_PACK_ERROR = "pack://error";

/** One file of an add-a-mod install. `path` is instance-relative, normalised
 *  the same way `instance_content` normalises the paths the Content tab already
 *  holds, so the two can be matched row for row. */
export type ContentFileEvent = {
  slug: string;
  path: string;
  state: "downloading" | "done" | "error";
  error?: string;
};

export type InstallProgressEvent = {
  packId: string;
  phase: InstallPhase;
  fraction: number;
  file: string;
  downloadedBytes: number;
  totalBytes: number;
};

export type InstallDoneEvent = { packId: string };

/** Everything `instance_scan` and `install_pack` can report. `installing` is
 *  absent by design: only the renderer, which holds the progress events, can
 *  know a pack is mid-install. */
export type ScannedInstallState = Exclude<InstallState, { kind: "installing" }>;

export type Unsubscribe = () => void;

type Handler = (payload: never) => void;

const bus = new Map<string, Set<Handler>>();

function busEmit<T>(event: string, payload: T): void {
  for (const fn of bus.get(event) ?? []) (fn as (p: T) => void)(payload);
}

/** Subscribe to a shell event. The returned function is safe to call twice and
 *  safe to call before the underlying `listen` has resolved — which is exactly
 *  what React StrictMode does on every mount in dev. */
function subscribe<T>(
  event: string,
  handler: (payload: T) => void,
): Unsubscribe {
  if (!isDesktop()) {
    const set = bus.get(event) ?? new Set<Handler>();
    bus.set(event, set);
    set.add(handler as Handler);
    return () => {
      set.delete(handler as Handler);
    };
  }

  let stop: Unsubscribe | null = null;
  let cancelled = false;
  void listen<T>(event, (e) => {
    if (!cancelled) handler(e.payload);
  })
    .then((unlisten) => {
      if (cancelled) unlisten();
      else stop = unlisten;
    })
    .catch(() => {
      /* no shell, no events — browser mode is a valid state */
    });

  return () => {
    cancelled = true;
    stop?.();
    stop = null;
  };
}

export const onInstallProgress = (fn: (e: InstallProgressEvent) => void) =>
  subscribe<InstallProgressEvent>(EVENT_INSTALL_PROGRESS, fn);
export const onInstallDone = (fn: (e: InstallDoneEvent) => void) =>
  subscribe<InstallDoneEvent>(EVENT_INSTALL_DONE, fn);
export const onGameLog = (fn: (line: LogLine) => void) =>
  subscribe<LogLine>(EVENT_GAME_LOG, fn);
export const onGameState = (fn: (state: GameState) => void) =>
  subscribe<GameState>(EVENT_GAME_STATE, fn);
export const onContentFile = (fn: (e: ContentFileEvent) => void) =>
  subscribe<ContentFileEvent>(EVENT_CONTENT_FILE, fn);
export const onPackProgress = (fn: (e: ToolPackProgress) => void) =>
  subscribe<ToolPackProgress>(EVENT_PACK_PROGRESS, fn);
export const onPackDone = (fn: (e: ToolPackDoneEvent) => void) =>
  subscribe<ToolPackDoneEvent>(EVENT_PACK_DONE, fn);
export const onPackError = (fn: (e: ToolPackErrorEvent) => void) =>
  subscribe<ToolPackErrorEvent>(EVENT_PACK_ERROR, fn);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const MOCK_PHASES: InstallPhase[] = [
  "resolving",
  "java",
  "libraries",
  "assets",
  "loader",
  "mods",
  "overrides",
  "verifying",
];

const mockStops = new Set<string>();
export async function cancelInstall(packId: string): Promise<boolean> {
  if (isDesktop()) return invoke<boolean>("cancel_install",{packId});
  mockStops.add(packId);
  return true;
}

async function mockInstall(packId: string): Promise<ScannedInstallState> {
  mockStops.delete(packId);
  const total = 1_284_000_000;
  for (const [i, phase] of MOCK_PHASES.entries()) {
    for (let step = 0; step < 4; step++) {
      if (mockStops.delete(packId)) throw {code:"install_stopped"};
      const fraction = (i * 4 + step + 1) / (MOCK_PHASES.length * 4);
      busEmit<InstallProgressEvent>(EVENT_INSTALL_PROGRESS, {
        packId,
        phase,
        fraction,
        file: `${phase}/archivo-${step + 1}`,
        downloadedBytes: Math.round(fraction * total),
        totalBytes: total,
      });
      await sleep(110);
    }
  }
  busEmit<InstallDoneEvent>(EVENT_INSTALL_DONE, { packId });
  return { kind: "installed", versionId: "mock", sizeBytes: total };
}

/** Install or update a pack. `manifest` is what {@link packManifest} returned;
 *  `packId` is only used to address the browser-mode simulation. */
export async function installPack(
  packId: string,
  manifest: unknown,
): Promise<ScannedInstallState> {
  if (!isDesktop()) return mockInstall(packId);
  try {
    return await invoke<ScannedInstallState>("install_pack", { manifest });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Verify, then spawn. Resolves to the OS pid; `game://state` carries the rest,
 *  including the crash exit code the pid alone cannot tell you about. */
export async function launchPack(
  packId: string,
  manifest: unknown,
): Promise<number> {
  if (!isDesktop()) {
    busEmit<GameState>(EVENT_GAME_STATE, { kind: "preparing" });
    await sleep(600);
    await mockInstall(packId);
    busEmit<GameState>(EVENT_GAME_STATE, {
      kind: "running",
      packId, runId: "mock-" + packId,
      pid: 4821,
      since: Date.now(),
    });
    for (const line of mockLogs()) busEmit<LogLine>(EVENT_GAME_LOG, {...line, packId,runId:"mock-"+packId});
    // `?crash=1` replays a crashed session so the diagnosis UI is
    // developable in a browser. Opt-in, because the default mock must still
    // exercise the running state.
    if (new URLSearchParams(location.search).get("crash") === "1") {
      void (async () => {
        await sleep(1200);
        for (const [level, source, text] of MOCK_CRASH_LOG) {
          busEmit<LogLine>(EVENT_GAME_LOG, {
            ts: Date.now(),
            level,
            source,
            text,
          });
        }
        busEmit<GameState>(EVENT_GAME_STATE, {
          kind: "crashed", packId, runId: "mock-" + packId,
          exitCode: 1,
          diagnosis: MOCK_DIAGNOSIS,
        });
      })();
    }
    return 4821;
  }
  try {
    return await invoke<number>("launch_pack", { manifest });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Idempotent: stopping a pack that already exited is the normal race. */
export async function activeGame(): Promise<GameState | null> {
  return isDesktop() ? invoke<GameState | null>("active_game") : null;
}

export async function stopGame(packId: string, runId?: string): Promise<void> {
  if (!isDesktop()) {
    busEmit<GameState>(EVENT_GAME_STATE, { kind: "idle" });
    return;
  }
  try {
    await invoke("stop_game", { packId, runId });
  } catch (err) {
    throw asFailure(err);
  }
}

/** What is on disk for one pack. `latestVersionId` is what turns `installed`
 *  into `outdated`, so omitting it can never offer an update to nothing. */
export async function instanceScan(
  slug: string,
  latestVersionId: string | null,
): Promise<ScannedInstallState> {
  if (!isDesktop()) return { kind: "not-installed" };
  try {
    return await invoke<ScannedInstallState>("instance_scan", {
      slug,
      latestVersionId,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Drop the managed files (mods, config, bin, marker) so the next install
 *  rebuilds them. Saves and options are left alone by the Rust side. A Minecraft
 *  pack first gets a verified copy of mods/ and config/ (kind pre-repair); if
 *  that copy fails nothing is deleted and the error code is repair_backup_failed. */
export async function repairInstance(
  slug: string,
): Promise<ScannedInstallState> {
  if (!isDesktop()) return { kind: "not-installed" };
  try {
    return await invoke<ScannedInstallState>("repair_instance", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Locked vs. user space, and version rollback ────────────────────────────
// The Rust side keeps a MANAGED file set in the instance marker: everything the
// launcher installed. Anything else under `.minecraft` is the player's and is
// never touched, which is what lets an update delete a mod that left the pack
// without eating the minimap they added themselves.
//
// Browser mode gets a module-scoped simulation rather than a constant, so the
// toggle and revert screens are actually developable in `dev:renderer`.

const mockOptional: OptionalFile[] = [
  {
    path: "mods/journeymap.jar",
    name: "journeymap.jar",
    size: 4_200_000,
    enabled: true,
  },
  {
    path: "mods/shaders.jar",
    name: "shaders.jar",
    size: 1_800_000,
    enabled: false,
  },
];

// The FEATURE model, mocked with the three shapes the chooser has to handle: an
// `any` group of independent switches, a `one` radio, and a dependency chain.
// Without a mock this screen could only be built by launching the shell.
const mockGroups: OptionalGroup[] = [
  {
    id: "rendimiento",
    name: "Rendimiento",
    description: "Mejoras de FPS. Recomendado dejarlas activadas.",
    select: "any",
    features: [
      {
        id: "sodium",
        name: "Sodium",
        description:
          "Reescribe el renderizador. Duplica los FPS en la mayoría de equipos.",
        paths: ["mods/sodium.jar"],
        default: true,
        requires: [],
        enabled: true,
        explicit: false,
        size: 1_800_000,
        installed: true,
      },
      {
        id: "iris",
        name: "Iris",
        description: "Necesario para los shaders.",
        paths: ["mods/iris.jar"],
        default: false,
        requires: ["sodium"],
        enabled: false,
        explicit: false,
        size: 2_400_000,
        installed: false,
      },
    ],
  },
  {
    id: "shaders",
    name: "Shaders",
    description: "Solo uno a la vez.",
    select: "atMostOne",
    features: [
      {
        id: "bsl",
        name: "BSL",
        paths: ["shaderpacks/bsl.zip"],
        default: false,
        requires: ["iris"],
        activate: { kind: "shaderpack", file: "shaderpacks/bsl.zip" },
        enabled: false,
        explicit: false,
        size: 412_000_000,
        installed: false,
      },
      {
        id: "complementary",
        name: "Complementary",
        paths: ["shaderpacks/complementary.zip"],
        default: false,
        requires: ["iris"],
        activate: { kind: "shaderpack", file: "shaderpacks/complementary.zip" },
        enabled: false,
        explicit: false,
        size: 380_000_000,
        installed: false,
      },
    ],
  },
];

const mockVersions: RetainedVersion[] = [
  {
    versionId: "mock-3",
    versionName: "1.4.0",
    minecraft: "1.21.4",
    loader: "neoforge",
    loaderVersion: "21.4.30",
    installedAt: new Date(Date.now() - 3_600_000).toISOString(),
    fileCount: 182,
    current: true,
    revertible: true,
  },
  {
    versionId: "mock-2",
    versionName: "1.3.2",
    minecraft: "1.21.4",
    loader: "neoforge",
    loaderVersion: "21.4.30",
    installedAt: new Date(Date.now() - 86_400_000).toISOString(),
    fileCount: 180,
    current: false,
    revertible: true,
  },
];

/** Versions still on this machine, newest first. Never throws: an empty
 *  rollback list is a normal state, not an error worth a red banner. */
export async function instanceVersions(
  slug: string,
): Promise<RetainedVersion[]> {
  if (!isDesktop()) return mockVersions;
  try {
    return await invoke<RetainedVersion[]>("instance_versions", { slug });
  } catch {
    return [];
  }
}

/** One-click rollback. Replays the retained version's recorded file list from
 *  the content-addressed cache, and PINS the instance so the next Play does not
 *  quietly reinstall the version that broke. */
export async function instanceRevert(
  slug: string,
  versionId: string,
  password?: string,
): Promise<ScannedInstallState> {
  if (!isDesktop()) {
    for (const v of mockVersions) v.current = v.versionId === versionId;
    return { kind: "installed", versionId, sizeBytes: 1_284_000_000 };
  }
  try {
    return await invoke<ScannedInstallState>("instance_revert", {
      slug,
      versionId,
      password: password ?? null,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Follow the server's latest version again. */
export async function instanceUnpin(
  slug: string,
): Promise<ScannedInstallState> {
  if (!isDesktop()) return { kind: "not-installed" };
  try {
    return await invoke<ScannedInstallState>("instance_unpin", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** The pack's optional files. Empty before the first install — optional-ness
 *  is a manifest fact the marker remembers, not something the disk can show. */
export async function instanceOptional(slug: string): Promise<OptionalFile[]> {
  if (!isDesktop()) return mockOptional.map((f) => ({ ...f }));
  try {
    return await invoke<OptionalFile[]>("instance_optional", { slug });
  } catch {
    return [];
  }
}

/** Switch one optional file on or off. Applied by the next install, update or
 *  launch — all three run the same payload pass, so there is no apply button. */
export async function instanceOptionalSet(
  slug: string,
  path: string,
  enabled: boolean,
): Promise<OptionalFile[]> {
  if (!isDesktop()) {
    const hit = mockOptional.find((f) => f.path === path);
    if (hit) hit.enabled = enabled;
    return mockOptional.map((f) => ({ ...f }));
  }
  try {
    return await invoke<OptionalFile[]>("instance_optional_set", {
      slug,
      path,
      enabled,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

/** The pack's optional CONTENT model: named groups of features, each with its
 *  effective on/off state.
 *
 *  Distinct from `instanceOptional`, which is the older path-level view and
 *  stays for packs that declare optional files without grouping them.
 *
 *  `manifest` is what makes this work BEFORE the first install, where there is
 *  no marker to read a catalogue from. Pass it on the pre-install screen and
 *  omit it afterwards: an installed instance's marker always wins, because it
 *  records the catalogue of the version actually on disk. */
export async function instanceOptionalModel(
  slug: string,
  manifest?: unknown,
  /** Read the catalogue from `manifest` even when the instance has an install
   *  marker. For authoring a LOCAL pack, where the manifest is the document and
   *  the marker only records the last install — see the command's own note. The
   *  result must be rendered read-only while the two disagree: toggling still
   *  resolves against the marker. */
  preferManifest?: boolean,
): Promise<OptionalGroup[]> {
  if (!isDesktop()) return structuredClone(mockGroups);
  try {
    return await invoke<OptionalGroup[]>("instance_optional_model", {
      slug,
      manifest,
      preferManifest,
    });
  } catch {
    return [];
  }
}

/** Browser-mode graph, shaped like the real one so the three surfaces that
 *  render it can be developed without the shell. Mirrors the two relationships
 *  that made this feature worth building: a shared library with several
 *  dependents, and a cross-feature hard dependency with no `requires` to match. */
function mockModGraph(): ModGraph {
  const yacl = "mods/yet_another_config_lib_v3.jar";
  return {
    jars: [],
    edges: [
      {
        from: "mods/better-clouds.jar",
        to: yacl,
        modId: "yet_another_config_lib_v3",
      },
      {
        from: "mods/controlify.jar",
        to: yacl,
        modId: "yet_another_config_lib_v3",
      },
      { from: "mods/iris.jar", to: "mods/sodium.jar", modId: "sodium" },
    ],
    unresolved: [],
    broken: [
      {
        from: "mods/moreculling.jar",
        to: "mods/cloth-config.jar",
        modId: "cloth_config",
        reason: "disabled",
      },
    ],
    missingRequires: [
      {
        feature: "shaders",
        needs: "sodium",
        fromPath: "mods/iris.jar",
        toPath: "mods/sodium.jar",
        modId: "sodium",
        toIsLibrary: false,
      },
    ],
    dependents: {
      [yacl]: ["mods/better-clouds.jar", "mods/controlify.jar"],
      "mods/sodium.jar": ["mods/iris.jar"],
    },
    ownerOf: {
      "mods/better-clouds.jar": "nubes",
      "mods/iris.jar": "shaders",
      "mods/sodium.jar": "sodium",
    },
  };
}

/** What every jar in the instance declares it provides and requires, read from
 *  the jars themselves.
 *
 *  Not derived from the manifest on purpose — the whole value is catching what
 *  the author did NOT record. `manifest`/`preferManifest` only choose which
 *  catalogue the features are read from, with the same precedence
 *  {@link instanceOptionalModel} uses.
 *
 *  Returns an EMPTY graph rather than throwing when the scan fails: every
 *  surface that renders this is decoration on a screen that must still work.
 *  A pack whose jars cannot be read is a pack you can still play. */
export async function instanceModGraph(
  slug: string,
  manifest?: unknown,
  preferManifest?: boolean,
): Promise<ModGraph> {
  if (!isDesktop()) return mockModGraph();
  try {
    return await invoke<ModGraph>("instance_mod_graph", {
      slug,
      manifest,
      preferManifest,
    });
  } catch {
    return {
      jars: [],
      edges: [],
      unresolved: [],
      broken: [],
      missingRequires: [],
      dependents: {},
      ownerOf: {},
    };
  }
}

/** Switch one FEATURE on or off.
 *
 *  Returns the whole model rather than one row because a toggle is rarely one
 *  feature: a radio group turns its siblings off, and `requires` pulls
 *  dependencies on or takes dependents down. Re-render from what comes back
 *  rather than patching optimistically, or the UI and the disk disagree.
 *
 *  `manifest` serves the pre-install chooser, exactly as in
 *  {@link instanceOptionalModel}. Choosing there is worth more than choosing
 *  later: the install pass reads this state and never downloads what was
 *  declined, so an unwanted 400 MB shaderpack costs nothing at all. */
export async function instanceFeatureSet(
  slug: string,
  featureId: string,
  enabled: boolean,
  manifest?: unknown,
): Promise<FeatureSetResult> {
  if (!isDesktop()) return mockFeatureSet(featureId, enabled);
  try {
    return await invoke<FeatureSetResult>("instance_feature_set", {
      slug,
      featureId,
      enabled,
      manifest,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Browser-mode simulation of `instance_feature_set`, mirroring the SAME rules
 *  the Rust side applies — exclusivity, then the `requires` closure — so the
 *  chooser's behaviour can be developed and reviewed without the shell. */
function mockFeatureSet(featureId: string, enabled: boolean): FeatureSetResult {
  const all = mockGroups.flatMap((g) => g.features);
  const before = new Map(all.map((f) => [f.id, f.enabled]));
  const group = mockGroups.find((g) =>
    g.features.some((f) => f.id === featureId),
  );
  const target = all.find((f) => f.id === featureId);
  if (!group || !target) {
    return {
      groups: structuredClone(mockGroups),
      changed: [],
      missing: [],
      deferred: false,
    };
  }

  if (enabled) {
    if (group.select !== "any") {
      for (const sibling of group.features)
        if (sibling.id !== target.id) sibling.enabled = false;
    }
    target.enabled = true;
    // Transitive requirements, pulled on with it.
    const queue = [...target.requires];
    while (queue.length > 0) {
      const dep = all.find((f) => f.id === queue.pop());
      if (!dep || dep.enabled) continue;
      dep.enabled = true;
      queue.push(...dep.requires);
    }
  } else {
    target.enabled = false;
    // Anything that required it can no longer stand.
    const queue = [target.id];
    while (queue.length > 0) {
      const id = queue.pop()!;
      for (const f of all) {
        if (f.enabled && f.requires.includes(id)) {
          f.enabled = false;
          queue.push(f.id);
        }
      }
    }
    if (group.select === "one" && !group.features.some((f) => f.enabled)) {
      const fallback =
        group.features.find((f) => f.default) ?? group.features[0];
      if (fallback) fallback.enabled = true;
    }
  }

  for (const f of all) f.explicit = f.enabled !== f.default;
  const changed = all
    .filter((f) => before.get(f.id) !== f.enabled)
    .map((f) => f.id);
  const missing = all
    .filter((f) => f.enabled && !f.installed && changed.includes(f.id))
    .flatMap((f) => f.paths);
  return {
    groups: structuredClone(mockGroups),
    changed: changed.sort(),
    missing,
    deferred: false,
  };
}

// ── Publishing a local pack ────────────────────────────────────────────────
// BOFF_ADMIN only, and the API enforces that — these two calls exist on every
// build, and a non-admin simply gets a 403 from the server rather than a hidden
// button that lies about what it would do.

/** The preflight. Validates the manifest locally against the same schema the
 *  server runs, then asks which override blobs are already up there. Uploads
 *  nothing, so it is safe to call every time the screen opens. */
export async function packPublishPlan(
  slug: string,
): Promise<PublishPlan | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<PublishPlan>("pack_publish_plan", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Upload the missing blobs, create (or update) the pack, and add a version.
 *
 *  `publish: false` leaves it as a DRAFT, which is the reviewable path: a draft
 *  is stored and invisible to every launcher until somebody says otherwise. That
 *  split is why this is not one button — creating a version and making it the
 *  one every player downloads are different decisions. */
export async function packPublish(
  slug: string,
  publish: boolean,
): Promise<PublishResult> {
  if (!isDesktop())
    throw new Error("Publicar solo funciona en la app de escritorio.");
  try {
    return await invoke<PublishResult>("pack_publish", { slug, publish });
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Per-instance Java runtime + memory ─────────────────────────────────────
// The numbers are decided in Rust (install/runtime.rs), which is the only side
// that can read physical RAM and the instance marker. What follows is the
// bridge, plus a browser-mode simulation faithful enough that the three-state
// panel is developable in `dev:renderer` — the mock mirrors the SAME formula so
// the UI never learns to expect numbers the shell would not produce.

const MOCK_TOTAL_RAM_MIB = 16384;

/** Mirrors `recommended_heap_mib` in src-tauri/src/install/runtime.rs. Browser
 *  mode only — the desktop build never runs this, and the Rust unit tests are
 *  the authority on the formula. */
function mockRecommend(modCount: number, totalRamMib: number): number {
  const want = 2560 + 12 * Math.min(modCount, 4096);
  const ceiling = Math.min(
    Math.floor((totalRamMib * 3) / 5),
    totalRamMib - 2048,
  );
  const chosen = Math.min(want, ceiling, 16384);
  return Math.max(Math.floor(chosen / 512) * 512, 1024);
}

const mockRuntime: { memory: MemoryChoice; java: JavaChoice; jvm: JvmChoice } = {
  memory: { mode: "inherit" },
  java: { mode: "inherit" },
  jvm: { mode: "inherit" },
};

function mockResolve(): InstanceRuntime {
  const modCount = 214;
  const recommendedMib = mockRecommend(modCount, MOCK_TOTAL_RAM_MIB);
  const globalMemoryMib = MOCK_SETTINGS.memoryMib;

  const [heapMib, memorySource]: [number, RuntimeSource] =
    mockRuntime.memory.mode === "fixed"
      ? [mockRuntime.memory.mib, "override"]
      : mockRuntime.memory.mode === "auto"
        ? [recommendedMib, "auto"]
        : MOCK_SETTINGS.memoryAuto
          ? [recommendedMib, "auto"]
          : [globalMemoryMib, "global"];

  const [javaPath, javaSource]: [string | null, RuntimeSource] =
    mockRuntime.java.mode === "custom"
      ? [mockRuntime.java.path.trim() || null, "override"]
      : mockRuntime.java.mode === "auto"
        ? [null, "override"]
        : [MOCK_SETTINGS.javaPath, "global"];

  // The mock does NOT re-implement the allowlist: `jvmArgsCheck` falls through
  // to a permissive answer in the browser, and the real judging is Rust's. A
  // second grammar in TS would be a second grammar to keep in step.
  const [jvmArgs, jvmSource]: [string[], RuntimeSource] =
    mockRuntime.jvm.mode === "custom"
      ? [mockRuntime.jvm.args, "override"]
      : [MOCK_SETTINGS.jvmArgs, "global"];

  return {
    over: { ...mockRuntime },
    effective: {
      heapMib,
      memorySource,
      javaPath,
      javaSource,
      jvmArgs,
      jvmSource,
      modCount,
      totalRamMib: MOCK_TOTAL_RAM_MIB,
      recommendedMib,
    },
    globalMemoryMib,
    globalMemoryAuto: MOCK_SETTINGS.memoryAuto,
    globalJavaPath: MOCK_SETTINGS.javaPath,
    globalJvmArgs: MOCK_SETTINGS.jvmArgs,
  };
}

/** This pack's Java/memory choice and what it currently resolves to. Never
 *  throws: a runtime panel that cannot render is worse than one showing the
 *  inherited defaults. */
export async function instanceRuntime(slug: string): Promise<InstanceRuntime> {
  if (!isDesktop()) return mockResolve();
  try {
    return await invoke<InstanceRuntime>("instance_runtime", { slug });
  } catch {
    return mockResolve();
  }
}

/** Set this pack's Java and memory choice. Applied by the next install, update
 *  or launch — all three re-resolve, so there is no apply button. */
export async function instanceRuntimeSet(
  slug: string,
  memory: MemoryChoice,
  java: JavaChoice,
  jvm: JvmChoice,
): Promise<InstanceRuntime> {
  if (!isDesktop()) {
    mockRuntime.memory = memory;
    mockRuntime.java = java;
    mockRuntime.jvm = jvm;
    return mockResolve();
  }
  try {
    return await invoke<InstanceRuntime>("instance_runtime_set", {
      slug,
      memory,
      java,
      jvm,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Judge JVM flags without storing them, so the field can mark a bad one as it
 *  is typed rather than after a failed launch. One grammar, in Rust — the
 *  browser fallback accepts everything rather than maintaining a second copy
 *  that could disagree with the one that actually runs. */
export async function jvmArgsCheck(args: string[]): Promise<JvmArgVerdict[]> {
  const permissive = () => args.map((arg) => ({ arg, ok: true, reason: null }));
  if (!isDesktop()) return permissive();
  try {
    return await invoke<JvmArgVerdict[]>("jvm_args_check", { args });
  } catch {
    return permissive();
  }
}

// ── Auto-update ────────────────────────────────────────────────────────────
// The whole updater lives in Rust (src-tauri/src/updates.rs) so the feed host
// can follow BOFF_API_URL like every other API call does. Here there is only
// the bridge.

export const EVENT_UPDATE_PROGRESS = "update://progress";

export type UpdateInfo = {
  version: string;
  currentVersion: string;
  notes: string | null;
  date: string | null;
};

export type UpdateProgressEvent = {
  downloadedBytes: number;
  /** null until the server's Content-Length is known. */
  totalBytes: number | null;
};

/** `null` = up to date (the feed answers 204) or no shell. THROWS a string when
 *  the check itself failed — the startup path swallows that so an offline
 *  player sees nothing, while a manual check can say so. */
export async function updatesCheck(): Promise<UpdateInfo | null> {
  if (!isDesktop()) return null;
  return await invoke<UpdateInfo | null>("updates_check");
}

/** Download + verify + install + relaunch. Never resolves on success — the
 *  process is replaced. Throws a plain string message on failure. */
export async function updatesInstall(): Promise<void> {
  if (!isDesktop())
    throw "Las actualizaciones solo funcionan en la aplicación de escritorio.";
  await invoke("updates_install");
}

export const onUpdateProgress = (fn: (e: UpdateProgressEvent) => void) =>
  subscribe<UpdateProgressEvent>(EVENT_UPDATE_PROGRESS, fn);

/**
 * D3. "This build starts" — the signal that ends an update's trial.
 *
 * It has to come from the RENDERER. Rust's `setup` completing only proves the
 * Rust side came up, and the failure the trial guards against is a build whose
 * window never appears. Calling this is what stops the boot counter reaching
 * two and reverting a perfectly good update, so it is not optional decoration:
 * without it, every successful update is undone on its third launch.
 *
 * Failures are swallowed. A build that cannot write its own health file is not
 * a build that should refuse to run, and the worst case is a spurious revert to
 * a version that also worked.
 */
export async function updatesMarkHealthy(): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("updates_mark_healthy");
  } catch {
    /* see above */
  }
}

/** The version a rollback would return to, or null when nothing is retained. */
export async function updatesRollbackTarget(): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("updates_rollback_target");
  } catch {
    return null;
  }
}

/** Put the retained build back and relaunch into it.
 *
 *  Never resolves on success — the process is replaced, exactly like
 *  `updatesInstall`. Throws a plain string message on failure. */
export async function updatesRollback(): Promise<void> {
  if (!isDesktop())
    throw "Volver a una versión anterior solo funciona en la aplicación de escritorio.";
  await invoke("updates_rollback");
}

// ── Settings ───────────────────────────────────────────────────────────────

export async function settingsGet(): Promise<Settings> {
  if (!isDesktop()) return MOCK_SETTINGS;
  try {
    return await invoke<Settings>("settings_get");
  } catch (err) {
    throw asFailure(err);
  }
}

export async function settingsSet(settings: Settings): Promise<Settings> {
  if (!isDesktop()) return settings;
  try {
    return await invoke<Settings>("settings_set", { settings });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Apply the UI scale to the webview.
 *
 *  Chromium's own zoom, not a CSS transform: it scales text, spacing and icons
 *  together and reflows honestly, where a transform would blur and leave hit
 *  targets where they were. A CSS/rem approach cannot work at all here — every
 *  size in the UI is a hardcoded px value in a Tailwind arbitrary class.
 *
 *  Requires `core:webview:allow-set-webview-zoom` in the capability file. It is
 *  NOT part of Tauri's default webview permission set — which grants only
 *  get-all-webviews, position, size and toggle-devtools — so without it every
 *  call is rejected by the ACL.
 *
 *  Returns false rather than throwing, and NEVER swallows the reason: a
 *  swallowed rejection here is indistinguishable from a working setting, which
 *  is exactly how the missing permission went unnoticed. Boot still proceeds —
 *  a preference is not worth failing on — but the failure is on the record. */
export async function applyUiScale(scale: number): Promise<boolean> {
  if (!isDesktop()) return false;
  try {
    await getCurrentWebview().setZoom(scale);
    return true;
  } catch (err) {
    console.error("No se pudo aplicar la escala de la interfaz", err);
    return false;
  }
}

/** The window is created hidden so the user never sees an unstyled white
 *  flash; this reveals it once React has painted. No-op in a browser. */
export async function revealWindow(): Promise<void> {
  if (!isDesktop()) return;
  try {
    await getCurrentWindow().show();
  } catch {
    /* a visible window is not worth crashing over */
  }
}

/** Minimize the window. No-op in a browser. */
export async function restoreWindow() {
  if (isDesktop()) await getCurrentWindow().unminimize().catch(() => undefined)
}

export async function minimizeWindow(): Promise<void> {
  if (!isDesktop()) return;
  try {
    await getCurrentWindow().minimize();
  } catch {
    /* window control failures are non-fatal */
  }
}

/** Maximize the window. No-op in a browser. */
export async function maximizeWindow(): Promise<void> {
  if (!isDesktop()) return;
  try {
    await getCurrentWindow().maximize();
  } catch {
    /* window control failures are non-fatal */
  }
}

/** Toggle between maximized and restored state. No-op in a browser. */
export async function toggleMaximize(): Promise<void> {
  if (!isDesktop()) return;
  try {
    const win = getCurrentWindow();
    const isMaximized = await win.isMaximized();
    if (isMaximized) {
      await win.unmaximize();
    } else {
      await win.maximize();
    }
  } catch {
    /* window control failures are non-fatal */
  }
}

/** Close the window. No-op in a browser. */
export async function closeWindow(): Promise<void> {
  if (!isDesktop()) return;
  try {
    await getCurrentWindow().close();
  } catch {
    /* window control failures are non-fatal */
  }
}

/** Check if the window is maximized. Returns false in a browser. */
export async function isMaximized(): Promise<boolean> {
  if (!isDesktop()) return false;
  try {
    return await getCurrentWindow().isMaximized();
  } catch {
    return false;
  }
}

// ── Server List Ping (RF-03/RF-04) ─────────────────────────────────────────
// Rust never throws here (status.rs folds every failure into `online: false`),
// so the bridge does not either — a card that cannot ping shows offline, not
// an error state.

export async function serverStatus(
  host: string,
  port?: number,
): Promise<ServerStatus> {
  if (!isDesktop()) return mockServerStatus(host);
  try {
    return await invoke<ServerStatus>("server_status", {
      host,
      port: port ?? null,
    });
  } catch {
    return { online: false, players: null, motd: null, latencyMs: null };
  }
}

// ── Local packs (RF-05..RF-10) ──────────────────────────────────────────────
// A local pack is a full PackManifest, the same document a managed pack
// downloads (spec D3) — install_pack/launch_pack take it as-is. `slug` always
// carries the reserved `local-` prefix (local_packs.rs), which is what keeps
// a local pack from ever addressing a managed one.

export async function localPacksList(): Promise<PackManifest[]> {
  if (!isDesktop()) return mockLocalPacks();
  try {
    return await invoke<PackManifest[]>("local_packs_list");
  } catch {
    return [];
  }
}

export async function localPackGet(slug: string): Promise<PackManifest | null> {
  if (!isDesktop())
    return mockLocalPacks().find((m) => m.pack.slug === slug) ?? null;
  try {
    return await invoke<PackManifest>("local_pack_get", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Create (no existing local slug) or save-in-place (an existing one). The
 *  Rust side assigns a fresh, collision-free `local-` slug for a new pack. */
export async function localPackSave(manifest: unknown): Promise<PackManifest> {
  if (!isDesktop()) return manifest as PackManifest;
  try {
    return await invoke<PackManifest>("local_pack_save", { manifest });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Resolve only once both the instance and the local manifest have committed. */
export async function localPackReplaceFile(
  slug: string, previousVersionId: string, oldPath: string, newPath: string, manifest: unknown,
): Promise<PackManifest> {
  if (!isDesktop()) return localPackSave(manifest);
  try {
    return await invoke<PackManifest>("local_pack_replace_file", {
      slug, previousVersionId, oldPath, newPath, manifest,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

export async function localPackDelete(slug: string): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("local_pack_delete", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Version metadata (local pack pickers) ──────────────────────────────────
// Rust talks to Mojang/Fabric/Quilt/Forge/NeoForge directly — see meta.rs for
// why this does not go through the API like the dashboard's picker does.

export async function minecraftVersions(): Promise<GameVersion[]> {
  if (!isDesktop()) return mockGameVersions();
  try {
    return await invoke<GameVersion[]>("meta_minecraft_versions");
  } catch (err) {
    throw asFailure(err);
  }
}

export async function loaderVersions(
  loader: string,
  minecraft: string,
): Promise<LoaderVersion[]> {
  if (!loader) return [];
  if (!isDesktop()) return mockLoaderVersions();
  try {
    return await invoke<LoaderVersion[]>("meta_loader_versions", {
      loader,
      minecraft,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Mod catalog (RF-11) ────────────────────────────────────────────────────
// Local identification uses the native client. Only the API has the CurseForge key.
export async function curseforgeIdentify(slug: string, hashes: string[]) {
  if (!isDesktop()) return [];
  return invoke<{sha512: string; projectId: string; fileId: string; displayName: string; downloadable: boolean}[]>(
    "curseforge_identify", {slug, hashes},
  );
}

export async function curseforgeProject(id: string) {
  return invoke<ModProject>("curseforge_project", { projectId: Number(id) });
}

export async function curseforgeProjects(ids: string[]) {
  return invoke<ModSearchHit[]>("curseforge_projects", { ids: ids.map(Number) });
}

export async function curseforgeVersions(projectId: string, gameVersion: string, loader?: string) {
  return invoke<ModFile[]>("curseforge_versions", {projectId: Number(projectId), gameVersion, loader});
}

export async function catalogSearch(input: {
  query?: string;
  gameVersion?: string;
  loader?: string;
  projectType?: string;
  sort?: string;
  category?: string;
  page?: number;
  pageSize?: number;
  includeFabricViaConnector?: boolean;
}): Promise<ModSearchPage> {
  if (!isDesktop()) return mockCatalogSearch(input.query, input.projectType);
  try {
    return await invoke<ModSearchPage>("catalog_search", input);
  } catch {
    return { hits: [], total: 0 };
  }
}

export async function catalogCategories(
  projectType: string,
): Promise<CatalogCategory[]> {
  if (!isDesktop()) return mockCatalogCategories();
  try {
    return await invoke<CatalogCategory[]>("catalog_categories", {
      projectType,
    });
  } catch {
    return [];
  }
}

export async function catalogProject(
  projectId: string,
): Promise<ModProject | null> {
  if (!isDesktop()) return mockCatalogProject(projectId);
  try {
    return await invoke<ModProject>("catalog_project", { projectId });
  } catch {
    return null;
  }
}

export async function catalogProjectSummaries(
  ids: string[],
): Promise<ModSearchHit[]> {
  if (!isDesktop())
    return mockCatalogSearch().hits.filter((h) => ids.includes(h.projectId));
  try {
    return await invoke<ModSearchHit[]>("catalog_project_summaries", { ids });
  } catch {
    return [];
  }
}

export async function catalogVersions(
  projectId: string,
  filters: { gameVersion?: string; loader?: string },
  strict = false,
): Promise<ModFile[]> {
  if (!isDesktop()) return mockCatalogVersions(projectId);
  try {
    return await invoke<ModFile[]>("catalog_versions", {
      projectId,
      ...filters,
    });
  } catch (error) {
    if (strict) throw error;
    return [];
  }
}

/** Modrinth publishes sha512 and size with the version, so this costs one
 *  metadata request. A raw URL has no hash to borrow and must be downloaded to
 *  be hashed, which is why it is a separate, slower command. */
export async function catalogResolve(
  source: ResolveSource,
): Promise<ResolvedFile | null> {
  if (!isDesktop()) return mockCatalogResolve(source);
  try {
    if (source.kind === "modrinth") {
      return await invoke<ResolvedFile>("catalog_resolve_modrinth", {
        projectId: source.projectId,
        versionId: source.versionId,
      });
    }
    if (source.kind === "url") {
      return await invoke<ResolvedFile>("catalog_resolve_url", {
        url: source.url,
      });
    }
    if (source.kind === "curseforge") {
      return await invoke<ResolvedFile>("curseforge_resolve", {
        projectId: source.projectId, fileId: source.fileId,
      });
    }
    return null;
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Instance content, files and worlds (pack detail tabs) ──────────────────

/** A file the pack declares, with this instance's view of it. `installed` and
 *  `enabled` are independent: a file can be declared but not yet downloaded,
 *  or downloaded and switched off. */
export type ContentFile = {
  path: string;
  size: number;
  isMod: boolean;
  /** Whether the pack OFFERS the choice — not whether it is currently on. */
  optional: boolean;
  enabled: boolean;
  installed: boolean;
  source:
    | { kind: "url"; url: string }
    | { kind: "modrinth"; versionId: string }
    | { kind: "curseforge"; projectId: number; fileId: number }
    | { kind: "override"; sha512: string };
};

export type DirEntry = {
  path: string;
  name: string;
  isDir: boolean;
  size: number;
  modified: number;
};

export type World = {
  folder: string;
  name: string;
  lastPlayed: number;
  sizeBytes: number;
  gameMode: "survival" | "creative" | "adventure" | "spectator" | "unknown";
  hardcore: boolean;
  version: string | null;
  hasIcon: boolean;
};

export async function instanceContentIcon(slug: string, path: string): Promise<string | null> {
  if (!isDesktop()) return null;
  return invoke<string | null>("instance_content_icon", { slug, path }).catch(() => null);
}

/** What the Content tab renders. Empty before the first install — there is no
 *  marker to read, and a LOCAL pack's own manifest is the fallback the caller
 *  layers on top. */
export async function instanceContent(slug: string): Promise<ContentFile[]> {
  if (!isDesktop()) return mockContent();
  try {
    return await invoke<ContentFile[]>("instance_content", { slug });
  } catch {
    return [];
  }
}

/** A file sitting in the instance that the launcher did not put there. */
export type ExtraFile = {
  /** Instance-relative and WITHOUT the `.disabled` suffix, so a parked file
   *  keeps the same identity it had while enabled. */
  path: string;
  size: number;
  enabled: boolean;
  /** What the renderer asks Modrinth about, to turn a filename into a mod. */
  sha512?: string;
};

/** Content-folder files the marker does not claim — jars the player dropped in
 *  by hand. Kept separate from `instanceContent` because these must never enter
 *  the marker: the moment one did, the stale sweep could delete it. */
export async function instanceExtraFiles(slug: string): Promise<ExtraFile[]> {
  if (!isDesktop()) return mockExtraFiles();
  try {
    return await invoke<ExtraFile[]>("instance_extra_files", { slug });
  } catch {
    return [];
  }
}

/** What the `mods/` folder of an own pack holds that the pack does not say, and
 *  the other way round. Empty when it cannot be read: this warns about a pack,
 *  and must never be the reason it does not open. */
export async function localPackHandMods(slug: string): Promise<HandMod[]> {
  if (!isDesktop()) return mockHandMods();
  try {
    return await invoke<HandMod[]>("local_pack_hand_mods", { slug });
  } catch {
    return [];
  }
}

/** Make a jar of the `mods/` folder part of the pack, in place of `replaces`
 *  when it is another version of a mod the pack already has. */
export async function localPackAdoptMod(
  slug: string, previousVersionId: string, path: string, replaces: string | null, manifest: unknown,
): Promise<PackManifest> {
  if (!isDesktop()) return localPackSave(manifest);
  try {
    return await invoke<PackManifest>("local_pack_adopt_mod", {
      slug, previousVersionId, path, replaces, manifest,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Download files a local pack just gained and place them in its instance,
 *  without a full install pass — so a mod added from the browser is INSTALLED
 *  rather than merely declared.
 *
 *  `previousVersionId` is the manifest version the instance was installed from
 *  BEFORE the edit; the Rust side refuses the shortcut unless the marker still
 *  matches it, because only then is "these files and nothing else are missing"
 *  actually true. Resolves false when it declined or could not finish, which is
 *  not an error: Install/Play remains the path that always works.
 *
 *  Progress arrives as `content://file` events, not as a return value — the
 *  caller does not await this. */
export async function instanceInstallFiles(
  slug: string,
  manifest: unknown,
  paths: string[],
  previousVersionId: string | null,
): Promise<boolean> {
  if (!isDesktop()) return false;
  return await invoke<boolean>("instance_install_files", {
    slug,
    manifest,
    paths,
    previousVersionId,
  });
}

export async function instanceExtraSetEnabled(
  slug: string,
  path: string,
  enabled: boolean,
) {
  if (!isDesktop()) return;
  await invoke("instance_extra_set_enabled", { slug, path, enabled });
}

export async function instanceExtraDelete(slug: string, path: string) {
  if (!isDesktop()) return;
  await invoke("instance_extra_delete", { slug, path });
}

export async function instanceBrowse(
  slug: string,
  rel: string,
): Promise<DirEntry[]> {
  if (!isDesktop()) return mockDirEntries(rel);
  try {
    return await invoke<DirEntry[]>("instance_browse", { slug, rel });
  } catch (err) {
    throw asFailure(err);
  }
}

export async function instanceDeletePath(
  slug: string,
  rel: string,
): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("instance_delete_path", { slug, rel });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Size in bytes of a file or folder in the instance, for the delete
 *  confirmation. Read-only. */
export async function instancePathSize(slug: string, rel: string): Promise<number> {
  if (!isDesktop()) return 48 * 1024 * 1024
  try {
    return await invoke<number>("instance_path_size", { slug, rel })
  } catch (err) {
    throw asFailure(err)
  }
}

/** Reveal a path in the OS file manager. `rel` may be "" for the game folder. */
export async function instanceReveal(slug: string, rel: string): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("instance_reveal", { slug, rel });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Uninstall a MANAGED pack: remove the files the app installed and keep the
 *  player's data (worlds, screenshots, options, saved servers) and the per-pack
 *  choices, so the next library scan reports it "not installed" and a reinstall
 *  restores them. The pack stays in the library and its backups are kept — this
 *  is not the whole-pack deletion `localPackDelete` is.
 *  The caller must not offer this while the game is running. */
export async function instanceDelete(slug: string): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("instance_delete", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Provide a user-required file (e.g., a ROM) to a pack instance. */
export async function provideFile(
  slug: string,
  path: string,
  sourceFile: string,
): Promise<ProvideFileResult> {
  if (!isDesktop()) {
    // Browser mode: mock behavior for testing. If sourceFile contains "wrong",
    // simulate a hash mismatch error.
    if (sourceFile.toLowerCase().includes("wrong")) {
      const err: ProvideFileError = {
        code: "wrong_hash",
        expectedHint: "Test file hint",
        message: "Hash mismatch",
      };
      throw err;
    }
    return { satisfied: true };
  }
  try {
    // The Rust command reads the expected hash/hint from the instance marker,
    // keyed by slug — no pack id or session needed.
    return await invoke<ProvideFileResult>("instance_provide_file", {
      slug,
      path,
      sourceFile,
    });
  } catch (err) {
    throw err as ProvideFileError;
  }
}

/** A screenshot on disk. `rel` is the handle `screenshotImage` takes back. */
export type Screenshot = {
  name: string;
  rel: string;
  size: number;
  modified: number;
};

/** Every screenshot in this instance, newest first. */
export async function instanceScreenshots(slug: string): Promise<Screenshot[]> {
  if (!isDesktop()) return [];
  try {
    return await invoke<Screenshot[]>("instance_screenshots", { slug });
  } catch {
    return [];
  }
}

/** One screenshot as a data: URL, or null if it is gone. Never throws — a
 *  thumbnail that will not load is cosmetic. */
export async function screenshotImage(
  slug: string,
  rel: string,
): Promise<string | null> {
  if (!isDesktop()) return rel;
  try {
    return await invoke<string | null>("screenshot_image", { slug, rel });
  } catch {
    return null;
  }
}

export async function instanceWorlds(slug: string): Promise<World[]> {
  if (!isDesktop()) return mockWorlds();
  try {
    return await invoke<World[]>("instance_worlds", { slug });
  } catch {
    return [];
  }
}

/** Fetch a world's icon as a data: URL, or null if not present. Never throws:
 *  a missing icon is cosmetic. */
export async function worldIcon(
  slug: string,
  folder: string,
): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("world_icon", { slug, folder });
  } catch {
    return null;
  }
}

/** Map Modrinth version ids back to their projects. The install marker records
 *  a version id and nothing else, so this is the only way an installed managed
 *  pack can show a mod's name, icon or author. */
export async function catalogVersionsByIds(ids: string[]): Promise<ModFile[]> {
  if (!isDesktop() || ids.length === 0) return [];
  try {
    return await invoke<ModFile[]>("catalog_versions_by_ids", { ids });
  } catch {
    return [];
  }
}

/** Identify jars by SHA-512. Each returned file carries the hash that was asked
 *  about, so the caller can match an answer back to the file on disk. Hashes
 *  Modrinth does not know are simply absent — a private build is not an error. */
export async function catalogVersionsByHashes(
  hashes: string[],
  strict = false,
): Promise<ModFile[]> {
  if (!isDesktop() || hashes.length === 0) return [];
  try {
    return await invoke<ModFile[]>("catalog_versions_by_hashes", { hashes });
  } catch (error) {
    if (strict) throw error;
    return [];
  }
}

/** Cache a remote icon on disk and return an `asset:` URL the webview may
 *  actually render. In browser mode there is no CSP to work around, so the
 *  original URL is already correct and is handed straight back. Never throws:
 *  a missing icon is cosmetic and the caller falls back on its own. */
/** Where icon failures go. The provider points this at the launcher log; until
 *  it does, and in the browser, it is a no-op.
 *
 *  This exists because a release build has NO devtools: `console.error` is
 *  written to a console nobody can open, so "the icons are blank" had no
 *  observable cause at all. The Logs screen is the diagnostic surface a player
 *  (and whoever is debugging their report) can actually reach. */
let iconFailureSink: ((message: string) => void) | null = null;

export function setIconFailureSink(
  sink: ((message: string) => void) | null,
): void {
  iconFailureSink = sink;
}

/** Reports an icon the WEBVIEW refused, as opposed to one the cache could not
 *  produce. Deliberately separate from the failure above: the cache writing the
 *  file and the webview agreeing to render it are different things, and a bug
 *  in either one shows up as the same blank square. */
export function reportIconFailure(
  attemptedSrc: string,
  remoteUrl: string,
): void {
  // A data: URL carries the whole image; log its head, never the payload.
  const shown =
    attemptedSrc.length > 120 ? `${attemptedSrc.slice(0, 120)}…` : attemptedSrc;
  iconFailureSink?.(
    `El webview rechazó el icono. URL generada: ${shown || "(vacía)"} — origen: ${remoteUrl || "(desconocido)"}`,
  );
}

/** Logged once per session so the shape of the generated URL is on the record.
 *  Every remaining explanation for "the bytes exist but nothing renders" is a
 *  property of this string — the scheme, the MIME — and it has never been
 *  visible anywhere. */
let loggedFirstIconUrl = false;

/** Resolves catalog art to a `data:` URL via the on-disk cache (icons.rs).
 *  Nothing here touches the asset protocol: data: URLs need no scope, which is
 *  the property the previous two icon systems lacked. */
export async function iconSrc(url: string): Promise<string | null> {
  if (!isDesktop()) return url;
  try {
    const data = await invoke<string>("icon_cache", { url });
    if (!loggedFirstIconUrl) {
      loggedFirstIconUrl = true;
      const head = data.slice(0, data.indexOf(",") + 1);
      iconFailureSink?.(
        `Diagnóstico: primer icono servido como ${head}… (${data.length} caracteres)`,
      );
    }
    return data;
  } catch (err) {
    // Non-fatal — the caller falls back to the remote URL — but not silent.
    // Three different faults (the command missing, the download failing, the
    // cache being unwritable) all present as a blank square, and only this
    // message tells them apart.
    const detail = (err as { message?: string })?.message ?? String(err);
    console.error("icon_cache failed for", url, err);
    iconFailureSink?.(`No se pudo cachear el icono ${url}: ${detail}`);
    return null;
  }
}

/** Opens the native save dialog itself (no file-picker plugin on this side of
 *  the boundary); resolves to the chosen path, or throws if the player
 *  cancelled. */
export async function exportMrpack(slug: string): Promise<MrpackExportReport> {
  if (!isDesktop())
    throw asFailure({
      message: "La exportación solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<MrpackExportReport>("export_mrpack", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Like {@link exportMrpack}, but drops every file whose `env.server` is
 *  "unsupported" — a server-ready pack minus the client-only mods. Same native
 *  save dialog; resolves to the chosen path, or throws if cancelled. */
export async function exportServerMrpack(
  slug: string,
): Promise<MrpackExportReport> {
  if (!isDesktop())
    throw asFailure({
      message: "La exportación solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<MrpackExportReport>("export_server_mrpack", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

export const EVENT_PACK_JOB_PROGRESS = "pack-job-progress";

export type PackJobKind = "mrpack" | "serverMrpack" | "serverZip" | "duplicate";

/** One event for every long pack job. `total` is 0 until the job knows it. */
export type PackJobProgressEvent = {
  slug: string;
  job: PackJobKind;
  done: number;
  total: number;
  file: string;
};

export type PackJobSkippedFile = { path: string; reason: string };

/** What an `.mrpack` export produced; `skipped` lists worlds, icon or gallery
 *  images that could not be bundled. */
export type MrpackExportReport = {
  path: string;
  skipped: PackJobSkippedFile[];
  /** How many of `skipped` are mods Modrinth marks client-only (server export). */
  clientOnly: number;
  /** Files whose Modrinth version its author withdrew: exported from this
   *  machine's copy, and broken for anyone who installs the pack. */
  withdrawn: string[];
};

export type ServerZipReport = {
  path: string;
  fileCount: number;
  totalBytes: number;
  skipped: PackJobSkippedFile[];
  clientOnly: number;
  minecraft: string;
  loader: string | null;
  loaderVersion: string | null;
  worldFolder: string | null;
};

export const onPackJobProgress = (fn: (e: PackJobProgressEvent) => void) =>
  subscribe<PackJobProgressEvent>(EVENT_PACK_JOB_PROGRESS, fn);

/** Asks the running export or duplicate for `slug` to stop. The job itself
 *  rejects with its "cancelada" message once it has cleaned up. */
export async function cancelPackJob(slug: string): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke<void>("pack_job_cancel", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** The other server shape: a CurseForge-style unzip-and-run directory, jars
 *  included, with a start script that installs the modloader server on first
 *  boot. {@link exportServerMrpack} ships URLs and needs mrpack-install or a
 *  host panel to do anything; this ships bytes and needs nothing. Minutes and
 *  hundreds of megabytes, hence the progress event. */
export async function exportServerZip(slug: string): Promise<ServerZipReport> {
  if (!isDesktop())
    throw asFailure({
      message: "La exportación solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<ServerZipReport>("export_server_zip", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Fork a local pack: new manifest, new slug, and a copy of the installed
 *  files. Local packs only — see the Rust side for why a managed pack cannot
 *  be duplicated in place. */
export type DuplicateOptions = {
  name: string;
  summary?: string;
  description?: string;
  /** `null` removes the server address from the copy. */
  server: { host: string; port?: number } | null;
  /** "keep" = the source's icon, "none" = no icon, `{path}` = a picked image. */
  icon: "keep" | "none" | { path: string };
  copyWorlds: boolean;
  copyConfig: boolean;
  copyScreenshots: boolean;
};

export async function localPackDuplicate(
  slug: string,
  options: DuplicateOptions,
): Promise<PackManifest> {
  if (!isDesktop())
    throw asFailure({
      message: "Duplicar solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<PackManifest>("local_pack_duplicate", { slug, options });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Native image picker: the chosen path, or `null` if cancelled (always `null`
 *  in the browser, where there is no native dialog). */
export async function pickImageFile(): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("pick_image_file");
  } catch (err) {
    throw asFailure(err);
  }
}

export type Backup = {
  id: string;
  kind: "instance" | "world" | "pre-update" | "pre-repair";
  label: string;
  createdAt: string;
  world?: string;
  sizeBytes: number;
};

/** Snapshot the whole instance, or one world when `world` names a save folder. */
export async function backupCreate(
  slug: string,
  label: string,
  world?: string,
): Promise<Backup> {
  if (!isDesktop())
    throw asFailure({
      message: "Las copias solo funcionan en la aplicación de escritorio.",
    });
  try {
    return await invoke<Backup>("backup_create", {
      slug,
      world: world ?? null,
      label,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

export async function backupList(slug: string): Promise<Backup[]> {
  if (!isDesktop()) return [];
  try {
    return await invoke<Backup[]>("backup_list", { slug });
  } catch {
    // A listing that throws would leave the panel stuck on its spinner; an
    // empty list at least renders the "no backups yet" state.
    return [];
  }
}

export async function backupRestore(slug: string, id: string): Promise<void> {
  if (!isDesktop())
    throw asFailure({
      message: "Las copias solo funcionan en la aplicación de escritorio.",
    });
  try {
    await invoke("backup_restore", { slug, id });
  } catch (err) {
    throw asFailure(err);
  }
}

export async function backupDelete(slug: string, id: string): Promise<void> {
  if (!isDesktop())
    throw asFailure({
      message: "Las copias solo funcionan en la aplicación de escritorio.",
    });
  try {
    await invoke("backup_delete", { slug, id });
  } catch (err) {
    throw asFailure(err);
  }
}

export type ImportMrpackResult = {
  manifest: PackManifest;
  /** True when the imported pack's name collided with one already in the
   *  library and was given a suffix — show a non-blocking notice, never a
   *  silent rename. */
  renamed: boolean;
};

/** Opens the native file-picker itself; throws if the player cancelled, the
 *  file was not a valid .mrpack, or its loader is unsupported. Accepts both a
 *  pack this launcher exported and a plain Modrinth one, which the Rust side
 *  converts. */
export async function importMrpack(): Promise<ImportMrpackResult> {
  if (!isDesktop())
    throw asFailure({
      message: "La importación solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<ImportMrpackResult>("import_mrpack");
  } catch (err) {
    throw asFailure(err);
  }
}

/** Import straight off Modrinth. `source` may be a modpack page URL, a version
 *  URL, a bare project slug, or a direct link to a .mrpack. Downloading happens
 *  on the Rust side, so no CSP allowance is needed for the CDN. */
export async function importMrpackUrl(
  source: string,
): Promise<ImportMrpackResult> {
  if (!isDesktop())
    throw asFailure({
      message: "La importación solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<ImportMrpackResult>("import_mrpack_url", {
      url: source,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Local pack metadata (icon & gallery) ──────────────────────────────────

/** Open the native image picker and set a local pack's icon. Resolves to
 *  `true` when a file was chosen, `false` if the player cancelled. */
export async function localPackIconSet(slug: string): Promise<boolean> {
  if (!isDesktop()) return false;
  try {
    return await invoke<boolean>("local_pack_icon_set", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Clear a local pack's icon. */
export async function localPackIconClear(slug: string): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("local_pack_icon_clear", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Get a local pack's icon as a data: URL, or null if not set. */
export async function localPackIcon(slug: string): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("local_pack_icon", { slug });
  } catch {
    return null;
  }
}

/** List gallery images for a local pack (filenames in gallery/ dir). */
export async function localPackGalleryList(slug: string): Promise<string[]> {
  if (!isDesktop()) return [];
  try {
    return await invoke<string[]>("local_pack_gallery_list", { slug });
  } catch {
    return [];
  }
}

/** Open the native image picker and add the chosen image to a local pack's
 *  gallery. Resolves to the stored filename, or `null` if cancelled. */
export async function localPackGalleryAdd(
  slug: string,
): Promise<string | null> {
  if (!isDesktop())
    throw asFailure({
      message: "Solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<string | null>("local_pack_gallery_add", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Remove an image from a local pack's gallery. */
export async function localPackGalleryRemove(
  slug: string,
  filename: string,
): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("local_pack_gallery_remove", { slug, filename });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Get a gallery image as a data: URL, or null if not found. */
export async function localPackGalleryImage(
  slug: string,
  filename: string,
): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("local_pack_gallery_image", {
      slug,
      filename,
    });
  } catch {
    return null;
  }
}

// ── Local pack worlds (bundled in pack, extracted on first install) ───────

/** Open the native .zip picker and add the chosen archive as a bundled world
 *  under `folder`. Resolves to `true` when added, `false` if cancelled. */
export async function localPackWorldAddZip(
  slug: string,
  folder: string,
): Promise<boolean> {
  if (!isDesktop())
    throw asFailure({
      message: "Solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<boolean>("local_pack_world_add_zip", { slug, folder });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Promote an installed world into a local pack's bundled worlds. */
export async function localPackWorldPromote(
  slug: string,
  worldFolder: string,
): Promise<void> {
  if (!isDesktop())
    throw asFailure({
      message: "Solo funciona en la aplicación de escritorio.",
    });
  try {
    await invoke("local_pack_world_promote", { slug, worldFolder });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Remove a bundled world from a local pack. */
export async function localPackWorldRemove(
  slug: string,
  folder: string,
): Promise<void> {
  if (!isDesktop()) return;
  try {
    await invoke("local_pack_world_remove", { slug, folder });
  } catch (err) {
    throw asFailure(err);
  }
}

// ── Emulators ──────────────────────────────────────────────────────────────

/** Get the current status of an emulator (resolved path and source, or stale override). */
export async function emulatorStatus(kind: "mgba" | "melonds"): Promise<any> {
  if (!isDesktop()) return mockEmulatorStatus(kind);
  try {
    return await invoke("emulator_status", { kind });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Set an override path for an emulator. */
export async function emulatorSetPath(
  kind: "mgba" | "melonds",
  path: string,
): Promise<any> {
  if (!isDesktop()) return mockEmulatorStatus(kind);
  try {
    return await invoke("emulator_set_path", { kind, path });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Clear the override path for an emulator (fall back to auto-detection). */
export async function emulatorClearPath(
  kind: "mgba" | "melonds",
): Promise<any> {
  if (!isDesktop()) return mockEmulatorStatus(kind);
  try {
    return await invoke("emulator_clear_path", { kind });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Get the list of configured ROM directories. */
export async function romDirsGet(): Promise<string[]> {
  if (!isDesktop()) return mockRomDirs;
  try {
    return await invoke<string[]>("rom_dirs_get");
  } catch {
    return [];
  }
}

/** Add a ROM directory to the search list. */
export async function romDirsAdd(dir: string): Promise<string[]> {
  if (!isDesktop()) {
    if (!mockRomDirs.includes(dir)) mockRomDirs.push(dir);
    return [...mockRomDirs];
  }
  try {
    return await invoke<string[]>("rom_dirs_add", { dir });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Remove a ROM directory from the search list. */
export async function romDirsRemove(dir: string): Promise<string[]> {
  if (!isDesktop()) {
    const idx = mockRomDirs.indexOf(dir);
    if (idx >= 0) mockRomDirs.splice(idx, 1);
    return [...mockRomDirs];
  }
  try {
    return await invoke<string[]>("rom_dirs_remove", { dir });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Scan for user-provided files in the player's ROM library. */
export async function instanceUserFilesScan(slug: string): Promise<any> {
  if (!isDesktop()) return mockInstanceUserFilesScan(slug);
  try {
    return await invoke("instance_user_files_scan", { slug });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Open a native file picker. Resolves to the chosen file path, or null if cancelled. */
export async function filePicker(): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("file_picker");
  } catch {
    return null;
  }
}

/** A file from the player's disk, hashed and stored in the local blob store,
 *  ready to become a pack entry (`source` is an `override` blob reference). */
export type LocalFilePrepared = {
  fileName: string;
  sha512: string;
  fileSize: number;
  source: unknown;
};

/** «Archivo del ordenador»: with a `path` (a dropped file) it prepares that
 *  file; without one it opens the native .jar/.zip picker. Resolves to null
 *  when the player cancels the picker. */
export async function localFilePrepare(
  path?: string,
): Promise<LocalFilePrepared | null> {
  if (!isDesktop())
    throw asFailure({
      message: "Solo funciona en la aplicación de escritorio.",
    });
  try {
    return await invoke<LocalFilePrepared | null>("local_file_prepare", {
      path: path ?? null,
    });
  } catch (err) {
    throw asFailure(err);
  }
}

/** Files dragged over the window. `enter`/`over` carry no paths worth acting on;
 *  `drop` carries the absolute paths. No-op in a browser, where there is no
 *  native drag-drop event (and no path to read). */
export type FileDropEvent =
  | { type: "enter" | "over" | "leave" }
  | { type: "drop"; paths: string[] };

export function onFileDrop(handler: (event: FileDropEvent) => void): Unsubscribe {
  if (!isDesktop()) return () => {};
  let stop: Unsubscribe | null = null;
  let cancelled = false;
  void getCurrentWebview()
    .onDragDropEvent((e) => {
      if (cancelled) return;
      const p = e.payload;
      if (p.type === "drop") handler({ type: "drop", paths: p.paths });
      else if (p.type === "leave") handler({ type: "leave" });
      else handler({ type: p.type });
    })
    .then((unlisten) => {
      if (cancelled) unlisten();
      else stop = unlisten;
    })
    .catch(() => {
      /* no shell, no drag events */
    });
  return () => {
    cancelled = true;
    stop?.();
  };
}

/** Open a native folder picker. Resolves to the chosen folder path, or null if cancelled. */
export async function folderPicker(): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("folder_picker");
  } catch {
    return null;
  }
}

/** Native SAVE dialog (the pickers above are open dialogs). Resolves to the
 *  chosen absolute path, or null if the user cancelled.
 *
 *  `filters` are `[label, extensions]` pairs, e.g. `[["NBT", ["nbt"]]]`. */
export async function saveDialog(
  suggestedName: string,
  filters?: Array<[string, string[]]>,
): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("save_dialog", {
      suggestedName,
      filters,
    });
  } catch {
    return null;
  }
}

/** One proxied tool API call. The renderer never talks to the API directly:
 *  the launcher's session is a JWT in the OS credential store, which the webview
 *  cannot read, so Rust attaches the bearer (see `tool_api.rs`).
 *
 *  Rejects with the serialised `ApiError` shape (`{message, needs_signin, code}`)
 *  — `tool-host.ts` translates that into `ToolApiError` so tool code sees the
 *  same failure type it does on the web. */
export async function toolApiRequest<T = unknown>(request: {
  path: string;
  method?: string;
  body?: unknown;
  query?: Record<string, string>;
  auth?: "optional" | "required";
}): Promise<T> {
  return await invoke<T>("tool_api_request", { request });
}

/** Where the API lives, for the `apiUrl` capability — the ABSOLUTE base a
 *  download link is built on. Cached because a url builder cannot await, and
 *  asked of Rust because only Rust reads the runtime `BOFF_API_URL`: anything
 *  baked into this bundle is fixed at build time, so a shell pointed at a
 *  staging API would otherwise hand out production links.
 *
 *  Until `loadToolApiBaseUrl()` resolves — and in browser dev mode, which has no
 *  Rust side — this falls back to the build-time value, which is the right
 *  answer in every ordinary build and merely a stale one in the odd case. */
let toolApiBase: string | null = null;

export function toolApiBaseUrl(): string {
  if (toolApiBase) return toolApiBase;
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  if (configured && configured.trim()) return configured.trim().replace(/\/+$/, "");
  return import.meta.env.DEV ? "http://localhost:34301" : "https://api.boffmedia.es";
}

/** Called once at boot. Best-effort: a failure leaves the fallback above in
 *  place rather than blocking a shell that is otherwise fine. */
export async function loadToolApiBaseUrl(): Promise<void> {
  if (!isDesktop()) return;
  try {
    const base = await invoke<string>("tool_api_base_url");
    if (base && base.trim()) toolApiBase = base.trim().replace(/\/+$/, "");
  } catch {
    // Keep the fallback.
  }
}

/** One proxied tool API call whose answer arrives in pieces (server-sent
 *  events). Rust reads the stream and forwards each `data:` frame's parsed JSON
 *  over an IPC channel; this resolves once the stream ends.
 *
 *  Not a variant of `toolApiRequest`: that one returns the whole body, which
 *  for a stream means one delivery after the job has already finished. */
export async function toolApiStream<T = unknown>(
  request: {
    path: string;
    method?: string;
    body?: unknown;
    query?: Record<string, string>;
    auth?: "optional" | "required";
  },
  onMessage: (data: T) => void,
): Promise<void> {
  const channel = new Channel<T>();
  channel.onmessage = onMessage;
  await invoke<void>("tool_api_stream", { request, onMessage: channel });
}

// ── Tool data (tool_db.rs) ─────────────────────────────────────────────────
// Documents cross as JSON TEXT in both directions: the Rust side stores them
// opaquely on purpose, so the shell never has to know a tool's shape.

export type ToolDocRow = { id: string; value: string; updatedAt: number };

export type ToolOutboxRow = {
  opId: string;
  ns: string;
  method: string;
  path: string;
  body?: unknown;
  dedupeKey?: string | null;
  createdAt: number;
  attempts: number;
  lastError?: string | null;
};

export type ToolFlushWire = {
  sent: number;
  rejected: Array<{ opId: string; ns: string; path: string; status: number; message: string }>;
  remaining: number;
  stopped?: string | null;
};

export function toolDbGet(ns: string, collection: string, id: string): Promise<string | null> {
  return invoke<string | null>("tool_db_get", { ns, collection, id });
}

export function toolDbPut(
  ns: string,
  collection: string,
  id: string,
  value: string,
): Promise<void> {
  return invoke("tool_db_put", { ns, collection, id, value });
}

export function toolDbRemove(ns: string, collection: string, id: string): Promise<void> {
  return invoke("tool_db_remove", { ns, collection, id });
}

export function toolDbList(ns: string, collection: string): Promise<ToolDocRow[]> {
  return invoke<ToolDocRow[]>("tool_db_list", { ns, collection });
}

export function toolDbClear(ns: string, collection: string): Promise<void> {
  return invoke("tool_db_clear", { ns, collection });
}

export function toolOutboxEnqueue(op: {
  ns: string;
  method: string;
  path: string;
  body?: unknown;
  dedupeKey?: string;
}): Promise<string> {
  return invoke<string>("tool_outbox_enqueue", { op });
}

export function toolOutboxPending(ns?: string): Promise<ToolOutboxRow[]> {
  return invoke<ToolOutboxRow[]>("tool_outbox_pending", { ns: ns ?? null });
}

/** Replay the queue. `ns` omitted flushes every tool's — what the shell does
 *  when the API comes back, since one connection returning fixes all of them. */
export function toolOutboxFlush(ns?: string): Promise<ToolFlushWire> {
  return invoke<ToolFlushWire>("tool_outbox_flush", { ns: ns ?? null });
}

/** Chunked write session for tool exports. A Schematic Compat `.prefab` can run
 *  to multiple GB, so the payload is pushed chunk by chunk instead of crossing
 *  the IPC boundary as one message. Errors propagate (unlike the pickers): a
 *  failed disk write must not look like a completed save. */
export const saveStream = {
  async begin(path: string): Promise<string> {
    try {
      return await invoke<string>("save_stream_begin", { path });
    } catch (err) {
      throw asFailure(err);
    }
  },
  async chunk(token: string, chunk: Uint8Array): Promise<void> {
    try {
      // Tauri v2 serialises a number[] for Vec<u8>; the copy is per-chunk, not
      // per-file, which is what keeps peak memory flat.
      await invoke("save_stream_chunk", { token, chunk: Array.from(chunk) });
    } catch (err) {
      throw asFailure(err);
    }
  },
  async finish(token: string): Promise<void> {
    try {
      await invoke("save_stream_finish", { token });
    } catch (err) {
      throw asFailure(err);
    }
  },
  async abort(token: string): Promise<void> {
    try {
      await invoke("save_stream_abort", { token });
    } catch (err) {
      throw asFailure(err);
    }
  },
};

/** Get the emulator ROM slot's instance-relative path for a pack.
 *  Returns null for non-emulator packs or when the marker is not yet written. */
export async function instanceRomSlot(slug: string): Promise<string | null> {
  if (!isDesktop()) return null;
  try {
    return await invoke<string | null>("instance_rom_slot", { slug });
  } catch {
    return null;
  }
}

// ── Tool asset packs (tool_packs.rs) ────────────────────────────────────────
// Wrappers for the pack manager a tool opts into via `ToolManifest.dataPack`
// (`@boffmedia/tool-kit`). Every one of these is meaningless in a browser tab
// — dev:renderer reaches assets through the Vite proxy, not a Rust cache — so
// each falls back to the "nothing installed, nothing reachable" answer rather
// than throwing, except `install`, which a caller can only have reached by
// acting on a gate that should never have rendered outside the shell.

/** Installed + available versions for one tool's data pack, per
 *  `ToolManifest.dataPack.id`. Never rejects: an unreachable index resolves
 *  with `available: null, source: "offline"` (see `tool_packs.rs`). */
export async function toolPacksStatus(tool: string): Promise<ToolPackStatus> {
  if (!isDesktop()) return { installed: null, available: null, source: "offline" };
  return await invoke<ToolPackStatus>("tool_packs_status", { tool });
}

/** Start (or resume) downloading a tool's data pack. Progress arrives via
 *  `onPackProgress`/`onPackDone`/`onPackError`, not this promise's resolution
 *  — it settles once the request is accepted, not once the pack is ready. */
export async function toolPacksInstall(tool: string): Promise<void> {
  if (!isDesktop()) {
    throw new Error("El gestor de packs solo está disponible dentro de la app de escritorio.");
  }
  await invoke("tool_packs_install", { tool });
}

/** Cancel an install in flight. A no-op (not an error) if none is running. */
export async function toolPacksCancel(tool: string): Promise<void> {
  if (!isDesktop()) return;
  await invoke("tool_packs_cancel", { tool });
}

/** Delete an installed pack entirely, reverting the tool to the asset cache. */
export async function toolPacksRemove(tool: string): Promise<void> {
  if (!isDesktop()) return;
  await invoke("tool_packs_remove", { tool });
}

/** Every tool pack currently on disk — what the Settings Storage section
 *  lists. */
export async function toolPacksList(): Promise<ToolPackSummary[]> {
  if (!isDesktop()) return [];
  return await invoke<ToolPackSummary[]>("tool_packs_list");
}

/** Bytes currently held by the `boffasset://` disk cache (loose, per-file
 *  assets — separate from any installed pack). */
export async function assetCacheBytes(): Promise<number> {
  if (!isDesktop()) return 0;
  return await invoke<number>("asset_cache_bytes");
}

/** Empty the `boffasset://` disk cache. Does not touch installed packs. */
export async function assetCacheClear(): Promise<void> {
  if (!isDesktop()) return;
  await invoke("asset_cache_clear");
}

// ── Randomizer Functions ───────────────────────────────────────────────────

export type RandomizerAssignment = {
  eventId: string;
  status: "pending" | "claimed" | "patched" | "verified";
  cleanRomSha512: string;
  outputSha512?: string;
};

/** Get the player's assignment for a pack's active randomizer event.
 *  Returns null if the pack has no active event (404).
 *  Status comes back as pending/claimed on first call, automatically claimed. */
export async function getRandomizerAssignment(
  packId: string,
): Promise<RandomizerAssignment | null> {
  if (!isDesktop()) {
    return {
      eventId: "mock-event-123",
      status: "claimed",
      cleanRomSha512: "abc123def456",
      outputSha512: undefined,
    };
  }
  try {
    return await invoke<RandomizerAssignment>("randomizer_get_assignment", {
      packId,
    });
  } catch (err: any) {
    // 404 means no active event for this pack
    if (err?.code === "not_found" || err?.message?.includes("404")) {
      return null;
    }
    throw err;
  }
}

/** Hash a file locally (SHA-512). */
export async function hashFile(filePath: string): Promise<string> {
  if (!isDesktop()) {
    // Browser mock: return a dummy hash
    return "a".repeat(128);
  }
  try {
    return await invoke<string>("hash_file", { path: filePath });
  } catch (err) {
    throw err;
  }
}

export type RandomizerRomResult = {
  outputPath: string;
  outputSha512: string;
};

/** Download the player's randomized ROM. The server generates it on first
 *  request and streams it; Rust streams it to a temp file, verifies it against
 *  the `x-output-sha512` header and deletes the temp on any failure. `romPath`
 *  is the instance ROM slot, from which the output extension (.gba/.nds) is
 *  derived. Returns the temp path + verified SHA-512 — the ROM is NOT yet placed
 *  in the instance; call {@link randomizerPlaceRom} for that. */
export async function downloadRandomizerRom(
  eventId: string,
  romPath?: string | null,
): Promise<RandomizerRomResult> {
  if (!isDesktop()) {
    return {
      outputPath: `/tmp/randomized_mock_${eventId}.gba`,
      outputSha512: "b".repeat(128),
    };
  }
  return await invoke<RandomizerRomResult>("randomizer_download_rom", {
    eventId,
    romPath,
  });
}

/** Place a downloaded randomized ROM into the instance ROM slot AND update the
 *  marker's expected sha512 + size together — the marker is written only AFTER
 *  the file is on disk, so it can never claim a hash for a file that is not
 *  there. Re-verifies the temp file against `expectedSha512` before touching the
 *  instance. */
export async function randomizerPlaceRom(
  slug: string,
  tempPath: string,
  romPath: string,
  expectedSha512: string,
): Promise<void> {
  if (!isDesktop()) return;
  await invoke("randomizer_place_rom", {
    slug,
    tempPath,
    romPath,
    expectedSha512,
  });
}

/** Whether the instance's ROM slot actually holds a file on disk — a real
 *  presence check, not a marker inference. Never throws: a missing ROM reads as
 *  "not present". */
export async function randomizerRomPresent(slug: string): Promise<boolean> {
  if (!isDesktop()) return false;
  try {
    return await invoke<boolean>("randomizer_rom_present", { slug });
  } catch {
    return false;
  }
}

// ── Mock emulator functions (browser mode) ─────────────────────────────────

let mockRomDirs: string[] = [];

function mockEmulatorStatus(kind: "mgba" | "melonds"): any {
  if (kind === "melonds") {
    return {
      resolved: {
        path: "C:\\Games\\EmuDeck\\Emulators\\melonDS\\melonDS.exe",
        source: "emudeck",
      },
    };
  }
  // mgba: unresolved for demo purposes
  return {};
}

function mockInstanceUserFilesScan(slug: string): any {
  if (slug === "test-emulator") {
    return {
      satisfied: [],
      stillMissing: ["roms/pokered.gba"],
    };
  }
  return { satisfied: [], stillMissing: [] };
}

// Local player profiles (Dev)
export type PlayerChoices = Record<string, string>
export interface SharedProfile { version: 1 | 2; choices: PlayerChoices }
export async function deviceReport(slug?:string,refresh=false) {
  if (!import.meta.env.VITE_DEV_BRAND || !isDesktop()) throw new Error("invalid")
  return invoke<import("./components/pack/deviceModel").Device>("device_report",{slug:slug??null,refresh})
}
export interface PlayerProfileView {
  tuning?: Record<string,{group:string; min:number; max:number; step:number; labels:string[]; now:string; presets:PlayerChoices}>
  revision: string
  current: PlayerChoices
  options: Record<string, string[]>
  undo: PlayerChoices | null
  recommendation: SharedProfile | null
}
export type ProfileAction =
  | { kind: "read" }
  | { kind: "apply" | "recommend"; revision: string; choices: PlayerChoices }
  | { kind: "undo"; revision: string }

export async function playerProfiles(slug: string, action: ProfileAction): Promise<PlayerProfileView> {
  if (!import.meta.env.VITE_DEV_BRAND || !isDesktop()) throw new Error("invalid")
  return invoke<PlayerProfileView>("player_profiles", { slug, action })
}

export async function exportProfile(profile: SharedProfile): Promise<boolean> {
  const path = await saveDialog("boffmedia-profile.json", [["JSON", ["json"]]])
  if (!path) return false
  if (!path.toLowerCase().endsWith(".json")) throw new Error("invalid")
  const token = await saveStream.begin(path)
  try {
    await saveStream.chunk(token, new TextEncoder().encode(JSON.stringify(profile, null, 2)))
    await saveStream.finish(token)
    return true
  } catch (error) {
    await saveStream.abort(token).catch(() => undefined)
    throw error
  }
}
