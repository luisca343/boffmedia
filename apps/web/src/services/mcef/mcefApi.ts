import { PossibleSpawn } from '@/app/smartrotom/pokedex/_components/PossibleSpawns';
import { QueryResult, isMinecraft, mcefQuery } from './mcefHelper';
import { getPlayerPositionPlaceholder, getSpawnsPlaceholder } from './mcefPlaceholders';
import { CallData } from '@/components/smartrotom/types/call';
import { UserQuestData } from '@/types/misiones';

export async function openGarage(): Promise<QueryResult<{ status: 'ok' }>> {
    if (typeof window === 'undefined' || !isMinecraft()) return { status: 503 };
    return mcefQuery<{ status: 'ok' }>('OPEN_GARAGE');
}

// junctionType: "roundabout", "junction" or "" from Wingull Roads. Absent when the server predates it.
export type RoadNode = { cell: { x: number; z: number }; label: string; group: string; code: string; road: string; advertised: boolean; junctionType?: string };
// Wingull Roads SL5 (additive). `causes` is absent on a server that predates it: read `closed` both ways then.
// `direction` is 'AB' (from link.a to link.b), 'BA' or 'both'. Keys (`x,z/cara>x,z/cara`, or `x,z/cara` for an access)
// name the link in restriction ops; `key` is absent when the server does not publish it.
// `via` is the road the link belongs to, as its signs write it ("N-20"); empty or absent when it is not known.
export type RoadCauseKind = 'manual' | 'work' | 'issue' | 'cut' | 'legacy';
export type RoadCauseDirection = 'both' | 'AB' | 'BA';
export type RoadCause = { id: string; kind: RoadCauseKind | string; direction: RoadCauseDirection; reason: string; key?: string };
export type RoadLink = { a: number; b: number; length: number; closed: boolean; broken: boolean; path: number[]; key?: string; causes?: RoadCause[]; via?: string };
/** `revision` is the network revision expected by restriction ops; absent on a server that predates SL5. */
export type RoadView = { version: string; nodes: RoadNode[]; links: RoadLink[]; revision?: number };
export type RoadEdit = { version: string; index: number; enabled: boolean } & (
    { action: 'link' } | { action: 'node'; label: string; code: string; road: string }
);
/** Revision-checked ops. The mod forwards the whole object as the Roads body, so it travels inside `edit`. */
export type RoadRestrictionEdit =
    | { action: 'restriction.add'; expectedRevision: number; key: string; cause: { kind: 'manual' | 'work' | 'issue' | 'cut'; direction: RoadCauseDirection; reason: string } }
    | { action: 'restriction.remove'; expectedRevision: number; key: string; causeId: string };

export async function roadNetwork(edit?: RoadEdit | RoadRestrictionEdit): Promise<QueryResult<RoadView>> {
    if (!isMinecraft()) return { status: 503 };
    return edit ? mcefQuery<RoadView>('ROAD_MAP_APPLY', { edit }) : mcefQuery<RoadView>('ROAD_MAP_GET');
}

export type McUserData = {
    username: string;
    uuid: string;
    world: string;
    x: number;
    y: number;
    z: number;
    /**
     * Dimension id the player stands in (`minecraft:the_nether`, …). Absent on
     * a jar older than the misiones-dimension branch; `world` is the save name,
     * not this.
     */
    dimension?: string;
    /**
     * Which grant contract this jar speaks. `"source"` = the backend decides the
     * items; **absent means legacy** (the page names them), because 1.16.5 has no
     * such field. Never default this to the new contract: jars update whenever a
     * player gets one and the page redeploys instantly, so the two are never in
     * step and a build-time flag could only ever be right for one of them.
     */
    cajaProtocol?: 'source';
    missionParcelVersion?: number;
    /**
     * `true` when this jar can apply Armourer's Workshop skins from a Caja grant (the mod is
     * loaded). Absent or false = a stale jar: never claim `skin:*` rows through it.
     */
    cajaSkinDelivery?: boolean;
    /**
     * World context, from the pokedex-world-context branch of the mod. All four are optional:
     * an older jar sends none of them, and the page then behaves as it did before.
     */
    /** Biome resource location at the player's feet, e.g. `terralith:shrubland`. */
    biome?: string;
    /** Ticks into the Minecraft day, 0..23999. */
    dayTime?: number;
    /** Pixelmon WorldTime names active now (DAWN, MORNING, DAY, MIDDAY, AFTERNOON, DUSK, NIGHT, MIDNIGHT). */
    timeSlots?: string[];
    weather?: 'CLEAR' | 'RAIN' | 'STORM';
};

