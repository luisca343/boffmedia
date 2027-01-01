import type { PackManifest } from "@boffmedia/pack-schema"
import type { ContentFile, DirEntry, ExtraFile, World } from "../runtime"
import type {
  CatalogCategory,
  ModFile,
  ModProject,
  ModSearchHit,
  ModSearchPage,
  ResolveSource,
  ResolvedFile,
} from "@boffmedia/ui"

import type {
  Account,
  CrashDiagnosis,
  DeviceCode,
  GameVersion,
  HandMod,
  LoaderVersion,
  LogLine,
  PackEntry,
  PackSummary,
  PackVersionSummary,
  ServerStatus,
  Settings,
} from "./types"

// Stand-in data so every screen is real and demoable WITHOUT the Rust side —
// which is the whole point: `pnpm dev:renderer` runs in a browser, where there
// are no Tauri commands and no pack registry to talk to. On desktop these are
// replaced by the real calls in services/packs.ts.

function version(
  id: string,
  name: string,
  createdAt: string,
  fileCount: number,
  emulatorKind?: "mgba" | "melonds" | null,
): PackVersionSummary {
  return {
    id,
    name,
    createdAt,
    minecraft: "1.21.4",
    loader: "neoforge",
    loaderVersion: "21.4.30",
    emulatorKind: emulatorKind ?? null,
    fileCount,
    optionalFeatureCount: 0,
    changelog: null,
  }
}

// RF-01/RF-03: boff-smp declares a server so the Quick Play flag and the
// status badge are both demoable from `pnpm dev:renderer`.
const SMP_SERVER = { host: "play.boffmedia.es", port: 25565 }

const PACKS: {
  pack: PackSummary
  latest: PackVersionSummary
  server?: { host: string; port: number }
}[] = [
  {
    pack: {
      id: "pk_smp",
      slug: "boff-smp",
      name: "Boff SMP",
      summary: "El pack principal del servidor. Pixelmon, LittleTiles y utilidades.",
      description:
        "El pack insignia de Boffmedia: una experiencia de supervivencia con Pixelmon, construcción avanzada con LittleTiles y decenas de utilidades afinadas por el equipo.",
      iconUrl: null,
      gallery: [{url:new URL("../assets/auth/survival.webp",import.meta.url).href}],
      accessKind: "allowlist",
      gameType: "minecraft",
    },
    latest: version("v_smp_5", "1.4.2", "2026-07-28T18:04:00Z", 84),
    server: SMP_SERVER,
  },
  {
    pack: {
      id: "pk_creative",
      slug: "boff-creativo",
      name: "Boff Creativo",
      summary: "Construcción: WorldEdit, LittleTiles y esquemas compartidos.",
      description: null,
      iconUrl: null,
      gallery: [{url:new URL("../assets/auth/creative.webp",import.meta.url).href}],
      accessKind: "password",
      gameType: "minecraft",
    },
    latest: version("v_cre_2", "0.9.0", "2026-07-11T09:30:00Z", 31),
  },
  {
    pack: {
      id: "pk_eventos",
      slug: "boff-eventos",
      name: "Eventos",
      summary: "Pack ligero para torneos y minijuegos puntuales.",
      description: null,
      iconUrl: null,
      gallery: [{url:new URL("../assets/mock-covers/events.webp",import.meta.url).href}],
      accessKind: "public",
      gameType: "minecraft",
    },
    latest: version("v_evt_1", "2026.7", "2026-07-02T20:00:00Z", 12),
  },
  {
    pack: {
      id: "pk_emulator",
      slug: "test-emulator",
      name: "Test Emulator",
      summary: "Un pack de prueba para emuladores.",
      description: null,
      iconUrl: null,
      gallery: [],
      accessKind: "public",
      gameType: "emulator",
    },
    latest: {
      id: "v_emu_1",
      name: "1.0.0",
      changelog: null,
      createdAt: "2026-07-01T00:00:00Z",
      minecraft: null,
      loader: null,
      loaderVersion: null,
      emulatorKind: "mgba",
      fileCount: 1,
    },
  },
  {
    pack: {
      id: "pk_zomboid",
      slug: "test-zomboid",
      name: "Test Zomboid",
      summary: "Un pack de prueba para Project Zomboid.",
      description: null,
      iconUrl: null,
      gallery: [],
      accessKind: "public",
      gameType: "zomboid",
    },
    latest: {
      id: "v_zom_1",
      name: "1.0.0",
      changelog: null,
      createdAt: "2026-07-01T00:00:00Z",
      minecraft: null,
      loader: null,
      loaderVersion: null,
      fileCount: 1,
    },
  },
  {
    pack: {
      id: "pk_stardew",
      slug: "test-stardew",
      name: "Test Stardew",
      summary: "Un pack de prueba para Stardew Valley.",
      description: null,
      iconUrl: null,
      gallery: [],
      accessKind: "public",
      gameType: "stardew",
    },
    latest: {
      id: "v_std_1",
      name: "1.0.0",
      changelog: null,
      createdAt: "2026-07-01T00:00:00Z",
      minecraft: null,
      loader: null,
      loaderVersion: null,
      fileCount: 1,
    },
  },
]

