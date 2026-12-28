import * as React from "react";

import { toast } from "@boffmedia/ui";

import { setLocale, translate } from "../i18n";
import { setCrashReporting, scrubString } from "../services/crashReports";
import {
  emitInstallComplete,
  emitGameCrash,
  emitGameLaunch,
  emitToolOpen,
} from "../services/telemetry-integration";
import {
  setToolBackendReachable,
  setToolSessionAccount,
  setToolSignIn,
} from "../tool-host";
import {
  MOCK_ACCOUNT,
  MOCK_DEVICE_CODE,
  MOCK_SETTINGS,
  mockLocalPacks,
} from "../services/mock";
import { loadPackEntries } from "../services/packs";
import { type CancelToken, createCancelToken, raceCancel } from "./signinFlow";
import {
  type AccountEntry,
  type BoffAccount,
  type BoffAccountEntry,
  authAccounts,
  authBegin,
  authCancel,
  boffAccounts,
  boffDeviceCancel,
  boffDevicePoll,
  boffDeviceStart,
  boffOffline,
  boffRevalidate,
  boffSessionRestore,
  boffSignOut,
  boffSwitch,
  authAwait,
  authLogout,
  authOffline,
  authRemove,
  authRestore,
  authSwitch,
  installPack,
  applyUiScale,
  getInstallId,
  activeGame, minimizeWindow, restoreWindow,
  instanceScan,
  isDesktop,
  launchPack,
  localPackGet,
  localPackHandMods,
  onGameLog,
  onGameState,
  onInstallDone,
  onInstallProgress,
  packManifest,
  packManifestCached,
  repairInstance,
  serverHealth,
  setIconFailureSink,
  settingsGet,
  settingsSet,
  stopGame,
} from "../runtime";
import { pendingHandMods } from "../services/handMods";
import { sessionBusyReason, type SessionBusyReason } from "./sessionGuard";
import {
  appReducer,
  createAppInitialState,
  type AppState,
  type BackendStatus,
} from "./appReducer";
import { type UpdateQueueState } from "./updateQueue";
import type {
  HandMod,
  LogLine,
  PackEntry,
  Settings,
} from "../services/types";
import type { SystemId } from "../services/systems";

// One store for the whole app. A reducer rather than scattered useState because
// install and launch are state MACHINES — "installing" and "running" must be
// mutually exclusive, and expressing that as independent booleans is how you
// get a launcher that offers Play mid-download.

// "tools" is the registry-driven hub, "tool" one tool full-screen. Both are
// reachable WITHOUT a Boffmedia session and offline — the tools are public on
// the web, so gating them behind sign-in here would take that away.
export type View = "packs" | "pack" | "logs" | "settings" | "tools" | "tool" | "changelog";

/** The unit the rail highlights. Views map onto sections, which is what makes
 *  the rail stay lit at depth — `pack` is still Play, `tool` is still Tools.
 *  Logs and Settings are UTILITIES, not sections: they live at the foot of the
 *  rail and deliberately light no section button. */
export type Section = "play" | "tools" | null;

export function sectionOfView(view: View): Section {
  if (view === "packs" || view === "pack") return "play";
  if (view === "tools" || view === "tool") return "tools";
  return null;
}

type Ctx = AppState & {
  /** True until every boot gate is open. While it is, render the splash and
   *  NOTHING else — this flag is what stops SignIn flashing on the way in. */
  booting: boolean;
  /** Enter offline mode as the last Minecraft account. Resolves to false when
   *  this machine has no account that ever completed a real sign-in. */
  goOffline: () => Promise<boolean>;
  /** Enter offline mode as the last BOFFMEDIA account: opens the shell on
   *  installed packs when the network is gone but a stored session proves a
   *  prior sign-in here. Resolves to false when there is nothing to fall back
   *  to (no stored session, or the credential store is unreadable). */
  goBoffOffline: () => Promise<boolean>;
  /** True while an install is downloading or a game is live. Account switching
   *  and sign-out are refused in this window: the process-global session token
   *  is what those operations authenticate with, and swapping it mid-flight
   *  re-authenticates their remaining requests as somebody else (C1). */
  sessionBusy: boolean;
  /** Why, when {@link sessionBusy}. The UI shows this beside the disabled
   *  controls: a control that is greyed out with no explanation reads as the
   *  app being broken, which is what the silent refusal used to look like. */
  sessionBusyReason: SessionBusyReason | null;
  selected: PackEntry | null;
  /** Authorize this launcher against a Boffmedia account (device flow). Also the
   *  "add account" action — it keys tokens by account id, so a fresh device flow
   *  ADDS an account beside the ones already signed in. */
  boffSignIn: () => Promise<void>;
  cancelBoffSignIn: () => void;
  /** Sign out of the ACTIVE Boffmedia account. Promotes another signed-in
   *  account when one remains; otherwise lands on BoffSignIn. */
  boffSignOut: () => Promise<void>;
  /** Every signed-in Boffmedia account, active one flagged. */
  boffAccountList: BoffAccountEntry[];
  /** Make a known Boffmedia account active. */
  switchBoffAccount: (id: number) => Promise<void>;
  /** True while a Boffmedia switch/sign-out is resolving. */
  switchingBoffAccount: boolean;
  /** Sign in to MINECRAFT. Resolves true once an MSA session is live. Only
   *  needed to install or launch a Minecraft pack; the shell, the library and
   *  every emulator pack work without it. */
  signIn: () => Promise<boolean>;
  cancelSignIn: () => void;
  signOut: () => void;
  /** Every account the launcher knows, active one flagged. */
  accounts: AccountEntry[];
  switchAccount: (uuid: string) => Promise<void>;
  removeAccount: (uuid: string) => Promise<void>;
  /** True while a switch is resolving — it runs the full refresh chain and is
   *  as slow as a silent sign-in. */
  switchingAccount: boolean;
  /** Force a re-mint of the CURRENT session (refresh tokens + new launcher JWT),
   *  for when the stored token went stale mid-session. */
  revalidate: () => Promise<void>;
  /** True while {@link revalidate} runs — same cost as a silent sign-in. */
  revalidating: boolean;
  /** The rail's highlight, derived from {@link View}. See {@link sectionOfView}. */
  section: Section;
  /** True once the launcher has a Boffmedia principal to act as — a live one or
   *  an offline-restored one. NOTHING is gated on it any more: it decides what
   *  the library can CONTAIN (server packs are entitlement-filtered, so they
   *  need an account) and whether the sign-in call to action is shown. */
  hasSession: boolean;
  /** Re-probe the backend. Resolves to the status it found. */
  checkBackend: () => Promise<BackendStatus>;
  /** Re-probe AND reload the library — what the "Retry" button does. */
  retryBackend: () => void;
  /** Close the outage banner for the rest of this outage. The rail keeps a
   *  permanent, one-icon indicator, so nothing is actually lost by closing it. */
  dismissBackendNotice: () => void;
  go: (
    view: View,
    packId?: string,
    opts?: { edit?: boolean; toolId?: string; settingsSection?: string },
  ) => void;
  /** True when the pack detail was opened with a request to edit immediately.
   *  Read once, then cleared via {@link clearEditIntent}. */
  editIntent: boolean;
  clearEditIntent: () => void;
  reloadPacks: () => void;
  /** Select a system filter. Dispatches system/select action; persists to localStorage. */
  selectSystem: (system: SystemId | "All") => void;
  install: (packId: string) => Promise<void>;
  repair: (packId: string) => Promise<void>;
  /** Re-scan one pack's on-disk state (missing user files, randomizer gate). */
  refreshInstallState: (packId: string) => Promise<void>;
  play: (packId: string) => Promise<void>;
  /** Set while {@link play} or {@link install} waits for that answer. */
  handModsPrompt: HandModsPrompt | null;
  /** True goes on with the launch or the install; false calls it off. */
  answerHandMods: (go: boolean) => void;
  stop: () => void;
  clearLogs: () => void;
  patchSettings: (patch: Partial<Settings>) => void;
  /** The current batch update queue state. */
  updateQueue: UpdateQueueState;
  /** Queue multiple packs for sequential update. Only the current install runs at a time. */
  queueUpdates: (packIds: string[]) => Promise<void>;
  /** Stop the queue and prevent further updates. */
  removeQueued: (packId:string) => void;
  stopUpdateQueue: () => void;
};

/** An own pack whose `mods/` folder was changed by hand, waiting for the player
 *  to say what stays before a launch or an install puts the pack's files back. */