/**
 * `GET_USER_DATA` as the game answers it, with no placeholder on error: callers that must tell
 * "the game said nothing" from "the game said so" (the Pokédex's place reading) use this one.
 */
export async function readUserData(): Promise<QueryResult<McUserData>> {
    return mcefQuery<McUserData>('GET_USER_DATA');
}

export async function getMcUserData(): Promise<QueryResult<McUserData>> {
    const result = await mcefQuery<McUserData>('GET_USER_DATA');
    if (result.error) {
        // Outside the in-game webview there is no bridge: that is the normal browser case, not an error.
        if (isMinecraft()) console.error('Error fetching user data:', result.error);
        return { data: { username: '', uuid: '', world: '', x: 0, y: 0, z: 0 }, status: 500 };
    } else {
        console.log('getDatosUsuarioMC', result.data);
    }
    return result;
}

export type McJoinResult = {
    ok: boolean;
    username: string;
    /** Undashed, as Mojang stores it. The API re-dashes it; nothing here should. */
    uuid: string;
};

/**
 * Step 2 of the Mojang identity handshake: asks the mod to complete
 * `session/minecraft/join` with the running game's own access token, against the
 * `serverId` the API just issued.
 *
 * The token never reaches this page — the mod does the join and the API confirms
 * it with Mojang directly. That is the point: `/auth/loginmc` trusted the
 * `MC_WORLD` string, which ships in this very bundle, so a public UUID was enough
 * to impersonate anyone.
 *
 * A jar older than this query answers `Unknown query type`, which `mcefQuery`
 * surfaces as status 400 — see the legacy fallback in AppWrapper.
 */
export async function joinMinecraftServer(serverId: string): Promise<QueryResult<McJoinResult>> {
    return mcefQuery<McJoinResult>('MC_JOIN_SERVER', { serverId });
}

/** Lowercase unlike every other query here: the mod registered it as `getMisiones`. */
export async function getMisiones(): Promise<QueryResult<UserQuestData>> {
    const result = await mcefQuery<UserQuestData>('getMisiones');
    // Outside the in-game webview there is no bridge: the normal browser case, not an error.
    if (result.error && isMinecraft()) {
        console.error('Error fetching misiones:', result.error);
    }
    return result;
}

export async function openPC(): Promise<void> {
    const result = await mcefQuery<void>('OPEN_PC', {});
    if (result.error) {
        console.error('Error in openPC:', result.error);
        throw new Error(result.error);
    }
}

/**
 * Pixelmon's spawn specs pick the Sinistea/Polteageist variant with `palette:phony|authentic`,
 * but the species data models it as the `phony`/`antique` forms and has no palette of either
 * name. Passed through, the spawn reads "Sinistea Falsificado Genuino", keys the dex on the
 * wrong form, and resolves to the phony sprite via the manifest's palette fallback.
 */
const SPEC_PALETTE_FORMS: Record<string, string> = { phony: 'phony', authentic: 'antique' };

function normalizeSpawnVariant(spawn: PossibleSpawn): PossibleSpawn {
    const form = SPEC_PALETTE_FORMS[spawn.palette];
    return form ? { ...spawn, form, palette: 'none' } : spawn;
}

/**
 * The live spawn list around the player, as the mod reports it. Outside the game
 * (or when the read fails) the result carries `error` and NO data — callers that
 * must tell "nothing nearby" from "could not read" use this one.
 */