export const MOCK_ACCOUNT: Account = {
  uuid: "069a79f4-44e9-4726-a5be-fca90e38aaf5",
  username: "Luisca",
  // Notch's skin — a real textures.minecraft.net URL, so dev:renderer exercises
  // the actual crop path rather than only the no-skin fallback.
  skinUrl: "https://textures.minecraft.net/texture/292009a4925b58f02c77dadc3ecef07ea4c7472f64e0fdc32ce5522489362680",
}

export const MOCK_DEVICE_CODE: DeviceCode = {
  userCode: "BOFF-9241",
  verificationUri: "https://www.microsoft.com/link",
  expiresInSeconds: 900,
}

export const MOCK_SETTINGS: Settings = {
  memoryMib: 6144,
  javaPath: null,
  gameDir: "C:\\Users\\luisca\\AppData\\Roaming\\.boff",
  closeOnLaunch: false,
  keepLogs: true,
  retainVersions: 3,
  memoryAuto: false,
  locale: "es",
  packLayout: "card",
  backupBeforeUpdate: true,
  uiScale: 1,
  // Non-empty in the browser mock so `dev:renderer` exercises the inherit path
  // and the flag chips actually render without a desktop build.
  jvmArgs: ["-XX:+UseG1GC"],
  // Off, like the real default: browser mode must not be the one place where
  // reporting looks enabled.
  crashReports: false,
  // Off, like the real default: telemetry is opt-in.
  telemetry: false,
  discordPresence: true,
  // Emulator paths and ROM directories: empty in the browser mock (no settings UI for these yet)
  emulatorPaths: {},
  romDirs: [],
}

/** Browser-mode library. The desktop equivalent is `loadPackEntries`, which
 *  goes through the Rust client — access filtering is the SERVER's job, so a
 *  pack the user cannot see never reaches that list in the first place. */