export type HandModsPrompt = {
  slug: string;
  name: string;
  action: "play" | "install";
  items: HandMod[];
};

const AppContext = React.createContext<Ctx | null>(null);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What play()/install() throw when the player cancelled the sign-in they
 *  asked for: not a failure, so nothing is toasted, logged or marked broken. */
const SIGNIN_CANCELLED = { signinCancelled: true } as const;
const isSigninCancelled = (err: unknown) =>
  (err as { signinCancelled?: boolean } | null)?.signinCancelled === true;

/** Floor on how long the boot splash stays up. See the restore effect. */
const MIN_SPLASH_MS = 650;

/** Ceiling. The splash waits on the network (the auth chain, then the pack
 *  registry), and a server that accepts a connection and then says nothing
 *  would hold it there forever — a launcher that never finishes starting, with
 *  no way for the player to do anything about it. Past this point boot is
 *  declared over regardless: whatever is still in flight keeps running and
 *  lands in the UI when it lands, where each screen already has its own loading
 *  and error states. A late splash is a worse failure than a late pack list. */
const MAX_BOOT_MS = 10_000;

/** Rust error codes (api.rs `ApiError`) that mean the fault is the BACKEND's,
 *  mapped onto the status the shell shows for each. Any other code — a dead
 *  session, a revoked entitlement, an unreadable keychain — says nothing about
 *  the server and deliberately has no entry here. */