export async function readSpawns(): Promise<QueryResult<PossibleSpawn[]>> {
    const result = await mcefQuery<PossibleSpawn[]>('GET_SPAWNS');
    if (result.error) return result;
    return { ...result, data: result.data?.map(normalizeSpawnVariant) };
}

/**
 * `readSpawns` with the static placeholder substituted on error. The placeholder
 * is a fixed species list with a uniform `percentage: 5` — never present it as
 * live data (the Pokédex home showed every spawn at 5.00 % because of it).
 */
export async function getSpawns(): Promise<QueryResult<PossibleSpawn[]>> {
    const result = await readSpawns();
    if (result.error) {
        return { data: getSpawnsPlaceholder, status: 200 } as QueryResult<PossibleSpawn[]>;
    }
    return result;
}

export async function setCall(callData: CallData): Promise<QueryResult<any>> {
    const result = await mcefQuery<any>('SET_CALL', {...callData});
    if (result.error) {
        console.error('Error setting call:', result.error);
    }
    return result;
}

export async function leaveCall(callData: CallData): Promise<QueryResult<any>> {
    const result = await mcefQuery<any>('LEAVE_CALL', {...callData});
    if (result.error) {
        console.error('Error leaving call:', result.error);
    }
    return result;
}

export async function sendChatMessage(message: string): Promise<QueryResult<any>> {
    const result = await mcefQuery<any>('CHAT_MESSAGE', { message });
    if (result.error) {
        console.error('Error sending chat message:', result.error);
    }
    return result;
}

export async function taxiTeleport(destination: { id: string }): Promise<QueryResult<any>> {
    const result = await mcefQuery<any>('TAXI_TELEPORT', destination);
    if (result.error) {
        console.error('Error teleporting via taxi:', result.error);
    }
    return result;
}

type ObjetoMC = {
    id: string;
    cantidad: number;
}

/**
 * Grant a box by naming a **source**. The backend picks the items, so a modified
 * client cannot mint its own. Only jars advertising `cajaProtocol: "source"` on
 * `getUserData` understand this — check first, and fall back to `darCajaLegacy`.
 */
export async function darCaja(source: string, ids?: number[]): Promise<QueryResult<any>> {
    const result = await mcefQuery<any>('DAR_CAJA', ids ? { source, ids } : { source });
    if (result.error) {
        console.error('Error giving box:', result.error);
    }
    return result;
}

/**
 * The 1.16.5 contract: the page names the items and the mod grants them, with no
 * backend call at all — so a modified client can mint anything. That hole cannot
 * be closed from here; only the 1.21.1 port can close it. Kept because it is what
 * every jar in the wild currently speaks.
 *
 * Retire this, and the `cajaProtocol` branch in `claimReward`, once no jar without
 * that field is left.
 */
export async function darCajaLegacy(objetos: ObjetoMC[]): Promise<QueryResult<any>> {
    const result = await mcefQuery<any>('DAR_CAJA', { objetos });
    if (result.error) {
        console.error('Error giving box (legacy):', result.error);
    }
    return result;
}

export interface ScreenshotOptions {
  includeUI?: boolean;      // Include Minecraft HUD/UI elements
  format?: 'png' | 'jpeg';  // Image format
  quality?: number;         // JPEG quality (1-100), ignored for PNG
}

export interface Position {
  x: number;
  y: number;
  z: number;
}

export interface BlockInfo {
  x: number;
  y: number;
  z: number;
  block: string;
}

export interface LocationData {
  playerPosition: Position;
  lookingAt?: BlockInfo;
}

export interface PokemonEntity {
  type: 'pokemon';
  species: string;
  dex: number;
  form: string;
  palette: string;
  distance: number;
  coverage: number;
  position: Position;
}

export interface StatueEntity {
  type: 'statue';
  species: string;
  dex: number;
  distance: number;
  coverage: number;
  position: Position;
}

export interface NPCEntity {
  type: 'npc';
  name: string;
  distance: number;
  coverage: number;
  position: Position;
}