export function mockPackEntries(): PackEntry[] {
  return [
    {
      ...PACKS[0],
      state: {
        kind: "outdated",
        versionId: "v_smp_4",
        latestVersionId: "v_smp_5",
        sizeBytes: 1_284_000_000,
        missingUserFiles: [],
      },
      lastPlayed: "2026-07-29T21:12:00Z",
      playMs: 45_300_000,
      origin: "managed",
    },
    {
      ...PACKS[1],
      state: { kind: "installed", versionId: "v_cre_2", sizeBytes: 612_000_000 },
      lastPlayed: "2026-07-20T17:45:00Z",
      playMs: 8_700_000,
      origin: "managed",
    },
    { ...PACKS[2], state: { kind: "not-installed" }, lastPlayed: null, origin: "managed" },
    {
      ...PACKS[3],
      state: {
        kind: "installed",
        versionId: "v_emu_1",
        sizeBytes: 500_000_000,
        missingUserFiles: [
          { path: "roms/pokered.gba", hint: "Pokémon Red GBA ROM", fileSize: 16_384_000 },
        ],
      },
      lastPlayed: null,
      origin: "managed",
    },
    { ...PACKS[4], state: { kind: "not-installed" }, lastPlayed: null, origin: "managed" },
    { ...PACKS[5], state: { kind: "not-installed" }, lastPlayed: null, origin: "managed" },
    ...mockLocalPacks().map((manifest) => ({
      pack: {
        id: manifest.pack.id,
        slug: manifest.pack.slug,
        name: manifest.pack.name,
        summary: manifest.pack.summary ?? null,
        description: manifest.pack.description ?? null,
        iconUrl: manifest.pack.iconUrl ?? null,
        gallery: [],
        accessKind: manifest.pack.access.kind,
        gameType: "minecraft" as const,
      },
      latest: {
        id: manifest.version.id,
        name: manifest.version.name,
        minecraft: (manifest.version.dependencies ?? {}).minecraft ?? null,
        loader: null,
        loaderVersion: null,
        fileCount: manifest.version.files.length,
        changelog: null,
        createdAt: manifest.version.createdAt,
      },
      state: { kind: "not-installed" as const },
      lastPlayed: null,
      origin: "local" as const,
      server: manifest.pack.server,
    })),
  ]
}

/** RF-05..RF-09 in browser mode: a small in-memory library so the create/edit,
 *  export and import flows are all developable from `pnpm dev:renderer`. */
const localLibrary: PackManifest[] = [
  {
    formatVersion: 1,
    pack: {
      id: "local:local-mi-pack",
      slug: "local-mi-pack",
      name: "Mi pack",
      access: { kind: "public" },
    },
    version: {
      id: "local-v1",
      name: "local",
      createdAt: "2026-07-15T10:00:00Z",
      dependencies: { minecraft: "1.21.4" },
      // Enough rows to review the content list: two with a newer version in
      // the catalog fixtures below, one already current, one CurseForge file.
      files: [
        { path: "mods/fabric-api-1.0.0.jar", sha512: "1".repeat(128), fileSize: 2_100_000, env: { client: "required", server: "required" },
          source: { kind: "modrinth", projectId: "P7dR8mSH", versionId: "P7dR8mSH-v1" } },
        { path: "mods/sodium-1.0.0.jar", sha512: "2".repeat(128), fileSize: 1_400_000, env: { client: "required", server: "unsupported" },
          source: { kind: "modrinth", projectId: "AANobbMI", versionId: "AANobbMI-v1" } },
        { path: "mods/lithium-1.0.0.jar", sha512: "3".repeat(128), fileSize: 700_000, env: { client: "optional", server: "optional" },
          source: { kind: "modrinth", projectId: "gvQqBUqZ", versionId: "gvQqBUqZ-v1" } },
        { path: "mods/appleskin-neoforge-mc1.21-3.0.9.jar", sha512: "4".repeat(128), fileSize: 74_000, env: { client: "required", server: "optional" },
          source: { kind: "curseforge", projectId: 248787, fileId: 5501234 } },
      ],
    },
  },
]

export function mockLocalPacks(): PackManifest[] {
  return localLibrary.map((m) => structuredClone(m))
}

/** Browser mode has no Rust to reach Mojang, so the pickers get a short,
 *  static list — enough to exercise both selects without a network call. */
export function mockGameVersions(): GameVersion[] {
  return [
    { id: "1.21.4", type: "release", releaseTime: "2024-12-03T10:00:00Z", latest: true },
    { id: "1.21.1", type: "release", releaseTime: "2024-08-08T10:00:00Z", latest: false },
    { id: "1.20.4", type: "release", releaseTime: "2023-12-07T10:00:00Z", latest: false },
    { id: "1.20.1", type: "release", releaseTime: "2023-06-12T10:00:00Z", latest: false },
    { id: "1.19.4", type: "release", releaseTime: "2023-03-14T10:00:00Z", latest: false },
  ]
}