const BACKEND_FAULT: Record<string, BackendStatus | undefined> = {
  server_unreachable: "unreachable",
  server_down: "down",
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = React.useReducer(appReducer, MOCK_SETTINGS, createAppInitialState);
  // Bumped to re-run the load effect; a counter rather than a callback so the
  // retry path and the initial load are the exact same code.
  const [reloadToken, setReloadToken] = React.useState(0);
  // Guards the install/play simulations against double-invocation; also the
  // hook the real implementation uses to abort in-flight work on unmount.
  const busy = React.useRef<Set<string>>(new Set());
  // Survives StrictMode's double mount — see the restore effect below.
  const restoreStarted = React.useRef(false);
  const settingsLoaded = React.useRef(false);
  // Which pack the running game belongs to; `stop_game` is keyed on it and the
  // Stop button has no pack in hand.
  const runningPackId = React.useRef<string | null>(null);
  const currentRun = React.useRef<string | undefined>(undefined);
  const launching = React.useRef(false);
  // Read inside callbacks that must not re-create on every list change.
  const packsRef = React.useRef<PackEntry[]>(state.packs);
  packsRef.current = state.packs;
  // Read inside install/repair, which must refuse while offline. A ref rather
  // than a dependency so the callbacks do not re-create when the flag flips.
  const offlineRef = React.useRef(state.offline);
  offlineRef.current = state.offline;
  // Track update queue state for callbacks that must not re-create
  const updateQueueRef = React.useRef(state.updateQueue);
  updateQueueRef.current = state.updateQueue;
  // An install or a live game holds the process-global session token. Switching
  // account under them re-authenticates their remaining requests as somebody
  // else (C1), so the switcher disables itself and the callbacks refuse. The
  // rule itself lives in `sessionGuard.ts` — pure, and the single copy every
  // account action and every disabled control reads.
  const busyReason = sessionBusyReason(state.game, state.packs);
  const sessionBusy = busyReason !== null;
  const busyReasonRef = React.useRef(busyReason);
  busyReasonRef.current = busyReason;
  const settingsRef = React.useRef<Settings>(state.settings);
  settingsRef.current = state.settings;
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const log = React.useCallback((line: Omit<LogLine, "ts">) => {
    dispatch({ type: "log", line: { ...line, ts: Date.now() } });
  }, []);

  /** Every account action funnels its refusal through here. Returns true when
   *  the caller must abort.
   *
   *  The bare `return` these guards used to be WAS the defect: the controls are
   *  disabled while busy, so a player who found another route to the action
   *  (the rail flyout, a keyboard activation, a stale render) got a click that
   *  did nothing at all and no reason for it. Saying why costs one toast. */
  const refuseWhileBusy = React.useCallback(() => {
    const reason = busyReasonRef.current;
    if (!reason) return false;
    const key = reason === "installing" ? "busyInstalling" : "busyPlaying";
    toast.warn(translate("accountSwitcher", key), {
      title: translate("accountSwitcher", "busyTitle"),
    });
    log({
      level: "warn",
      source: "app",
      text: translate("accountSwitcher", key),
    });
    return true;
  }, [log]);

  /** Re-read what is on disk for one pack. Cheap, and the only way the UI
   *  learns that an install left the pack outdated or broken. */
  const refreshInstallState = React.useCallback(async (packId: string) => {
    const entry = packsRef.current.find((p) => p.pack.id === packId);
    if (!entry) return;
    try {
      const state = await instanceScan(
        entry.pack.slug,
        entry.latest?.id ?? null,
      );
      dispatch({ type: "install/state", packId, state });
    } catch {
      /* the listing stays as it was rather than flickering to not-installed */
    }
  }, []);

  // The launcher's own sign-in: a short code, approved on the website where the
  // player is already logged in. Polling lives here rather than in Rust so the
  // cadence is the renderer's and no worker sleeps for ten minutes.
  const boffCancelled = React.useRef(false);
  // Re-entrancy guard: "Add account" and a stray double-click both call this.
  // A second flow would share the one cancel token and race the first's poll,
  // committing whichever approval lands — so only one runs at a time.
  const boffFlowActive = React.useRef(false);
  // Whether a flow is an ADD (someone already signed in) — its failure banner
  // lives on BoffSignIn, which an add-account flow returns away from, so the
  // error would vanish unseen. A toast is the only surface that survives.
  const boffAccountRef = React.useRef<BoffAccount | null>(state.boffAccount);
  boffAccountRef.current = state.boffAccount;

  const boffSignIn = React.useCallback(async () => {
    if (boffFlowActive.current) return;
    const adding = boffAccountRef.current != null;
    // ADDING an account is a switch on completion — the new device flow becomes
    // the active principal — so it belongs in the same refused window. A first
    // sign-in is not: there is no token to replace, and refusing it would trap
    // a signed-out player behind a local pack's install.
    if (adding && refuseWhileBusy()) return;
    boffFlowActive.current = true;
    const surfaceFailure = (message: string) => {
      dispatch({ type: "boff/cancel", message });
      if (adding) toast.error(message);
    };
    boffCancelled.current = false;
    dispatch({ type: "boff/start" });
    try {
      const code = await boffDeviceStart();
      dispatch({ type: "boff/code", code });

      const initialIntervalMs = Math.max(2, code.intervalSeconds) * 1000;
      const deadline = Date.now() + code.expiresIn * 1000;
      const startTime = Date.now();
      let currentIntervalMs = initialIntervalMs;
      const MAX_BACKOFF_MS = 30_000; // Cap exponential backoff at 30 seconds
      let pollCount = 0;

      for (;;) {
        if (boffCancelled.current) return;
        const now = Date.now();
        const elapsedMs = now - startTime;
        const elapsedSeconds = Math.floor(elapsedMs / 1000);
        dispatch({ type: "boff/elapsed", seconds: elapsedSeconds });

        if (now > deadline) {
          // Code expired server-side; show the expired state instead of just an error
          dispatch({ type: "boff/expired" });
          return;
        }
        await sleep(currentIntervalMs);
        if (boffCancelled.current) return;

        const poll = await boffDevicePoll();
        // The poll can take a full interval; a cancel that landed while it was
        // in flight must win, or a just-approved session gets committed after
        // the player already backed out.
        if (boffCancelled.current) return;
        if (poll.status === "approved" && poll.user) {
          // `boff/switched` rather than `boff/done`: this path is reached by the
          // first sign-in AND by "add account", and the latter must drop the
          // previous account's library instead of showing it under the new one.
          dispatch({ type: "boff/switched", account: poll.user });
          log({
            level: "info",
            source: "app",
            text: `App autorizada como ${poll.user.username}`,
          });
          return;
        }
        if (poll.status === "denied") {
          surfaceFailure("Has rechazado la autorización.");
          return;
        }
        if (poll.status === "expired") {
          // Server says code is expired; show the expired state
          dispatch({ type: "boff/expired" });
          return;
        }

        // Exponential backoff: double the interval each poll, cap at MAX_BACKOFF_MS
        pollCount += 1;
        if (pollCount > 0) {
          currentIntervalMs = Math.min(
            initialIntervalMs * Math.pow(1.5, pollCount - 1),
            MAX_BACKOFF_MS
          );
        }
      }
    } catch (err) {
      const failure = err as { message?: string };
      const message = failure?.message ?? "No se pudo autorizar la app.";
      surfaceFailure(message);
      log({ level: "error", source: "app", text: message });
    } finally {
      boffFlowActive.current = false;
    }
  }, [log, refuseWhileBusy]);

  const cancelBoffSignIn = React.useCallback(() => {
    boffCancelled.current = true;
    // Drop the pending authorization server-side too, so a late approval can
    // never be committed by a stray in-flight poll resolving after this.
    void boffDeviceCancel();
    dispatch({ type: "boff/cancel" });
  }, []);

  // Boffmedia account roster: outside the reducer, exactly like the Minecraft
  // one — it is what Rust has on disk, not derived state, and changes on
  // sign-in, switch and sign-out, each of which reloads it explicitly.
  const [boffAccountList, setBoffAccountList] = React.useState<
    BoffAccountEntry[]
  >([]);
  const [switchingBoffAccount, setSwitchingBoffAccount] = React.useState(false);

  const reloadBoffAccounts = React.useCallback(() => {
    void boffAccounts()
      .then(setBoffAccountList)
      .catch(() => undefined);
  }, []);

  const boffSignOutFn = React.useCallback(async () => {
    // The backing token is mid-use while an install runs or a game is live;
    // Rust refuses the sign-out, but disabling it here is the real guard.
    if (refuseWhileBusy()) return;
    setSwitchingBoffAccount(true);
    try {
      const next = await boffSignOut();
      runningPackId.current = null;
      busy.current.clear();
      if (next) {
        // Another account was promoted in place of the one signed out.
        dispatch({ type: "boff/switched", account: next });
        log({
          level: "info",
          source: "app",
          text: `Cuenta activa: ${next.username}`,
        });
      } else {
        dispatch({ type: "boff/signout" });
      }
    } catch (err) {
      // Even on error the local dispatch clears the session: the alternative
      // traps the player signed in to a session that is already gone.
      dispatch({ type: "boff/signout" });
      log({
        level: "error",
        source: "app",
        text:
          (err as { message?: string })?.message ??
          "No se pudo cerrar la sesión.",
      });
    } finally {
      setSwitchingBoffAccount(false);
      reloadBoffAccounts();
    }
  }, [log, refuseWhileBusy, reloadBoffAccounts]);

  const switchBoffAccount = React.useCallback(
    async (id: number) => {
      if (id === state.boffAccount?.id || switchingBoffAccount) return;
      if (refuseWhileBusy()) return;
      setSwitchingBoffAccount(true);
      try {
        const account = await boffSwitch(id);
        runningPackId.current = null;
        busy.current.clear();
        dispatch({ type: "boff/switched", account });
        log({
          level: "info",
          source: "app",
          text: `Cuenta activa: ${account.username}`,
        });
      } catch (err) {
        const message =
          (err as { message?: string })?.message ??
          "No se pudo cambiar de cuenta.";
        log({ level: "error", source: "app", text: message });
        // Rust prunes an account whose token is gone; re-read drops the dead row.
        reloadBoffAccounts();
      } finally {
        setSwitchingBoffAccount(false);
      }
    },
    [
      state.boffAccount?.id,
      switchingBoffAccount,
      log,
      refuseWhileBusy,
      reloadBoffAccounts,
    ],
  );

  // Re-read the roster whenever the active Boffmedia account changes: covers the
  // restore on launch, every device-flow sign-in, and every switch, without any
  // of them having to remember to.
  const boffAccountId = state.boffAccount?.id ?? null;
  React.useEffect(() => {
    reloadBoffAccounts();
  }, [boffAccountId, reloadBoffAccounts]);

  // In a browser there is no Rust side, so the mock flow runs instead —
  // that is what keeps every screen workable from `pnpm dev:renderer`.
  const signInRef = React.useRef<CancelToken | null>(null);
  // True when the last signIn() returned false because the player cancelled it,
  // so play()/install() can stop quietly instead of reporting a failure.
  const signInCancelledRef = React.useRef(false);

  const signIn = React.useCallback(async (): Promise<boolean> => {
    // A second call supersedes a flow still waiting; the older one unwinds silently.
    signInRef.current?.cancel();
    const token = createCancelToken();
    signInRef.current = token;
    signInCancelledRef.current = false;
    const isCurrent = () => signInRef.current === token;
    const cancelledOut = (): false => {
      log({ level: "info", source: "app", text: "Inicio de sesión cancelado" });
      return false;
    };
    dispatch({ type: "signin/start" });

    try {
      // In a browser there is no Rust side, so the mock flow runs instead —
      // that is what keeps every screen workable from `pnpm dev:renderer`.
      if (!isDesktop()) {
        if ((await raceCancel(sleep(400), token)).cancelled) return cancelledOut();
        dispatch({ type: "signin/code", code: MOCK_DEVICE_CODE });
        if ((await raceCancel(sleep(2600), token)).cancelled) return cancelledOut();
        dispatch({ type: "signin/done", account: MOCK_ACCOUNT });
        log({
          level: "info",
          source: "app",
          text: `Sesión simulada como ${MOCK_ACCOUNT.username}`,
        });
        return true;
      }

      const beginCall = authBegin();
      const begun = await raceCancel(beginCall, token);
      if (begun.cancelled) {
        // The cancel may have reached Rust before auth_begin stored its code;
        // once begin settles, cancel again so no orphan code stays pending
        // (unless a newer flow has started meanwhile — it must not be touched).
        void beginCall.then(
          () => {
            if (signInRef.current === null) void authCancel();
          },
          () => {},
        );
        return cancelledOut();
      }
      const code = begun.value;
      dispatch({
        type: "signin/code",
        code: {
          userCode: code.userCode,
          verificationUri: code.verificationUri,
          expiresInSeconds: code.expiresIn,
        },
      });
      const awaited = await raceCancel(authAwait(), token);
      if (awaited.cancelled) return cancelledOut();
      const account = awaited.value;
      dispatch({
        type: "signin/done",
        account,
      });
      log({
        level: "info",
        source: "app",
        text: `Sesión iniciada como ${account.username}`,
      });
      // The link worked but could not be written down. Said out loud, because
      // the consequence lands LATER — at the next launch, as another request to
      // link — and a player who was never told will read that as the launcher
      // being broken.
      if (account.warning) {
        toast.warn(account.warning, { duration: 9000 });
        log({ level: "warn", source: "app", text: account.warning });
      }
      return true;
    } catch (err) {
      const failure = err as { message?: string; code?: string };
      // Rust ended the flow itself (sign-out wiped it): same quiet exit.
      if (failure?.code === "signin_cancelled") {
        if (isCurrent()) {
          signInCancelledRef.current = true;
          dispatch({ type: "signin/cancel" });
        }
        return cancelledOut();
      }
      // Superseded by a newer sign-in: that flow owns the screen and the toasts.
      if (!isCurrent()) return false;
      const message = failure?.message ?? "No se pudo vincular tu cuenta de Minecraft.";
      dispatch({ type: "signin/cancel" });
      // A TOAST, not just a log line. `signin/cancel` closes the code screen
      // outright, so without this the failure is indistinguishable from success
      // — which is exactly how a link that never completed came to look like one
      // that had, right up until the next pack launch asked again.
      toast.error(message, { duration: 9000 });
      log({ level: "error", source: "app", text: message });
      return false;
    } finally {
      if (signInRef.current === token) signInRef.current = null;
    }
  }, [log]);

  const cancelSignIn = React.useCallback(() => {
    // Idempotent: with no flow the token is null and the Rust side no-ops too.
    signInCancelledRef.current = true;
    signInRef.current?.cancel();
    signInRef.current = null;
    dispatch({ type: "signin/cancel" });
    void authCancel();
  }, []);

  // Icon failures land in the Logs screen. Rate-limited to the first few: a
  // browse grid asks for ~50 icons at once, and if the cache is broken it is
  // broken for all of them — fifty identical lines would bury the log rather
  // than explain it.
  React.useEffect(() => {
    let reported = 0;
    setIconFailureSink((message) => {
      if (reported >= 3) return;
      reported += 1;
      log({
        level: "error",
        source: "app",
        text:
          reported === 3
            ? `${message} (no se registrarán más fallos de iconos)`
            : message,
      });
    });
    return () => setIconFailureSink(null);
  }, [log]);

  // The boot ceiling. Runs once, independent of every other gate — its whole
  // job is to be the thing that cannot itself get stuck.
  React.useEffect(() => {
    const timer = setTimeout(() => {
      dispatch({ type: "boot/done", part: "auth" });
      dispatch({ type: "boot/done", part: "settings" });
      dispatch({ type: "boot/done", part: "packs" });
    }, MAX_BOOT_MS);
    return () => clearTimeout(timer);
  }, []);

  // ── Server availability ─────────────────────────────────────────────────
  //
  // Probed as its own thing rather than inferred from whichever request
  // happened to fail. A player whose library is empty cannot tell "you own no
  // packs" from "the registry is down", and a spinner tells them nothing at
  // all; the probe is what lets the shell say which it is. It is
  // unauthenticated, so it answers for a signed-out player too — the case the
  // launcher now has to handle.
  const backendStatusRef = React.useRef<BackendStatus>(state.backendStatus);
  backendStatusRef.current = state.backendStatus;

  const checkBackend = React.useCallback(async (): Promise<BackendStatus> => {
    dispatch({ type: "backend/status", status: "checking" });
    const health = await serverHealth();
    const status: BackendStatus =
      health.status === "ok"
        ? "ok"
        : health.status === "down"
          ? "down"
          : "unreachable";
    dispatch({ type: "backend/status", status, detail: health.detail });
    return status;
  }, []);

  // Sign-in here is the device flow, not a route, so the tools get the shell's
  // own action rather than a URL.
  React.useEffect(() => {
    setToolSignIn(() => {
      void boffSignIn();
    });
    return () => setToolSignIn(null);
  }, [boffSignIn]);

  // The tools get the same verdict. A tool cannot run this probe itself — it is
  // the shell's, and it is unauthenticated precisely so it answers for everyone
  // — so the result is published into the tool host, where `useToolOnline`
  // reads it. "unknown"/"checking" count as reachable: a probe in flight is not
  // evidence of an outage, and flashing an offline notice on every boot would
  // train players to ignore it.
  React.useEffect(() => {
    setToolBackendReachable(
      state.backendStatus !== "unreachable" && state.backendStatus !== "down",
    );
  }, [state.backendStatus]);

  // On boot, then on a cadence only while it is BAD. Polling a healthy server
  // every half minute forever would be traffic spent to learn nothing: a
  // server that goes down mid-session announces itself through the next real
  // request, and this loop exists to notice it coming BACK.
  React.useEffect(() => {
    void checkBackend();
  }, [checkBackend]);

  React.useEffect(() => {
    if (state.backendStatus !== "unreachable" && state.backendStatus !== "down")
      return;
    const timer = setInterval(() => {
      // A probe already in flight must not be stacked on by the timer.
      if (backendStatusRef.current === "checking") return;
      void checkBackend().then((status) => {
        // Recovered on its own: pull the library in rather than leaving the
        // player looking at a banner that has stopped being true.
        if (status === "ok") setReloadToken((n) => n + 1);
      });
    }, 30_000);
    return () => clearInterval(timer);
  }, [state.backendStatus, checkBackend]);

  /** The banner's retry: re-probe, and reload the library on the same click —
   *  the two are one action to a player, who is asking for the thing they
   *  cannot see, not for a diagnostic. */
  const retryBackend = React.useCallback(() => {
    void checkBackend().finally(() => setReloadToken((n) => n + 1));
  }, [checkBackend]);

  // Falling back to the roster when the network is gone. Returns whether it
  // worked, so the caller can decide between "you are in, offline" and leaving
  // the player on the sign-in screen.
  const goOffline = React.useCallback(async () => {
    try {
      const account = await authOffline();
      dispatch({ type: "signin/offline", account });
      log({
        level: "warn",
        source: "app",
        text: `Modo sin conexión como ${account.username}. Solo packs ya instalados.`,
      });
      return true;
    } catch (err) {
      // Expected on a machine that has never signed in — there is simply no
      // account to fall back to, and the sign-in screen is the right answer.
      log({
        level: "info",
        source: "app",
        text:
          (err as { message?: string })?.message ??
          "No hay ninguna cuenta guardada.",
      });
      return false;
    }
  }, [log]);

  // The BOFFMEDIA equivalent: open the shell on installed packs when the network
  // is gone but a stored session proves a prior sign-in here. Fails closed when
  // there is nothing to fall back to (no session, or an unreadable keychain),
  // which leaves the player on BoffSignIn with the restore error still shown.
  const goBoffOffline = React.useCallback(async () => {
    try {
      const account = await boffOffline();
      dispatch({ type: "boff/offline", account });
      log({
        level: "warn",
        source: "app",
        text: `Modo sin conexión como ${account.username}. Solo packs ya instalados.`,
      });
      return true;
    } catch (err) {
      log({
        level: "info",
        source: "app",
        text:
          (err as { message?: string })?.message ??
          "No hay ninguna cuenta de Boffmedia guardada.",
      });
      return false;
    }
  }, [log]);

  // Silent sign-in on start. A THROW here is a real failure — a credential
  // store that could not be read, or Minecraft refusing the chain — and it
  // must never be swallowed into "please sign in". The Rust side already
  // writes each of those as a sentence for a player, so it is logged VERBATIM;
  // wrapping it in "no se pudo leer el almacén de credenciales" reports a
  // Minecraft 429 as a keychain problem.
  React.useEffect(() => {
    // StrictMode mounts this effect twice in dev. Two restores in flight means
    // two runs of the four-hop chain, and Minecraft rate-limits the second.
    // The Rust side serialises them too; this just avoids the round trip.
    if (restoreStarted.current) return;
    restoreStarted.current = true;

    // A splash that appears and vanishes in 40ms reads as a glitch, so the gate
    // never opens before MIN_SPLASH_MS. It costs nothing on the slow path —
    // the restore chain is far longer than this — and only smooths the case
    // where there is no stored session at all.
    const startedAt = Date.now();
    const openGate = () => {
      const wait = Math.max(0, MIN_SPLASH_MS - (Date.now() - startedAt));
      setTimeout(() => dispatch({ type: "boot/done", part: "auth" }), wait);
    };

    // In a browser there is no Rust side and nothing to restore; the gate still
    // goes through the same path so dev:renderer shows the real splash.
    if (!isDesktop()) {
      const scenario = new URLSearchParams(location.search).get("scenario");
      if (scenario && scenario !== "signedout") {
        void boffSessionRestore().then(account=>{
          if (account) dispatch({ type: scenario==="offline" ? "boff/offline" : "boff/done", account });
          if (scenario==="running") dispatch({type:"game/state",game:{kind:"running",packId:"pk_smp",runId:"mock-pk_smp",pid:4821,since:Date.now()-62000}});
        }).finally(openGate);
        return;
      }
      openGate();
      return;
    }

    dispatch({ type: "boot/step", step: "Restaurando tu sesión…" });

    // The Boffmedia session first: it gates the shell, and it is the one the
    // pack list needs. A missing Minecraft session is NOT a reason to keep the
    // launcher shut — it is only needed to launch Minecraft itself.
    void boffSessionRestore()
      .then((account) => {
        if (!account) return;
        dispatch({ type: "boff/done", account });
        log({
          level: "info",
          source: "app",
          text: `App autorizada como ${account.username}`,
        });
      })
      .catch(
        async (err: {
          message?: string;
          needsSignin?: boolean;
          code?: string;
        }) => {
          // Surfaced on BoffSignIn, not just logged: a player dropped there must
          // know why. `code === "store_error"` means the keychain itself failed —
          // offline mode cannot help (it reads the same token). A dead session
          // (needsSignin) genuinely needs re-authorising. Anything else is a
          // network blip, which is exactly what offline mode is for.
          const message =
            err?.message ?? "No se pudo restaurar la sesión del launcher.";
          const needsSignin = err?.needsSignin ?? false;
          const code = err?.code;
          dispatch({ type: "boff/restore-failed", message, needsSignin, code });
          log({ level: "error", source: "app", text: message });

          if (needsSignin || code === "store_error") return;
          dispatch({
            type: "boot/step",
            step: "Sin conexión — usando tu cuenta guardada…",
          });
          await goBoffOffline();
        },
      );

    void authRestore()
      .then((account) => {
        if (!account) return;
        dispatch({ type: "signin/done", account });
        log({
          level: "info",
          source: "app",
          text: `Sesión restaurada: ${account.username}`,
        });
        if (account.warning) {
          toast.warn(account.warning, { duration: 9000 });
          log({ level: "warn", source: "app", text: account.warning });
        }
      })
      .catch(async (err: { message?: string; needsSignin?: boolean }) => {
        // Surfaced on the sign-in screen as well as the log: a player must
        // never be dropped at "Entrar con Microsoft" with no idea why the
        // launcher forgot them.
        const message = err?.message ?? "No se pudo restaurar la sesión.";
        const needsSignin = err?.needsSignin ?? true;
        dispatch({ type: "signin/restore-failed", message, needsSignin });
        log({ level: "error", source: "app", text: message });

        // A DEAD TOKEN is not something offline mode can paper over — the
        // player genuinely has to sign in again, and dropping them into a
        // half-working launcher instead would just delay that. But a network
        // failure is exactly what offline mode is for, and this is the moment
        // to use it: the player asked to launch a game, not to be told about
        // our connectivity.
        if (needsSignin) return;
        dispatch({
          type: "boot/step",
          step: "Sin conexión — usando tu cuenta guardada…",
        });
        await goOffline();
      })
      .finally(openGate);
  }, [log, goOffline, goBoffOffline]);

  // Re-resolve the MINECRAFT session whenever the BOFFMEDIA account changes.
  //
  // These are two separate credentials, but the Minecraft roster is SCOPED to
  // the Boffmedia account that linked it (`accounts_<id>.json`, auth/accounts.rs)
  // and `boff_switch`/`boff_sign_in` deliberately drop the live Minecraft
  // session, since it belonged to the departing account. Nothing then restored
  // the incoming account's own linked identity: the silent restore runs once, at
  // boot, behind `restoreStarted`. So signing into Boffmedia — including the very
  // first sign-in on a fresh install — left the launcher holding no Minecraft
  // session at all, and the next pack launch asked the player to link an account
  // that was already sitting in the roster, linked.
  //
  // Silent by design: this is not the boot path. A failure here means "no
  // Minecraft account linked under this one yet", which is a perfectly ordinary
  // state the launch prompt already handles — it must not raise the sign-in
  // screen's restore banner or drop anyone into offline mode.
  const mcRestoredForBoff = React.useRef<number | null | undefined>(undefined);
  React.useEffect(() => {
    if (!state.bootAuthDone) return;
    if (mcRestoredForBoff.current === undefined) {
      // First pass after boot: the boot restore already covered this account.
      mcRestoredForBoff.current = boffAccountId;
      return;
    }
    if (mcRestoredForBoff.current === boffAccountId) return;
    mcRestoredForBoff.current = boffAccountId;
    if (boffAccountId === null) return;

    void authRestore()
      .then((account) => {
        if (!account) return;
        dispatch({ type: "signin/done", account });
        log({
          level: "info",
          source: "app",
          text: `Cuenta de Minecraft vinculada: ${account.username}`,
        });
        if (account.warning) {
          toast.warn(account.warning, { duration: 9000 });
        }
      })
      .catch((err: { message?: string }) => {
        log({
          level: "info",
          source: "app",
          text:
            err?.message ??
            "No hay ninguna cuenta de Minecraft vinculada a esta cuenta.",
        });
      });
  }, [state.bootAuthDone, boffAccountId, log]);

  // The MANAGED half of the library needs a Boffmedia account (the server
  // filters by that account's entitlements); the local half never did. So the
  // load runs either way now that the launcher opens without an account —
  // `authenticated` decides whether the registry is asked at all, rather than
  // the whole library being skipped. `boffAccountId` (declared above for the
  // roster reload) is the id, not the account object, so a re-render cannot
  // refetch.
  const bootAuthDone = state.bootAuthDone;
  React.useEffect(() => {
    // Waiting for the silent restore first: kicking off a signed-out load and
    // then a signed-in one the moment it resolves would fetch twice and, worse,
    // flash an empty library at a player who IS signed in.
    if (!bootAuthDone) return;
    let cancelled = false;

    dispatch({ type: "boot/step", step: "Cargando tu biblioteca…" });
    dispatch({ type: "packs/loading" });
    loadPackEntries({ authenticated: !!boffAccountId })
      .then(({ entries, registryError, registryErrorCode }) => {
        // A late response from the PREVIOUS account must not repopulate the
        // list after a sign-out — that is exactly the leak `signout` clears.
        if (cancelled) return;
        dispatch({ type: "packs/load", packs: entries, registryError });
        // This request just proved what the probe would go and ask, so the
        // banner is accurate immediately instead of up to a poll behind. A
        // SUCCESSFUL registry call proves the opposite just as well.
        const serverFault = BACKEND_FAULT[registryErrorCode ?? ""];
        if (serverFault) {
          dispatch({
            type: "backend/status",
            status: serverFault,
            detail: registryError,
            code: registryErrorCode,
          });
        } else if (!registryError && boffAccountId) {
          // Only when a request actually went out. A signed-out load asks the
          // registry nothing, so its clean result proves nothing about the
          // server and must not overwrite what the probe found.
          dispatch({ type: "backend/status", status: "ok" });
        }
        if (registryError) {
          // Not an error state: the local packs below it are real and usable.
          // Only the managed half is missing, and the banner says so.
          log({ level: "warn", source: "app", text: registryError });
        }
      })
      .catch((err: { message?: string; code?: string }) => {
        if (cancelled) return;
        const serverFault = BACKEND_FAULT[err?.code ?? ""];
        if (serverFault) {
          dispatch({
            type: "backend/status",
            status: serverFault,
            detail: err?.message ?? null,
            code: err?.code,
          });
        }
        dispatch({
          type: "packs/error",
          message: err?.message ?? "No se pudo cargar tu biblioteca de packs.",
        });
        log({
          level: "error",
          source: "app",
          text: err?.message ?? "No se pudo cargar tu biblioteca de packs.",
        });
      })
      // The gate opens on BOTH outcomes and only ever the first time: a later
      // manual reload must not put the splash back over a running launcher.
      .finally(() => {
        if (!cancelled) dispatch({ type: "boot/done", part: "packs" });
      });

    return () => {
      cancelled = true;
    };
  }, [bootAuthDone, boffAccountId, log, reloadToken]);

  // Shell events. Every one of these is a fire-and-forget stream from Rust, so
  // the reducer is the only thing that has to be correct here — and the
  // unsubscribes make StrictMode's second mount a no-op rather than a doubled
  // log line.
  React.useEffect(() => {
    const offs = [
      onInstallProgress((e) =>
        dispatch({
          type: "install/progress",
          packId: e.packId,
          phase: e.phase,
          fraction: e.fraction,
          file: e.file,
          downloadedBytes: e.downloadedBytes,
          totalBytes: e.totalBytes,
        }),
      ),
      onInstallDone(() => {
        log({ level: "info", source: "app", text: "Instalación completada" });
        // Emit telemetry: install completed successfully (fire and forget)
        void (async () => {
          try {
            const installId = await getInstallId();
            await emitInstallComplete(state.settings, installId, true);
          } catch {
            // Silently ignore telemetry errors; they must never affect the user's action
          }
        })();
      }),
      onGameLog((line) => dispatch({ type: "log", line })),
      onGameState((game) => {
        if (game.kind === "running") {
          runningPackId.current = game.packId ?? null;
          currentRun.current = game.runId;
          if (settingsRef.current.closeOnLaunch) void minimizeWindow();
          const broken = [...new Set(game.details?.broken ?? [])];
          if (broken.length) {
            const title = translate("content", "launchBrokenTitle", { count: broken.length });
            toast({ tone: "warn", title, msg: broken.join(", ") });
            dispatch({ type: "log", line: { ts: Date.now(), level: "warn", source: "app", runId: game.runId, packId: game.packId, text: title + " " + broken.join(", ") } });
          }
        } else if (game.kind !== "preparing") {
          if (game.runId && game.runId !== currentRun.current) return;
          if (currentRun.current && settingsRef.current.closeOnLaunch) void restoreWindow();
          runningPackId.current = null;
          currentRun.current = undefined;
        }
        dispatch({ type: "game/state", game });
        if (game.kind === "crashed") {
          log({
            level: "error",
            source: "app",
            text: `El juego se cerró con el código ${game.exitCode}.`,
          });
          // Emit telemetry: game crashed (fire and forget)
          void (async () => {
            try {
              const installId = await getInstallId();
              const crashKind = game.diagnosis?.kind || "unclassified";
              await emitGameCrash(state.settings, installId, crashKind as string);
            } catch {
              // Silently ignore telemetry errors
            }
          })();
        }
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, [log]);

  // Emit telemetry when a tool is opened (view changes to "tool" with a toolId)
  React.useEffect(() => {
    if (state.view === "tool" && state.selectedToolId) {
      try {
        const ids = JSON.parse(localStorage.getItem("app:recentTools") ?? "[]");
        localStorage.setItem("app:recentTools",JSON.stringify([state.selectedToolId,...(Array.isArray(ids)?ids:[]).filter(id=>id!==state.selectedToolId)].slice(0,6)));
      } catch { /* optional storage */ }
      void (async () => {
        try {
          const installId = await getInstallId();
          await emitToolOpen(state.settings, installId, state.selectedToolId!);
        } catch {
          // Silently ignore telemetry errors
        }
      })();
    }
  }, [state.view, state.selectedToolId, state.settings]);

  // The manifest is fetched here rather than in Rust because the password
  // path is a UI decision; install_pack re-validates whatever it gets.
  //
  // A local pack IS its manifest, so there is no registry call for
  // it — `packManifest` only ever knows a managed pack's server-issued id.
  // Branching on `origin` is what lets install()/play() work unchanged for
  // both: the manifest itself is the only thing that differs.
  const manifestFor = React.useCallback(async (packId: string) => {
    const entry = packsRef.current.find((p) => p.pack.id === packId);
    const isLocal = entry?.origin === "local";

    if (!isDesktop()) {
      if (!isLocal) return null;
      // dev:renderer has no Rust side to ask, so the same mock library
      // `local_packs_list`'s browser stand-in serves is looked up by id.
      return mockLocalPacks().find((m) => m.pack.id === packId) ?? null;
    }

    if (isLocal && entry) return localPackGet(entry.pack.slug);
    return packManifest(packId);
  }, []);

  const [handModsPrompt, setHandModsPrompt] = React.useState<HandModsPrompt | null>(null);
  const handModsAnswer = React.useRef<((go: boolean) => void) | null>(null);
  const answerHandMods = React.useCallback((go: boolean) => {
    setHandModsPrompt(null);
    handModsAnswer.current?.(go);
    handModsAnswer.current = null;
  }, []);

  /** Installing and launching both put the pack's own files back, which undoes a
   *  jar the player swapped in the folder. Resolves false when they call it off.
   *  Managed packs are the server's and never ask. */
  const confirmHandMods = React.useCallback(
    async (packId: string, action: HandModsPrompt["action"]): Promise<boolean> => {
      const entry = packsRef.current.find((p) => p.pack.id === packId);
      if (!isDesktop() || entry?.origin !== "local") return true;
      const { slug, name } = entry.pack;
      const items = pendingHandMods(slug, await localPackHandMods(slug));
      if (items.length === 0) return true;
      return new Promise<boolean>((resolve) => {
        handModsAnswer.current?.(false);
        handModsAnswer.current = resolve;
        setHandModsPrompt({ slug, name, action, items });
      });
    },
    [],
  );

  const install = React.useCallback(
    async (packId: string) => {
      // Every install downloads files, so offline it can only fail — and it
      // would fail deep in Rust with a network message that reads like a bug.
      // Refusing here says the true thing instead.
      if (offlineRef.current) {
        log({
          level: "warn",
          source: "app",
          text: "Instalar necesita conexión. Vuelve a iniciar sesión cuando tengas red.",
        });
        return;
      }
      // The Rust side refuses a concurrent install of the same pack too; this
      // just avoids the round trip and the "ya se está instalando" toast that a
      // StrictMode double-invoke would otherwise produce.
      if (busy.current.has(packId)) return;
      busy.current.add(packId);
      if (!(await confirmHandMods(packId, "install"))) {
        busy.current.delete(packId);
        return;
      }
      dispatch({ type: "install/start", packId });
      try {
        const manifest = await manifestFor(packId);
        try {
          const state = await installPack(packId, manifest);
          dispatch({ type: "install/state", packId, state });
        } catch (err) {
          // A Minecraft pack needs a live Minecraft (MSA) session to install.
          // When the backend says so, PROMPT the sign-in here and retry once,
          // rather than marking the pack broken over a missing sub-credential.
          // Emulator packs never reach this — they install Minecraft-free.
          if ((err as { needsSignin?: boolean })?.needsSignin) {
            const ok = await signIn();
            if (!ok) throw signInCancelledRef.current ? SIGNIN_CANCELLED : err;
            const retried = await installPack(packId, manifest);
            dispatch({ type: "install/state", packId, state: retried });
          } else {
            throw err;
          }
        }
        dispatch({type:"activity",packId,at:Date.now()});
      } catch (err) {
        // The player cancelled the sign-in this install asked for: not a failure.
        if (isSigninCancelled(err)) {
          await refreshInstallState(packId);
          return;
        }
        const errObj = err as { message?: string; code?: string };
        let message = errObj.message ?? "No se pudo instalar el pack.";
        // Map specific error codes to localized messages (randomizer errors)
        if (errObj.code === "install_stopped") {
          message = translate("desktopShell","stopped");
        } else if (errObj.code === "instance_busy") {
          message = translate("desktopShell","busy");
        } else if (errObj.code === "randomizer_not_patched") {
          message =
            "Este pack está vinculado a un evento de randomizador que requiere que parches el ROM antes de jugar.";
        } else if (errObj.code === "randomizer_rom_mismatch") {
          message =
            "El ROM no coincide con el esperado. Asegúrate de que has descargado la versión correcta randomizada.";
        }
        dispatch({type:"activity",packId,at:Date.now(),error:message});
        if (["backup_failed","pinned","instance_busy","install_stopped","loader_unavailable"].includes(errObj.code ?? "")) {
          if (errObj.code !== "install_stopped") toast.error(message);
          await refreshInstallState(packId);
          log({ level: "error", source: "app", text: message });
          return;
        }
        // Broken, not not-installed: files may already be on disk, and hiding
        // that would offer a fresh install over a half-written instance.
        dispatch({
          type: "install/state",
          packId,
          state: { kind: "broken", reason: message },
        });
        log({ level: "error", source: "app", text: message });
        // The failure half of install-done. Without it telemetry only ever sees
        // successes, and an "install success rate" computed from that is 100%
        // by construction — the exact blindness D16 exists to remove.
        void (async () => {
          try {
            const installId = await getInstallId();
            await emitInstallComplete(state.settings, installId, false);
          } catch {
            // Telemetry must never affect the user's install.
          }
        })();
      } finally {
        busy.current.delete(packId);
      }
    },
    [log, manifestFor, signIn, refreshInstallState, confirmHandMods],
  );

  /** Wipe the managed files and install again. One action rather than two
   *  buttons: a player looking at "Dañado" wants a working pack, not a choice
   *  between two verbs whose difference only makes sense to us. */
  const repair = React.useCallback(
    async (packId: string) => {
      const entry = packsRef.current.find((p) => p.pack.id === packId);
      if (!entry || busy.current.has(packId)) return;
      // Repair re-downloads whatever is missing, so it is an install by another
      // name and is unavailable for the same reason.
      if (offlineRef.current) {
        log({
          level: "warn",
          source: "app",
          text: "Reparar necesita conexión para volver a descargar los archivos.",
        });
        return;
      }
      log({
        level: "info",
        source: "app",
        text: `Reparando ${entry.pack.name}…`,
      });
      // The Rust side saves a copy of mods/ and config/ before deleting them.
      if (entry.pack.gameType !== "emulator") {
        log({
          level: "info",
          source: "app",
          text: "Guardando una copia de los mods y la configuración…",
        });
      }
      try {
        const state = await repairInstance(entry.pack.slug);
        dispatch({ type: "install/state", packId, state });
      } catch (err) {
        const failure = err as { message?: string; code?: string };
        const message =
          failure.code === "repair_backup_failed"
            ? translate("packs", "repairBackupFailed")
            : (failure.message ?? "No se pudo reparar el pack.");
        toast.error(message);
        // The log keeps the OS detail the toast leaves out.
        log({ level: "error", source: "app", text: failure.message ?? message });
        return;
      }
      await install(packId);
    },
    [install, log],
  );

  const play = React.useCallback(
    async (packId: string) => {
      if (launching.current || runningPackId.current || busy.current.has(packId)) return;
      launching.current = true;
      busy.current.add(packId);
      dispatch({ type: "game/state", game: { kind: "preparing", packId } });
      log({ level: "info", source: "app", text: "Preparando lanzamiento…" });
      try {
        // Before the manifest is read: settling a difference rewrites it.
        if (!(await confirmHandMods(packId, "play"))) {
          dispatch({ type: "game/state", game: { kind: "idle" } });
          return;
        }
        // A launch re-verifies, so it emits install progress as well; the pack
        // card shows that until `game://state` flips to running.
        // The pid is already on its way as a `game://state` running event, and
        // that event is authoritative — a crash can beat this resolve, and
        // dispatching "running" here would paper over it.
        //
        // Emu-M3 — `manifestFor` hits the network, so offline it throws and an
        // already-installed emulator pack could not launch. Fall back to the
        // manifest cached on the last successful fetch: it drives the same
        // Java-free launch, and any randomizer clean-ROM gate is still rebuilt
        // in Rust from the on-disk marker, so the fallback cannot weaken it.
        // Scoped to emulator packs — Minecraft keeps its own offline path.
        let manifest: unknown;
        try {
          manifest = await manifestFor(packId);
        } catch (err) {
          const entry = packsRef.current.find((p) => p.pack.id === packId);
          const cached =
            offlineRef.current && entry?.pack.gameType === "emulator"
              ? await packManifestCached(entry.pack.slug)
              : null;
          if (!cached) throw err;
          log({
            level: "warn",
            source: "app",
            text: "Sin conexión: usando el manifiesto guardado de este pack.",
          });
          manifest = cached;
        }
        try {
          await launchPack(packId, manifest);
        } catch (err) {
          // Launching a Minecraft pack needs a live Minecraft session. When it
          // is missing/expired the backend asks for it; PROMPT here and retry
          // once. Emulator packs launch Minecraft-free and never reach this.
          if ((err as { needsSignin?: boolean })?.needsSignin) {
            const ok = await signIn();
            if (!ok) throw signInCancelledRef.current ? SIGNIN_CANCELLED : err;
            await launchPack(packId, manifest);
          } else {
            throw err;
          }
        }
        dispatch({ type: "pack/played", packId, at: new Date().toISOString() });
        void refreshInstallState(packId);
        // Emit telemetry: game launched (fire and forget)
        void (async () => {
          try {
            const installId = await getInstallId();
            await emitGameLaunch(state.settings, installId);
          } catch {
            // Silently ignore telemetry errors
          }
        })();
      } catch (err) {
        // The player cancelled the sign-in this launch asked for: back to idle
        // with no toast and no game; `finally` below releases the button.
        if (isSigninCancelled(err)) {
          dispatch({ type: "game/state", game: { kind: "idle" } });
          void refreshInstallState(packId);
          return;
        }
        const errObj = err as { message?: string; code?: string };
        let message = errObj.message ?? "No se pudo iniciar el juego.";
        // Map specific error codes to localized messages (randomizer errors)
        if (errObj.code === "install_stopped") {
          message = translate("desktopShell","stopped");
        } else if (errObj.code === "instance_busy") {
          message = translate("desktopShell","busy");
        } else if (errObj.code === "randomizer_not_patched") {
          message =
            "Este pack está vinculado a un evento de randomizador que requiere que parches el ROM antes de jugar.";
        } else if (errObj.code === "randomizer_rom_mismatch") {
          message =
            "El ROM no coincide con el esperado. Asegúrate de que has descargado la versión correcta randomizada.";
        }
        dispatch({ type: "game/state", game: { kind: "idle" } });
        if (errObj.code !== "install_stopped") toast.error(message);
        void refreshInstallState(packId);
        log({ level: "error", source: "app", text: message });
      } finally {
        launching.current = false;
        busy.current.delete(packId);
      }
    },
    [log, manifestFor, refreshInstallState, signIn, confirmHandMods],
  );

  // Preferences live in a JSON file on the Rust side; the mock defaults only
  // ever stand in for the first paint and for browser mode.
  React.useEffect(() => {
    if (settingsLoaded.current) return;
    settingsLoaded.current = true;
    void settingsGet()
      .then((settings) => {
        dispatch({ type: "settings", settings });
        // Before the reveal, so the first frame the player sees is already at
        // their scale rather than snapping a moment later.
        void applyUiScale(settings.uiScale ?? 1);
        // The opt-in gate. Until this runs the flag is false, so anything that
        // crashes before settings load is dropped rather than sent - which is
        // the right way round for a consent switch.
        setCrashReporting(settings.crashReports === true);
      })
      .catch(() => {
        /* defaults are a working launcher; a read failure is not fatal */
      })
      // Gated on for the same reason as auth: the shell reads settings on its
      // first render, and paying with a flash of mock defaults is avoidable
      // when the read is a local file that beats the auth chain every time.
      .finally(() => dispatch({ type: "boot/done", part: "settings" }));
  }, []);

  // Debounced because the memory slider fires per pixel and each save is a file
  // write. The in-memory state updates immediately either way.
  const patchSettings = React.useCallback(
    (patch: Partial<Settings>) => {
      const next = { ...settingsRef.current, ...patch };
      settingsRef.current = next;
      dispatch({ type: "settings", settings: next });
      // Applied immediately, not on the debounced save: the picker has to show
      // its effect as it is used, and zoom is free to set.
      if (patch.uiScale !== undefined) void applyUiScale(patch.uiScale);
      // Applied immediately for the same reason as the zoom, and one more:
      // switching reporting OFF has to stop it now, not after the 300 ms save
      // debounce. A consent toggle that lags is a consent toggle that lies.
      if (patch.crashReports !== undefined) setCrashReporting(patch.crashReports);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void settingsSet(next).catch((err: { message?: string }) => {
          log({
            level: "error",
            source: "app",
            text: err?.message ?? "No se pudieron guardar los ajustes.",
          });
        });
      }, 300);
    },
    [log],
  );

  React.useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    },
    [],
  );

  const stop = React.useCallback(() => {
    const packId = runningPackId.current;
    if (!packId || !window.confirm(translate("desktopShell", "confirmStop"))) return;
    void stopGame(packId, currentRun.current).catch(() => toast.error(translate("desktopShell", "stopFailed")));
  }, []);

  const queueUpdates = React.useCallback(async (packIds:string[]) => {
    const eligible = packsRef.current.filter(p => p.state.kind === "outdated" && p.origin === "managed" && !busy.current.has(p.pack.id));
    dispatch({type:"queue/enqueue",packIds:packIds.filter(id=>eligible.some(p=>p.pack.id===id))});
  }, []);
  const stopUpdateQueue = React.useCallback(() => dispatch({type:"queue/stop"}), []);
  const processing = React.useRef<string | null>(null);
  React.useEffect(() => {
    const { current, queued } = state.updateQueue;
    if (!current) {
      if (queued[0]) dispatch({type:"queue/start",packId:queued[0]});
      return;
    }
    if (processing.current) return;
    processing.current = current;
    const run = packsRef.current.some(p=>p.pack.id===current && p.state.kind==="outdated") && !offlineRef.current;
    void (run ? install(current) : Promise.resolve()).finally(()=>{
      processing.current = null;
      if(updateQueueRef.current.current === current) dispatch({type:"queue/done"});
    });
  }, [state.updateQueue,install]);

  // ── Account switching ───────────────────────────────────────────────────
  //
  // The roster lives outside the reducer: it is not derived from the launcher's
  // state, it is what the Rust side has on disk, and it changes on exactly
  // three events (sign-in, switch, remove) which all reload it explicitly.
  const [accounts, setAccounts] = React.useState<AccountEntry[]>([]);
  const [switchingAccount, setSwitchingAccount] = React.useState(false);
  const [revalidating, setRevalidating] = React.useState(false);

  const reloadAccounts = React.useCallback(() => {
    void authAccounts().then(setAccounts);
  }, []);

  // Re-read whenever the signed-in account changes: that covers the restore on
  // launch and every sign-in, without either of them having to remember to.
  const activeUuid = state.account?.uuid ?? null;
  React.useEffect(() => {
    reloadAccounts();
  }, [activeUuid, reloadAccounts]);

  const switchAccount = React.useCallback(
    async (uuid: string) => {
      if (uuid === activeUuid || switchingAccount) return;
      // Same window as the Boffmedia switch: `auth_switch` swaps the MSA
      // session a launch authenticates with, and the running game's is the one
      // it would swap out from under.
      if (refuseWhileBusy()) return;
      setSwitchingAccount(true);
      try {
        const account = await authSwitch(uuid);
        dispatch({
          type: "account/switched",
          account,
        });
        log({
          level: "info",
          source: "app",
          text: `Cuenta activa: ${account.username}`,
        });
      } catch (err) {
        const message =
          (err as { message?: string })?.message ??
          "No se pudo cambiar de cuenta.";
        log({ level: "error", source: "app", text: message });
        // The Rust side prunes an account whose token is gone, so re-reading is
        // what removes the dead row the player just clicked.
        reloadAccounts();
      } finally {
        setSwitchingAccount(false);
      }
    },
    [activeUuid, log, refuseWhileBusy, reloadAccounts, switchingAccount],
  );

  const removeAccount = React.useCallback(
    async (uuid: string) => {
      // Removing the ACTIVE account promotes another one, which is a switch by
      // another name — so it is refused in the same window.
      if (refuseWhileBusy()) return;
      setSwitchingAccount(true);
      try {
        const next = await authRemove(uuid);
        if (next) {
          dispatch({
            type: "account/switched",
            account: next,
          });
        } else {
          // That was the last one; back to the sign-in screen.
          dispatch({ type: "signout" });
        }
      } catch (err) {
        const message =
          (err as { message?: string })?.message ??
          "No se pudo quitar la cuenta.";
        log({ level: "error", source: "app", text: message });
      } finally {
        setSwitchingAccount(false);
        reloadAccounts();
      }
    },
    [log, refuseWhileBusy, reloadAccounts],
  );

  // Re-check the BOFFMEDIA session against `/me` — the launcher JWT is what the
  // pack list authenticates with, and it going stale mid-session is what the
  // "packs won't load / 401" state is. A live answer refreshes the account; a
  // dead one (Rust prunes it and resolves null) lands on BoffSignIn rather than
  // looping. The Minecraft session is a separate, launch-time concern.
  const revalidate = React.useCallback(async () => {
    if (!state.boffAccount || revalidating) return;
    setRevalidating(true);
    try {
      const account = await boffRevalidate();
      if (account) {
        dispatch({ type: "boff/done", account });
        log({ level: "info", source: "app", text: "Sesión revalidada." });
      } else {
        dispatch({ type: "boff/signout" });
        log({
          level: "warn",
          source: "app",
          text: "Tu sesión ya no es válida. Vuelve a autorizar el launcher.",
        });
      }
    } catch (err) {
      const message =
        (err as { message?: string })?.message ??
        "No se pudo revalidar la sesión.";
      log({ level: "error", source: "app", text: message });
    } finally {
      setRevalidating(false);
    }
  }, [state.boffAccount, revalidating, log]);

  // The i18n store is a module-level signal, not React state, so the language
  // is applied by pushing settings.locale into it whenever it changes — the boot
  // load and the Settings selector both flow through here.
  React.useEffect(() => {
    setLocale(state.settings.locale);
  }, [state.settings.locale]);

  const booting = !(
    state.bootAuthDone &&
    state.bootSettingsDone &&
    state.bootPacksDone
  );
  React.useEffect(() => {
    if (booting) return;
    let cancelled = false;
    void activeGame().then(game => {
      if (cancelled || !game || runningPackId.current || launching.current) return;
      runningPackId.current = game.packId ?? null;
      currentRun.current = game.runId;
      dispatch({ type: "game/state", game });
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [booting]);

  const logKey = !booting && boffAccountId && state.account?.uuid
    ? "boff:game-log:" + boffAccountId + ":" + state.account.uuid : null;
  const latestLogs = React.useRef(state.logs);
  latestLogs.current = state.logs;
  React.useEffect(() => {
    if (!state.settings.keepLogs && state.bootSettingsDone) {
      try {
        for (let i=localStorage.length-1;i>=0;i--) {
          const key=localStorage.key(i);
          if(key?.startsWith("boff:game-log:")) localStorage.removeItem(key);
        }
      } catch { /* unavailable */ }
      return;
    }
    if (!logKey) return;
    try {
      if (!state.settings.keepLogs) { localStorage.removeItem(logKey); return; }
      const saved = JSON.parse(localStorage.getItem(logKey) ?? "[]");
      if (Array.isArray(saved) && saved.every(l => l?.runId && typeof l.text === "string")) {
        dispatch({ type: "logs/restore", lines: saved.slice(-300) });
      }
    } catch { /* optional browser storage */ }
    let persisted: LogLine[] | undefined;
    const save = () => {
      if (latestLogs.current === persisted) return;
      const lines = latestLogs.current.filter(l => l.runId).slice(-300)
        .map(l => ({ ...l, text: scrubString(l.text).slice(0, 2048) }));
      try { localStorage.setItem(logKey, JSON.stringify(lines)); persisted = latestLogs.current; } catch { /* quota */ }
    };
    const timer = window.setInterval(save, 5000);
    window.addEventListener("pagehide", save);
    return () => { clearInterval(timer); window.removeEventListener("pagehide", save); };
  }, [logKey, state.settings.keepLogs, state.bootSettingsDone]);
  const hasSession = !!state.boffAccount || state.offline;

  // The tools get the same account. Published rather than read, for the same
  // reason the backend verdict is: the tool host is configured at import time
  // and cannot reach a React context. `booting` maps to "loading" so a tool
  // never paints its signed-out branch over a session still being restored from
  // the credential store.
  React.useEffect(() => {
    const account = state.boffAccount;
    setToolSessionAccount(
      account
        ? {
            id: String(account.id),
            name: account.username,
            avatarUrl: account.avatarUrl ?? null,
            // Listing only — see `ToolSessionUser.roles`. This is what lets the
            // Tools grid leave out a tool the account could never open.
            roles: account.roles ?? [],
          }
        : null,
      booting,
    );
  }, [state.boffAccount, booting]);


  // The signed-out landing redirect to Tools is GONE. It existed for one
  // reason: Play was a sign-in wall, and dropping a player on a wall is worse
  // than dropping them somewhere public. Play is now a working library for a
  // signed-out player (their local packs, plus an invitation to sign in for the
  // server ones), so everyone lands in the same place and the launcher stops
  // having two different front doors depending on who you are.

  const value: Ctx = {
    ...state,
    booting,
    section: sectionOfView(state.view),
    hasSession,
    checkBackend,
    retryBackend,
    dismissBackendNotice: () => dispatch({ type: "backend/dismiss" }),
    goOffline,
    goBoffOffline,
    sessionBusy,
    sessionBusyReason: busyReason,
    selected:
      state.packs.find((p) => p.pack.id === state.selectedPackId) ?? null,
    boffSignIn,
    cancelBoffSignIn,
    boffSignOut: boffSignOutFn,
    boffAccountList,
    switchBoffAccount,
    switchingBoffAccount,
    signIn,
    cancelSignIn,
    signOut: () => {
      // The worst of the account actions to run mid-install, and the one that
      // had no guard: auth_logout forgets the launcher session outright
      // (api.forget_session), so the download's remaining requests do not get a
      // different token, they get NO token.
      if (refuseWhileBusy()) return;
      // "Leave this machine clean": auth_logout forgets every Minecraft account
      // AND the launcher session (api.forget_session), so the renderer drops the
      // Boffmedia principal too and lands back on BoffSignIn.
      void authLogout();
      dispatch({ type: "boff/signout" });
    },
    accounts,
    switchingAccount,
    switchAccount,
    removeAccount,
    revalidate,
    revalidating,
    go: (view, packId, opts) => {
      if (import.meta.env.MODE === "launcher" && sectionOfView(view) === "tools")
        return;
      dispatch({
        type: "view",
        view,
        packId,
        edit: opts?.edit,
        toolId: opts?.toolId,
        settingsSection: opts?.settingsSection,
      });
    },
    editIntent: state.editIntent,
    clearEditIntent: () => dispatch({ type: "editIntent/clear" }),
    reloadPacks: () => setReloadToken((n) => n + 1),
    selectSystem: (system) => dispatch({ type: "system/select", system }),
    install,
    repair,
    refreshInstallState,
    play,
    handModsPrompt,
    answerHandMods,
    stop,
    clearLogs: () => { try { if (logKey) localStorage.removeItem(logKey); } catch { /* unavailable */ } dispatch({ type: "logs/clear" }); },
    patchSettings,
    updateQueue: state.updateQueue,
    queueUpdates,
    removeQueued: packId => dispatch({type:"queue/remove",packId}),
    stopUpdateQueue,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): Ctx {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}