export interface OtherEntity {
  type: 'other';
  name: string;
  distance: number;
  coverage: number;
  position: Position;
}

export type DetectedEntity = PokemonEntity | StatueEntity | OtherEntity | NPCEntity;

export interface ScreenshotResponse {
  success: boolean;
  image?: string;  // Data URL (data:image/png;base64,...)
  location?: LocationData;
  entities?: DetectedEntity[];
  error?: string;
}

/**
 * Captures a screenshot of the Minecraft game window
 * @param options Screenshot options
 * @returns Promise with the screenshot as a base64 data URL
 */
export async function takeScreenshot(
  options: ScreenshotOptions = {}
): Promise<ScreenshotResponse> {
  const result = await mcefQuery<{
    image: string;
    location: LocationData;
    entities: DetectedEntity[];
  }>('takeScreenshot', {
    includeUI: options.includeUI ?? true,
    format: options.format ?? 'png',
    quality: options.quality ?? 90
  });

  if (result.error) {
    return {
      success: false,
      error: result.error
    };
  }

  const data = result.data  as ScreenshotResponse


  return {
    success: true,
    image: data.image,
    location: data.location,
    entities: data.entities
  } as ScreenshotResponse
}

export interface ZoomLevelResponse {
  success: boolean;
  level?: number;
  multiplier?: number;
  factor?: number;
  error?: string;
}

export interface ZoomChangedDetail {
  level: number;
  factor: number;
}

export interface FlashlightResponse {
  success: boolean;
  /** The switch — what the page's button reflects. */
  on?: boolean;
  /** `on` AND the camera still in hand. The mod owns this; the page cannot derive it. */
  active?: boolean;
  error?: string;
}

export interface FlashlightChangedDetail {
  on: boolean;
}

declare global {
  interface WindowEventMap {
    'teras:zoomchanged': CustomEvent<ZoomChangedDetail>;
    'teras:flashlightchanged': CustomEvent<FlashlightChangedDetail>;
    /** Ctrl+Alt+C in the game (notas-capture branch of the mod). Carries no data. */
    'teras:capture': CustomEvent<Record<string, never>>;
  }
}

/**
 * The mod pushes only for its own keybinds (`+`/`-`, `L`) — a set from this page fires
 * nothing, since the page already knows. Without these subscriptions a keypress moves the
 * viewfinder while the page's readout sits stale.
 *
 * The mod emits each change twice, as a `window.on*Changed` global AND this event. Take one
 * or the other, never both, or every keypress lands twice.
 */
function subscribe<K extends 'teras:zoomchanged' | 'teras:flashlightchanged' | 'teras:capture'>(
  type: K,
  handler: (detail: WindowEventMap[K]['detail']) => void
): () => void {
  const listener = (e: WindowEventMap[K]) => handler(e.detail);
  window.addEventListener(type, listener);
  return () => window.removeEventListener(type, listener);
}

/** @returns an unsubscribe function */
export function subscribeZoomChanged(handler: (detail: ZoomChangedDetail) => void): () => void {
  return subscribe('teras:zoomchanged', handler);
}

/** @returns an unsubscribe function */
export function subscribeFlashlightChanged(handler: (detail: FlashlightChangedDetail) => void): () => void {
  return subscribe('teras:flashlightchanged', handler);
}

/** Two pushes of one keypress land closer together than this (ms); a second press is further apart. */
const CAPTURE_PUSH_WINDOW_MS = 400;

/**
 * Ctrl+Alt+C in the game. The mod pushes the event to EVERY live browser and the page also
 * hears the key itself when focus is inside it, so one press can arrive twice: the handler runs
 * once per press (a repeat inside the window is dropped).
 * @returns an unsubscribe function
 */
export function subscribeCapture(handler: () => void): () => void {
  let last = 0;
  return subscribe('teras:capture', () => {
    const now = Date.now();
    if (now - last < CAPTURE_PUSH_WINDOW_MS) return;
    last = now;
    handler();
  });
}