export function mockLoaderVersions(): LoaderVersion[] {
  return [
    { version: "21.4.30", stable: true, latest: true, recommended: true },
    { version: "21.4.29", stable: true, latest: false, recommended: false },
    { version: "21.4.28-beta", stable: false, latest: false, recommended: false },
  ]
}

/** RF-03/RF-04 in browser mode: one clearly online server (players + MOTD) and
 *  one offline one, so both badge states are visible without a real ping. */
export function mockServerStatus(host: string): ServerStatus {
  if (host === SMP_SERVER.host) {
    return {
      online: true,
      players: { online: 10, max: 32 },
      motd: "Test Server",
      latencyMs: 34,
    }
  }
  return { online: false, players: null, motd: null, latencyMs: null }
}

const LOG_SEED: [LogLine["level"], LogLine["source"], string][] = [
  ["info", "app", "Resolviendo versión 1.21.4 (neoforge 21.4.30)"],
  ["info", "app", "Java 21 encontrado en el sistema — se omite la descarga"],
  ["info", "app", "84 archivos verificados, 3 pendientes de descarga"],
  ["debug", "app", "classpath: 214 entradas"],
  ["info", "game", "[main/INFO] Setting user: Luisca"],
  ["info", "game", "[Render thread/INFO] OpenGL: NVIDIA 560.94"],
  ["warn", "game", "[Worker-1/WARN] Mod 'oldmod' usa una API obsoleta"],
  ["info", "game", "[Render thread/INFO] Sound engine started"],
  ["error", "game", "[Worker-2/ERROR] No se pudo cargar la textura boff:items/missing"],
  ["info", "game", "[Render thread/INFO] Created: 1024x512 textures-atlas"],
]

/** Browser-mode stand-in for the tail of a crashed session, plus the verdict
 *  `install/crash.rs` produces for exactly these lines. Keeping the two in one
 *  place is what makes `dev:renderer` a real preview of the crash UI. */
export const MOCK_CRASH_LOG: [LogLine["level"], LogLine["source"], string][] = [
  ["error", "game", "[main/ERROR] Incompatible mods found!"],
  [
    "error",
    "game",
    "net.fabricmc.loader.impl.FormattedException: Some of your mods are incompatible!",
  ],
  [
    "error",
    "game",
    "\tMod 'Sodium' (sodium) 0.5.8 requires any version of fabric api, which is missing!",
  ],
]

export const MOCK_DIAGNOSIS: CrashDiagnosis = {
  id: "fabric-api-missing",
  kind: "missing-dependency",
  title: "Falta Fabric API",
  explanation: "Uno de los mods necesita Fabric API y no está instalado en esta instancia.",
  action:
    "Repara la instalación desde la ficha del pack; si el problema sigue, avisa a los " +
    "administradores del pack: falta un mod obligatorio en el manifiesto.",
  evidence: [MOCK_CRASH_LOG[2][2].trim()],
}

/** Browser-mode stand-in for the `game://log` stream. On desktop the real lines
 *  arrive one at a time from the game's stdout. */
export function mockLogs(): LogLine[] {
  const base = Date.now() - LOG_SEED.length * 1400
  return LOG_SEED.map(([level, source, text], i) => ({
    ts: base + i * 1400,
    level,
    source,
    text,
  }))
}

// ── Mod catalog ────────────────────────────────────────────────────────────
// `pnpm --filter launcher dev:renderer` has no Rust and therefore no Modrinth.
// These fixtures are what let the whole picker — browse, detail, files,
// dependency resolution — be built and reviewed in a plain browser tab.