/** The player's feet block and dimension, from the light `getPlayerPosition` query. */
export interface PlayerPosition {
  x: number;
  y: number;
  z: number;
  /** Dimension id, e.g. `minecraft:overworld`. */
  dimension: string;
}

/**
 * `getPlayerPosition` as the game answers it, with NO placeholder on error: an old jar, no
 * world loaded or a plain browser all carry `error` and no data. Anything that stores the
 * result (the capture's «Con ubicación») must use this one.
 */
export async function readPlayerPosition(): Promise<QueryResult<PlayerPosition>> {
  return mcefQuery<PlayerPosition>('getPlayerPosition');
}

/**
 * `readPlayerPosition` with a fixed placeholder on error, for screens that only need
 * something to draw outside the game. Never store it: it is not where the player is.
 */
export async function getPlayerPosition(): Promise<QueryResult<PlayerPosition>> {
  const result = await readPlayerPosition();
  if (result.error || !result.data) {
    return { data: getPlayerPositionPlaceholder, status: 200 };
  }
  return result;
}

/**
 * Gets the current zoom level from Minecraft
 * @returns Promise with the current zoom level (0-4)
 */
export async function getZoomLevel(): Promise<ZoomLevelResponse> {
  const result = await mcefQuery<{
    zoomLevel: number;
    zoomMultiplier: number;
    zoomFactor: number;
  }>('getZoomLevel');

  if (result.error) {
    return {
      success: false,
      error: result.error
    };
  }

  return {
    success: true,
    level: result.data?.zoomLevel,
    multiplier: result.data?.zoomMultiplier,
    factor: result.data?.zoomFactor
  };
}

export interface Waypoint {
  name: string;
  x: number;
  y: number;
  z: number;
  color?: string;
  dimension?: string;
}

export interface WaypointsResponse {
  success: boolean;
  waypoints?: Waypoint[];
  error?: string;
}

/**
 * Gets all waypoints from Xaero's Minimap/Worldmap
 * @returns Promise with the list of waypoints
 */
export async function getWaypoints(): Promise<WaypointsResponse> {
  const result = await mcefQuery<{
    status: string;
    waypoints: Waypoint[];
  }>('GET_WAYPOINTS');

  if (result.error) {
    return {
      success: false,
      error: result.error
    };
  }

  return {
    success: true,
    waypoints: result.data?.waypoints || []
  };
}

export interface AddWaypointParams {
  name?: string;
  x: number;
  y: number;
  z: number;
  color?: string;
  /** Dimension id the waypoint belongs to. Sent only when set (older jars ignore it). */
  dimension?: string;
}

export interface AddWaypointResponse {
  success: boolean;
  /** True when the mod answered `status: "exists"`: the waypoint was already there. */
  exists?: boolean;
  error?: string;
}

/**
 * Adds a new waypoint to Xaero's Minimap/Worldmap
 * @param params Waypoint parameters (name, x, y, z, color)
 * @returns Promise indicating success or failure
 */
export async function addWaypoint(params: AddWaypointParams): Promise<AddWaypointResponse> {
  const result = await mcefQuery<{
    status: string;
  }>('ADD_WAYPOINT', {
    name: params.name || 'waypoint',
    x: params.x,
    y: params.y,
    z: params.z,
    color: params.color || '#FFFFFF',
    ...(params.dimension ? { dimension: params.dimension } : {})
  });

  if (result.error) {
    return {
      success: false,
      error: result.error
    };
  }

  return {
    success: true,
    ...(result.data?.status === 'exists' ? { exists: true } : {})
  };
}

/**
 * Sets the zoom level in Minecraft
 * @param level Zoom level (0-4): 0 = 1x, 1 = 1.5x, 2 = 2x, 3 = 3x, 4 = 4x
 * @returns Promise with the new zoom level
 */