const catalogHits: ModSearchHit[] = [
  {
    platform: "modrinth",
    projectId: "P7dR8mSH",
    slug: "fabric-api",
    iconUrl: "https://cdn.modrinth.com/data/P7dR8mSH/icon.png",
    name: "Fabric API",
    summary: "Lightweight and modular API providing common hooks and intercompatibility.",
    downloads: 4_200_000,
    author: "modmuss50",
    categories: ["library", "fabric"],
    updatedAt: "2026-06-01T10:00:00Z",
    clientSide: "required",
    serverSide: "required",
  },
  {
    platform: "modrinth",
    projectId: "AANobbMI",
    slug: "sodium",
    iconUrl: "https://cdn.modrinth.com/data/AANobbMI/icon.png",
    name: "Sodium",
    summary: "A modern rendering engine that greatly improves frame rates.",
    downloads: 3_100_000,
    author: "jellysquid3",
    categories: ["optimization", "fabric"],
    updatedAt: "2026-05-20T10:00:00Z",
    clientSide: "required",
    serverSide: "unsupported",
  },
  {
    platform: "modrinth",
    projectId: "gvQqBUqZ",
    slug: "lithium",
    iconUrl: "https://cdn.modrinth.com/data/gvQqBUqZ/icon.png",
    name: "Lithium",
    summary: "No-compromises game logic and server optimisation mod.",
    downloads: 1_800_000,
    author: "jellysquid3",
    categories: ["optimization", "fabric"],
    updatedAt: "2026-04-11T10:00:00Z",
    clientSide: "optional",
    serverSide: "optional",
  },
  {
    platform: "modrinth",
    projectId: "YL57xq9U",
    slug: "iris",
    iconUrl: "https://cdn.modrinth.com/data/YL57xq9U/icon.png",
    name: "Iris Shaders",
    summary: "Shaders compatibles con OptiFine que funcionan junto a Sodium.",
    downloads: 2200000,
    author: "coderbot",
    categories: ["decoration", "fabric"],
    updatedAt: "2026-12-14T10:00:00Z",
    clientSide: "required",
    serverSide: "unsupported",
  },
  {
    platform: "modrinth",
    projectId: "NNAgCjsB",
    slug: "entityculling",
    iconUrl: "https://cdn.modrinth.com/data/NNAgCjsB/icon.png",
    name: "Entity Culling",
    summary: "Deja de dibujar entidades y bloques con entidad que no se ven, para ganar rendimiento en bases grandes.",
    downloads: 1400000,
    author: "tr7zw",
    categories: ["optimization", "fabric"],
    updatedAt: "2026-12-07T10:00:00Z",
    clientSide: "required",
    serverSide: "unsupported",
  },
  {
    platform: "modrinth",
    projectId: "uXXizFIs",
    slug: "ferrite-core",
    iconUrl: "https://cdn.modrinth.com/data/uXXizFIs/icon.png",
    name: "FerriteCore",
    summary: "Reduce el uso de memoria del juego. Útil tanto en el cliente como en el servidor.",
    downloads: 1200000,
    author: "malte0811",
    categories: ["optimization", "fabric"],
    updatedAt: "2026-11-20T10:00:00Z",
    clientSide: "required",
    serverSide: "required",
  },
  {
    platform: "modrinth",
    projectId: "mOgUt4GM",
    slug: "modmenu",
    iconUrl: "https://cdn.modrinth.com/data/mOgUt4GM/icon.png",
    name: "Mod Menu",
    summary: "Añade una pantalla con la lista de mods y acceso a sus ajustes.",
    downloads: 1100000,
    author: "Prospector",
    categories: ["utility", "fabric"],
    updatedAt: "2026-11-30T10:00:00Z",
    clientSide: "required",
    serverSide: "unsupported",
  },
]

const shaderHit: ModSearchHit = {
  platform: "modrinth",
  projectId: "HVnmMxH1",
  slug: "complementary-reimagined",
  iconUrl: "https://cdn.modrinth.com/data/HVnmMxH1/icon.png",
  name: "Complementary Shaders",
  summary: "Un shader pensado para verse bien y rendir bien en casi cualquier equipo.",
  downloads: 9_800_000,
  author: "EminGT",
  categories: ["atmosphere", "iris"],
  updatedAt: "2026-12-01T10:00:00Z",
  clientSide: "required",
  serverSide: "unsupported",
}

export function mockCatalogSearch(query?: string, projectType?: string): ModSearchPage {
  // Shaders get one fixture hit of their own so the tabs are distinguishable in
  // browser mode; every other non-mod type is empty.
  if (projectType && projectType !== "mod") {
    const hits = projectType === "shader" ? [shaderHit] : []
    return { hits: structuredClone(hits), total: hits.length }
  }
  const needle = (query ?? "").trim().toLowerCase()
  const hits = needle
    ? catalogHits.filter((h) => h.name.toLowerCase().includes(needle))
    : catalogHits
  return { hits: structuredClone(hits), total: hits.length }
}

export function mockCatalogCategories(): CatalogCategory[] {
  return [
    { id: "optimization", name: "optimization" },
    { id: "library", name: "library" },
    { id: "adventure", name: "adventure" },
  ]
}

export function mockCatalogProject(projectId: string): ModProject | null {
  const hit = [...catalogHits, shaderHit].find((h) => h.projectId === projectId)
  if (!hit) return null
  return {
    ...structuredClone(hit),
    description: `${hit.summary}\n\nFixture description for browser mode.`,
    gameVersions: ["1.21.4", "1.21.1"],
    loaders: ["fabric", "quilt"],
    gallery: [],
    sourceUrl: `https://github.com/example/${hit.slug}`,
    clientSide: hit.clientSide ?? "unknown",
    serverSide: hit.serverSide ?? "unknown",
  }
}

export function mockCatalogVersions(projectId: string): ModFile[] {
  const hit = [...catalogHits, shaderHit].find((h) => h.projectId === projectId)
  if (!hit) return []
  // Sodium depends on Fabric API here so the dependency walk has something to
  // walk in browser mode.
  const dependencies =
    projectId === "AANobbMI"
      ? [{ platform: "modrinth" as const, projectId: "P7dR8mSH", relation: "required" as const }]
      : projectId === "YL57xq9U"
        ? [{ platform: "modrinth" as const, projectId: "AANobbMI", relation: "required" as const }]
        : []
  // Sodium and Lithium have a newer release, so «Buscar actualizaciones» has
  // something to offer on the browser-mode local pack.
  const newer: ModFile[] = projectId === "AANobbMI" || projectId === "gvQqBUqZ"
    ? [{
        platform: "modrinth",
        fileId: `${projectId}-v2`,
        versionNumber: "1.1.0",
        displayName: `${hit.name} 1.1.0`,
        fileName: `${hit.slug}-1.1.0.jar`,
        fileSize: 520 * 1024,
        gameVersions: ["1.21.4"],
        releaseType: "release",
        datePublished: "2026-07-01T10:00:00Z",
        sha512: "d".repeat(128),
        downloadable: true,
        loaders: ["fabric"],
        dependencies,
      }]
    : []
  const beta: ModFile[] = projectId === "AANobbMI"
    ? [{
        platform: "modrinth",
        fileId: `${projectId}-v3-beta`,
        versionNumber: "1.2.0-beta.1",
        displayName: `${hit.name} 1.2.0-beta.1`,
        fileName: `${hit.slug}-1.2.0-beta.1.jar`,
        fileSize: 530 * 1024,
        gameVersions: ["1.21.4"],
        releaseType: "beta",
        datePublished: "2026-07-20T10:00:00Z",
        sha512: "e".repeat(128),
        downloadable: true,
        loaders: ["fabric"],
        dependencies,
      }]
    : []
  return [
    ...beta,
    ...newer,
    {
      platform: "modrinth",
      fileId: `${projectId}-v1`,
      versionNumber: "1.0.0",
      displayName: `${hit.name} 1.0.0`,
      fileName: `${hit.slug}-1.0.0.jar`,
      fileSize: 512 * 1024,
      gameVersions: ["1.21.4"],
      releaseType: "release",
      datePublished: "2026-06-01T10:00:00Z",
      sha512: "a".repeat(128),
      downloadable: true,
      loaders: ["fabric"],
      dependencies,
    },
  ]
}