export async function setZoomLevel(level: number): Promise<ZoomLevelResponse> {
  // No zoomMultiplier in this reply, unlike getZoomLevel's.
  const result = await mcefQuery<{
    zoomLevel: number;
    zoomFactor: number;
  }>('setZoomLevel', { level });

  if (result.error) {
    return {
      success: false,
      error: result.error
    };
  }

  return {
    success: true,
    level: result.data?.zoomLevel,
    factor: result.data?.zoomFactor
  };
}

/**
 * Gets the flashlight state from Minecraft
 * @returns Promise with the switch (`on`) and whether it is actually lit (`active`)
 */
export async function getFlashlight(): Promise<FlashlightResponse> {
  const result = await mcefQuery<{
    on: boolean;
    active: boolean;
  }>('getFlashlight');

  if (result.error) {
    return {
      success: false,
      error: result.error
    };
  }

  return {
    success: true,
    on: result.data?.on,
    active: result.data?.active
  };
}

/**
 * Sets the flashlight switch in Minecraft
 * @param on The switch. The light only actually lights if the camera is still in hand.
 * @returns Promise with the resulting `on`/`active`
 */
export async function setFlashlight(on: boolean): Promise<FlashlightResponse> {
  const result = await mcefQuery<{
    on: boolean;
    active: boolean;
  }>('setFlashlight', { on });

  if (result.error) {
    return {
      success: false,
      error: result.error
    };
  }

  return {
    success: true,
    on: result.data?.on,
    active: result.data?.active
  };
}
export type McNearbyPlayer = {
    name: string;
    /** Blocks between the two players, as the mod measures it. */
    distance: number;
};

const NEARBY_PLAYERS_TIMEOUT_MS = 3000;

/**
 * Players standing near this one, as the mod reports them. Display-only (Starbank's
 * "Cerca de ti"): the names are resolved against the API before anything is paid, so a
 * modified client gains nothing. Outside the game, on error or on timeout the list is
 * empty, never an error.
 */
export async function getNearbyPlayers(): Promise<McNearbyPlayer[]> {
    if (!isMinecraft()) return [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), NEARBY_PLAYERS_TIMEOUT_MS); });
    const result = await Promise.race([mcefQuery<McNearbyPlayer[]>('getNearbyPlayers'), timeout]).finally(() => clearTimeout(timer));
    if (!result || result.error || !Array.isArray(result.data)) return [];
    return result.data.filter(
        (p) => p && typeof p.name === 'string' && p.name !== '' && typeof p.distance === 'number' && Number.isFinite(p.distance),
    );
}


// ---------------------------------------------------------------------------
// Garage and GPS contract v1 (Wingull). Source of truth: dev83 CONTRATO.md.
// Web and Teras must agree on these names; see the contract before changing a type.
// ---------------------------------------------------------------------------

/** Stable domain codes the mod answers with `cb.failure(409, code)`. Compare these, never the text. */
export const ROAD_ERROR_CODES = [
    'phone_closed', 'not_overworld', 'no_network', 'stale_network', 'unknown_vehicle',
    'stale_revision', 'off_road', 'unreachable', 'no_access', 'stale_preview', 'bad_request',
] as const;
export type RoadErrorCode = (typeof ROAD_ERROR_CODES)[number];

/** `unknown` = a failure outside the contract; `no_client` = no MCEF bridge (status 503). */
export type RoadFailureCode = RoadErrorCode | 'no_client' | 'unknown';

/** Maps a failed `QueryResult` to a stable code. Never inspect the human text. */
export function roadErrorCode(result: { error?: string; status: number }): RoadFailureCode {
    if (result.status === 503) return 'no_client';
    const code = (ROAD_ERROR_CODES as readonly string[]).find((c) => c === result.error);
    return (code as RoadErrorCode | undefined) ?? 'unknown';
}

/** Codes Roads puts in front of a restriction failure: `[stale_revision] La red cambió…`. Compare the code, never the text. */
export const ROAD_RESTRICTION_ERROR_CODES = ['stale_revision', 'bad_request', 'unknown_key', 'cause_not_found'] as const;
export type RoadRestrictionErrorCode = (typeof ROAD_RESTRICTION_ERROR_CODES)[number];