export function mockCatalogResolve(source: ResolveSource): ResolvedFile | null {
  if (source.kind === "curseforge") return null
  const fileName =
    source.kind === "url"
      ? (source.url.split("?")[0].split("/").filter(Boolean).pop() ?? "file.jar")
      : `${source.versionId}.jar`
  return { sha512: "a".repeat(128), fileSize: 512 * 1024, fileName, source }
}

// ── Instance content / files / worlds ──────────────────────────────────────
// Browser mode has no instance on disk, so these stand in for one that is
// installed, has a disabled mod, and has been played.

/** Hand-dropped jars, for browser mode. One identifiable and one not, because
 *  the row renders differently for each: a real title and icon when Modrinth
 *  knows the hash, the bare filename when it does not. */
export function mockExtraFiles(): ExtraFile[] {
  return [
    {
      path: "mods/journeymap-neoforge-1.21.1-6.0.0.jar",
      size: 4_800_000,
      enabled: true,
      sha512: "c".repeat(128),
    },
    {
      path: "mods/my-private-build.jar",
      size: 220_000,
      enabled: false,
    },
  ]
}

/** One difference of each kind, so the notice can be reviewed in a browser. */
export function mockHandMods(): HandMod[] {
  const jar = (path: string, name: string | null, version: string | null, fill: string) => ({
    path, name, version, sha512: fill.repeat(128), size: 1_200_000,
  })
  return [
    {
      kind: "replaced", packOnDisk: false, packInstalled: true,
      file: jar("mods/sodium-0.6.1.jar", "Sodium", "0.6.1", "d"),
      pack: jar("mods/sodium-0.6.0.jar", "Sodium", "0.6.0", "a"),
    },
    {
      kind: "changed", packOnDisk: false, packInstalled: true,
      file: jar("mods/fabric-api-0.115.0.jar", "Fabric API", "0.115.0", "e"),
      pack: jar("mods/fabric-api-0.115.0.jar", "Fabric API", "0.115.0", "f"),
    },
    {
      kind: "added", packOnDisk: false, packInstalled: false, pack: null,
      file: jar("mods/journeymap-neoforge-1.21.1-6.0.0.jar", "JourneyMap", "6.0.0", "c"),
    },
    {
      kind: "missing", packOnDisk: false, packInstalled: true, file: null,
      pack: jar("mods/legacy-tweaks.jar", null, null, "b"),
    },
  ]
}

export function mockContent(): ContentFile[] {
  return [
    {
      path: "mods/fabric-api-0.115.0.jar",
      size: 2_100_000,
      isMod: true,
      optional: false,
      enabled: true,
      installed: true,
      source: { kind: "modrinth", versionId: "P7dR8mSH-v1" },
    },
    {
      path: "mods/sodium-0.6.0.jar",
      size: 1_400_000,
      isMod: true,
      optional: true,
      // Disabled on purpose: the toggle's "off" rendering is otherwise never
      // exercised in browser mode.
      enabled: false,
      installed: true,
      source: { kind: "modrinth", versionId: "AANobbMI-v1" },
    },
    {
      path: "config/sodium-options.json",
      size: 4_200,
      isMod: false,
      optional: false,
      enabled: true,
      installed: true,
      source: { kind: "override", sha512: "b".repeat(128) },
    },
    {
      path: "mods/legacy-tweaks.jar",
      size: 380_000,
      isMod: true,
      optional: false,
      enabled: true,
      installed: false,
      source: { kind: "url", url: "https://example.com/legacy-tweaks.jar" },
    },
  ]
}