/** `unknown` = a failure with no recognised code, including old jars that answer without one. */
export function roadRestrictionErrorCode(error: string | undefined): RoadRestrictionErrorCode | 'unknown' {
    const match = /^\[([a-z_]+)\]/.exec(error ?? '');
    const code = (ROAD_RESTRICTION_ERROR_CODES as readonly string[]).find((c) => c === match?.[1]);
    return (code as RoadRestrictionErrorCode | undefined) ?? 'unknown';
}

export type RoadCapabilities = { contract: 1; service?: boolean; dispatch?: boolean; garage: boolean; navigation: boolean; marker: boolean };

export type GarageModel = {
    id: string;
    name: string;
    family: "suv" | "mpv" | "car" | "van" | "bus" | "scooter" | "truck" | "boat" | "recovery";
    seats: number;
    available: boolean;
};

export type GarageFile = {
    model: string;
    code: string;
    state: "STORED" | "RESERVED" | "REVIEW" | "UNKNOWN";
    reason?: string;
};

export type RoadVehicle = {
    code?: string;
    modelId?: string;
    observed?: number;
    fuel?: number;
    damage?: number;
    ref: string;
    model: string;
    live: boolean;
    driving: boolean;
    marked: boolean;
    pinned: boolean;
    /** Owner only (the mod sends it solely for the holder); rounded to the block. */
    x: number;
    z: number;
    /** Blocks in a straight line from the player. */
    distance: number;
};

export type RoadGarage = {
    catalog?: GarageModel[];
    files?: GarageFile[];
    history?: string[];
    revision: string;
    synced: boolean;
    truncated: boolean;
    vehicles: RoadVehicle[];
};

export type RoadDestination = { kind: 'node'; version: string; index: number } | { kind: 'vehicle'; ref: string };

export type RoadPreview = {
    id: string;
    version: string;
    destination: { kind: 'node' | 'vehicle'; label: string };
    from: string;
    distance: number;
    /** X/Z flattened, oriented from the player to the destination. */
    path: number[];
    walk?: { x: number; z: number; distance: number };
};

export type RoadTripRef = { kind: 'node' | 'vehicle'; label: string };

export type RoadGuideState = 'ready' | 'arrived' | 'waiting' | 'offRoad' | 'closed' | 'noRoute' | 'walk';
export type RoadManeuver = 'straight' | 'left' | 'right' | 'turnAround' | 'roundabout' | 'arrive';

export type RoadGuide = {
    state: RoadGuideState;
    maneuver?: RoadManeuver;
    exit?: number;
    /** Metres until the manoeuvre. */
    distance?: number;
    /** Metres until the destination. */
    remaining?: number;
    road?: string;
    toward?: string;
};

/**
 * Contract v1.1 (additive). While a trip runs, `path` is the flattened X/Z of what is left of the route,
 * oriented from the player to the destination, and `target` is the destination point. Older Teras
 * omit both; the map then draws only what it drew before.
 */
export type RoadRouteState =
    | { active: false }
    | { active: true; trip: string; destination: RoadTripRef; guide: RoadGuide; path?: number[]; target?: { x: number; z: number } };

const ROAD_LOOKUP_TIMEOUT_MS = 3000;

/** Resolves `'unsupported'` on any error, missing bridge or 3 s without an answer (old Teras jars). */
export async function roadCapabilities(): Promise<RoadCapabilities | 'unsupported'> {
    const caps = await probeRoadCapabilities();
    return caps === 'phone_closed' ? 'unsupported' : caps;
}

/** MCEF can preload the garage in hand, before the player opens the screen. */
export async function probeRoadCapabilities(): Promise<RoadCapabilities | 'unsupported' | 'phone_closed'> {
    if (!isMinecraft()) return 'unsupported';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ROAD_LOOKUP_TIMEOUT_MS); });
    const result = await Promise.race([mcefQuery<RoadCapabilities>('ROAD_CAPABILITIES'), timeout]).finally(() => clearTimeout(timer));
    if (result?.error === 'phone_closed') return 'phone_closed';
    if (!result || result.error || !result.data) return 'unsupported';
    return result.data;
}