export function mockDirEntries(rel: string): DirEntry[] {
  if (rel === "") {
    return [
      { path: "config", name: "config", isDir: true, size: 0, modified: 1_760_000_000_000 },
      { path: "mods", name: "mods", isDir: true, size: 0, modified: 1_760_000_000_000 },
      { path: "saves", name: "saves", isDir: true, size: 0, modified: 1_762_000_000_000 },
      { path: "options.txt", name: "options.txt", isDir: false, size: 3_400, modified: 1_761_000_000_000 },
    ]
  }
  if (rel === "mods") {
    return [
      { path: "mods/fabric-api-0.115.0.jar", name: "fabric-api-0.115.0.jar", isDir: false, size: 2_100_000, modified: 1_760_000_000_000 },
      { path: "mods/sodium-0.6.0.jar.disabled", name: "sodium-0.6.0.jar.disabled", isDir: false, size: 1_400_000, modified: 1_760_000_000_000 },
    ]
  }
  return []
}

export function mockWorlds(): World[] {
  return [
    {
      folder: "Nuevo-mundo",
      name: "Nuevo mundo",
      lastPlayed: 1_762_000_000_000,
      sizeBytes: 184_000_000,
      gameMode: "survival",
      hardcore: false,
      version: "1.21.4",
      hasIcon: false,
    },
    {
      folder: "creativo",
      name: "Pruebas creativo",
      lastPlayed: 0,
      sizeBytes: 12_000_000,
      gameMode: "creative",
      hardcore: false,
      version: "1.21.4",
      hasIcon: false,
    },
  ]
}

// ── Local pack metadata mocks ──────────────────────────────────────────────

/** Mock data for local pack icons (maps slug to data URL or null). */
const mockPackIcons = new Map<string, string | null>()

/** Mock data for gallery images (maps slug to list of filenames). */
const mockPackGalleries = new Map<string, string[]>()

export function mockLocalPackIcon(slug: string): string | null {
  return mockPackIcons.get(slug) ?? null
}

export function mockSetLocalPackIcon(slug: string, dataUrl: string | null): void {
  if (dataUrl === null) {
    mockPackIcons.delete(slug)
  } else {
    mockPackIcons.set(slug, dataUrl)
  }
}

export function mockLocalPackGalleryList(slug: string): string[] {
  return mockPackGalleries.get(slug) ?? []
}

export function mockAddGalleryImage(slug: string): string {
  const filename = `gallery-image-${Date.now()}.png`
  const images = mockPackGalleries.get(slug) ?? []
  images.push(filename)
  mockPackGalleries.set(slug, images)
  return filename
}

export function mockLocalPackGalleryImage(slug: string, filename: string): string | null {
  const images = mockPackGalleries.get(slug) ?? []
  if (!images.includes(filename)) return null
  // Return a simple placeholder image
  return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
}

export function mockRemoveGalleryImage(slug: string, filename: string): void {
  const images = mockPackGalleries.get(slug) ?? []
  const filtered = images.filter((f) => f !== filename)
  mockPackGalleries.set(slug, filtered)
}

// ── Emulator mocks ────────────────────────────────────────────────────────

/** Mock emulator status lookup. */
export function mockEmulatorStatus(kind: "mgba" | "melonds"): any {
  if (kind === "melonds") {
    return {
      resolved: {
        path: "C:\\Games\\EmuDeck\\Emulators\\melonDS\\melonDS.exe",
        source: "emudeck",
      },
    }
  }
  // mgba: unresolved for demo purposes
  return {}
}

/** Mock ROM scan result for an instance. */
export function mockInstanceUserFilesScan(slug: string): any {
  if (slug === "test-emulator") {
    return {
      satisfied: [],
      stillMissing: ["roms/pokered.gba"],
    }
  }
  return { satisfied: [], stillMissing: [] }
}