export async function roadGarageGet(): Promise<QueryResult<RoadGarage>> {
    if (!isMinecraft()) return { status: 503 };
    return mcefQuery<RoadGarage>('ROAD_GARAGE_GET');
}

export async function roadMarkSet(input: { ref: string; marked: boolean; revision: string }): Promise<QueryResult<{ ref: string; marked: boolean; pinned: boolean; revision: string }>> {
    if (!isMinecraft()) return { status: 503 };
    return mcefQuery<{ ref: string; marked: boolean; pinned: boolean; revision: string }>('ROAD_MARK_SET', { ...input });
}

export async function roadRoutePreview(destination: RoadDestination): Promise<QueryResult<RoadPreview>> {
    if (!isMinecraft()) return { status: 503 };
    return mcefQuery<RoadPreview>('ROAD_ROUTE_PREVIEW', { destination });
}

export async function roadRouteStart(id: string): Promise<QueryResult<{ trip: string; destination: RoadTripRef }>> {
    if (!isMinecraft()) return { status: 503 };
    return mcefQuery<{ trip: string; destination: RoadTripRef }>('ROAD_ROUTE_START', { id });
}

export async function roadRouteState(): Promise<QueryResult<RoadRouteState>> {
    if (!isMinecraft()) return { status: 503 };
    return mcefQuery<RoadRouteState>('ROAD_ROUTE_STATE');
}

export async function roadRouteStop(trip: string): Promise<QueryResult<{ stopped: boolean }>> {
    if (!isMinecraft()) return { status: 503 };
    return mcefQuery<{ stopped: boolean }>('ROAD_ROUTE_STOP', { trip });
}


export type ServiceAction = "read" | "tow" | "unstick" | "confirm" | "accept" | "cancel" | "board" | "stay" | "retry"
  | "store" | "release" | "lend" | "cargo" | "help" | "revoke" | "leave"
export type ServiceRequest = { action: ServiceAction; ref?: string; ticket?: string; value?: string; name?: string }
export type ServiceVehicle = { plate?: string | null; ref: string; code: string; model: string; state: string; owner: boolean; active: boolean }
export type ServiceFrame = {
  enabled: true
  ref?: string
  ticket?: string
  result: "read" | "ok" | "denied" | "stale"
  /** Why the last action was turned down, already in the player's words. Absent on older servers. */
  message?: string
  towWait: number
  unstickWait: number
  canHelp: boolean
  busy: boolean
  close: boolean
  kind: string
  truncated?: boolean
  vehicles: ServiceVehicle[]
  bays: { id: string; x: number; z: number; blocks: number; status: string; nearby: boolean; parked: boolean }[]
  loans: { name: string; until: number; help: boolean; cargo: boolean }[]
  receipt?: { time: number; ok: boolean; tow: boolean; destination: string; message?: string }
  job?: {
    number: string; remaining?: number; eta?: number; phase: string; tow: boolean; destination: string; travel: boolean; physical: boolean; assisted: boolean; stage?: string; waitSeconds?: number
    x?: number; z?: number; blocks?: number; loaded?: boolean; stopped?: boolean; alternative?: string; reason?: string
  }
}

// Never retry a write on timeout. A fresh read recovers the open incident or receipt.
export async function roadService(input: ServiceRequest): Promise<ServiceFrame | "unsupported" | "phone_closed" | null> {
  if (!isMinecraft()) return "unsupported"
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 6500) })
  const { action, ref, ticket, value, name } = input
  const res = await Promise.race([mcefQuery<ServiceFrame | {enabled:false}>("ROAD_SERVICE", {action,ref,ticket,value,name}), timeout])
    .finally(() => clearTimeout(timer))
  if (action === "read" && res?.error === "phone_closed") return "phone_closed"
  if (!res?.data || res.error) return null
  return res.data.enabled ? res.data : "unsupported"
}
