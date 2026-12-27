import {
  apiAuthedAutoBinaryPOST,
  apiAuthedAutoDELETE,
  apiAuthedAutoGET,
  apiAuthedAutoPATCH,
  apiAuthedAutoPOST,
  apiAuthedAutoPOSTWithHeaders,
} from '@/services/boffAPI';
import { STEP_UP_HEADER } from '@/services/api/boffmedia/stepUp';

// The launcher's pack registry, admin half. The launcher itself
// talks to /packs/launcher/* with its own session; nothing here is reachable
// without BOFF_ADMIN.
//
// Types are declared locally rather than imported from @boffmedia/pack-schema:
// these are the API's response shapes, which are not the manifest — the
// manifest is what the LAUNCHER consumes, and conflating the two is how a
// dashboard ends up rendering fields the API never sends.

export type PackAccessKind = 'public' | 'password' | 'allowlist';
export type PackLoader = 'forge' | 'neoforge' | 'fabric-loader' | 'quilt-loader';

// gameType is part of the admin types. These reconcile with
// @boffmedia/pack-schema via `pnpm generate:shared` once the API DTO is live.
export type GameType = 'minecraft' | 'emulator' | 'zomboid' | 'stardew';

/** The heap and JVM flags a version RECOMMENDS. Declared here rather than
 *  imported from @boffmedia/pack-schema for the reason above — but the
 *  ALLOWLIST is imported, not re-declared: `judgeJvmArg` is one grammar shared
 *  by the editor, the API's zod pass and the launcher, and a second copy is
 *  exactly how the dashboard would start accepting flags the launcher drops. */
export interface PackRuntimeInput {
  memoryMib?: number;
  jvmArgs?: string[];
}

/** A pack's Quick Play target — present only for "server packs". Port defaults
 *  to the vanilla 25565 when omitted. */
export interface ServerAddress {
  host: string;
  port?: number;
}

export interface AdminPack {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  iconUrl: string | null;
  accessKind: PackAccessKind;
  server?: { host?: string; port?: number } | null;
  archived: boolean;
  hasPassword: boolean;
  aclCount: number;
  versionCount: number;
  latestVersionId: string | null;
  gameType: GameType;
  createdAt: string;
  updatedAt: string;
}

/** The list row plus the two long fields the list omits. Declared locally until
 *  `pnpm generate:shared` picks up the GET /packs/admin/:id entity. */
export interface AdminPackDetail extends AdminPack {
  description: string | null;
  gallery: GalleryImage[] | null;
}

export interface PackVersionRow {
  id: string;
  packId: string;
  name: string;
  /** null for every non-Minecraft version. */
  minecraft: string | null;
  loader: PackLoader | null;
  loaderVersion: string | null;
  fileCount: number;
  worldCount: number;
  published: boolean;
  notes: string | null;
  /** Player-facing "what changed", shown on the pack page and in the app.
   *  Awaiting reconciliation via pnpm generate:shared, like the field below. */
  changelog: string | null;
  // Emulator pack fields — awaiting reconciliation via pnpm generate:shared
  emulatorKind?: 'mgba' | 'melonds';
  createdAt: string;
}

/** A direct grant, keyed on the account that holds it. */
export interface AccessRow {
  userId: number;
  username: string;
  email: string;
  source: 'admin' | 'invite';
  sourceRef: string | null;
  grantedAt: string;
}

/** A pre-grant to a raw Minecraft UUID with no account behind it yet. */
export interface LegacyAccessRow {
  uuid: string;
  grantedAt: string;
}

export interface UserSearchHit {
  id: number;
  username: string;
  email: string;
}

/** An event whose membership entitles its members to the pack. These people
 *  hold no ACL row — access is derived live from the membership. */
export interface GrantingEvent {
  eventId: number;
  title: string;
  status: string;
  visibility: string;
  memberCount: number;
}

export interface PackAccess {
  grants: AccessRow[];
  legacy: LegacyAccessRow[];
  events: GrantingEvent[];
}

export interface InviteRow {
  code: string;
  packId: string;
  createdBy: number | null;
  createdAt: string;
  expiresAt: string | null;
  maxUses: number;
  uses: number;
  revoked: boolean;
}

export interface AuditRow {
  id: number;
  packId: string | null;
  uuid: string | null;
  action: string;
  meta: Record<string, unknown> | null;
  at: string;
}

export interface GalleryImage {
  url: string;
  alt?: string;
}

export interface CreatePackInput {
  slug: string;
  name: string;
  summary?: string;
  description?: string;
  iconUrl?: string;
  gallery?: GalleryImage[];
  gameType?: GameType;
  accessKind: PackAccessKind;
  password?: string;
  server?: ServerAddress;
}

export interface BundledWorld {
  folder: string;
  source: {
    kind: 'override';
    blobSha512: string;
  };
  sizeBytes: number;
  sha512: string;
}

export interface UpdatePackInput {
  name?: string;
  summary?: string;
  description?: string;
  iconUrl?: string;
  gallery?: GalleryImage[];
  accessKind?: PackAccessKind;
  password?: string;
  /** `null` clears it (back to a client pack); an object sets it. */
  server?: ServerAddress | null;
  archived?: boolean;
}

export interface CreateVersionInput {
  name: string;
  minecraft?: string;
  loader?: PackLoader;
  loaderVersion?: string;
  notes?: string;
  /** PackFile[] — the API validates this with @boffmedia/pack-schema. */
  files: unknown[];
  worlds?: BundledWorld[];
  // Emulator pack fields — awaiting reconciliation via pnpm generate:shared
  emulator?: { kind: 'mgba' | 'melonds'; rom: string; args?: string[] };
  initialFiles?: unknown[];
  /** OptionalGroup[] — the content a player chooses from. Typed as unknown[]
   *  like the rest of the manifest payload: the API's zod pass is the authority,
   *  and a second shape declared here is a second thing to keep in step. */
  optionalGroups?: unknown[];
  /** The heap and JVM flags this version recommends. Typed concretely rather
   *  than as `unknown` because the editor reads both fields back on a clone. */
  runtime?: PackRuntimeInput;
}

// The catalog vocabulary is shared with apps/desktop, which browses mods too
// but reaches Modrinth directly instead of through these routes. It lives in
// @boffmedia/ui next to the <ModBrowser> that renders it; a second copy here
// is how the two ends start disagreeing about a field. Re-exported so existing
// `from '@/services/api/boffmedia/packsService'` imports keep working.
export type {
  CatalogCategory,
  CatalogLoader,
  CatalogProjectType,
  CatalogSort,
  ModDependency,
  ModFile,
  ModPlatform,
  ModProject,
  ModSearchHit,
  ModSearchInput,
  ModSearchPage,
  ResolveSource,
  ResolvedFile,
  SideSupport,
} from '@boffmedia/ui';

import type {
  CatalogCategory,
  CatalogLoader,
  CatalogProjectType,
  ModFile,
  ModPlatform,
  ModProject,
  ModSearchHit,
  ModSearchInput,
  ModSearchPage,
  ResolveSource,
  ResolvedFile,
} from '@boffmedia/ui';

export interface GameVersion {
  id: string;
  type: 'release' | 'snapshot' | 'old_beta' | 'old_alpha';
  releaseTime: string;
  latest: boolean;
}

export interface LoaderVersion {
  version: string;
  stable: boolean;
  latest: boolean;
  recommended: boolean;
}

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export class PacksService {
  static list(includeArchived = false) {
    return apiAuthedAutoGET<AdminPack[]>(
      `/packs/admin${includeArchived ? '?archived=true' : ''}`,
    );
  }

  static create(input: CreatePackInput) {
    return apiAuthedAutoPOST<{ id: string }>('/packs/admin', input);
  }

  /** The only read that carries `description`/`gallery` — the list omits both,
   *  so an edit form MUST prefill from here or it blanks them on save. */
  static detail(id: string) {
    return apiAuthedAutoGET<AdminPackDetail>(`/packs/admin/${id}`);
  }

  static update(id: string, input: UpdatePackInput) {
    return apiAuthedAutoPATCH<void>(`/packs/admin/${id}`, input);
  }

  // ── Versions ─────────────────────────────────────────────────────────────

  static versions(packId: string) {
    return apiAuthedAutoGET<PackVersionRow[]>(`/packs/admin/${packId}/versions`);
  }

  static createVersion(packId: string, input: CreateVersionInput) {
    return apiAuthedAutoPOST<{ id: string }>(`/packs/admin/${packId}/versions`, input);
  }

  /** The only call that returns a version's `files` — the list endpoint omits
   *  them. This is what "clone" and "edit draft" start from. */
  static versionDetail(packId: string, versionId: string) {
    return apiAuthedAutoGET<
      PackVersionRow & {
        files: unknown[];
        emulator?: { kind: 'mgba' | 'melonds'; rom: string; args?: string[] };
        initialFiles?: unknown[];
        optionalGroups?: unknown[];
        runtime?: PackRuntimeInput;
      }
    >(`/packs/admin/${packId}/versions/${versionId}`);
  }

  /** Drafts only: the API refuses to rewrite a published version, because
   *  launchers have already installed against its manifest. */
  static updateVersion(packId: string, versionId: string, input: CreateVersionInput) {
    return apiAuthedAutoPATCH<void>(`/packs/admin/${packId}/versions/${versionId}`, input);
  }

  static deleteVersion(packId: string, versionId: string) {
    return apiAuthedAutoDELETE<void>(`/packs/admin/${packId}/versions/${versionId}`);
  }

  /** Publishing also makes this the pack's latest version — one step, so the
   *  two can never disagree.
   *
   *  `stepUpToken` is a fresh two-factor confirmation: this is the moment the
   *  version starts installing itself on other people's machines, and an admin
   *  session that has been sitting in a browser for hours is not enough. */
  static publishVersion(
    packId: string,
    versionId: string,
    stepUpToken: string,
  ) {
    return apiAuthedAutoPOSTWithHeaders<void>(
      `/packs/admin/${packId}/versions/${versionId}/publish`,
      {},
      { [STEP_UP_HEADER]: stepUpToken },
    );
  }

  // ── Override blobs ───────────────────────────────────────────────────────

  /** Is this content already stored? Blobs are content-addressed, so a hit
   *  means the exact bytes are there and the upload can be skipped. */
  static blobStatus(sha512: string) {
    return apiAuthedAutoGET<{ present: boolean; sizeBytes: number | null }>(
      `/packs/admin/blobs/${sha512}`,
    );
  }

  /** Upload one override file. The returned sha512 is the SERVER's hash of the
   *  bytes it received — that is the value a manifest must reference, never one
   *  computed here, or the launcher's verification fails after download. */
  static uploadBlob(file: Blob, signal?: AbortSignal) {
    return apiAuthedAutoBinaryPOST<{ sha512: string; size: number }>(
      '/packs/admin/blobs',
      file,
      undefined,
      signal,
    );
  }

  /** The same upload in parts, for files the proxy refuses as one request. */
  static startBlobUpload(size: number) {
    return apiAuthedAutoPOST<{ uploadId: string; partSize: number }>(
      '/packs/admin/blobs/uploads',
      { size },
    );
  }

  static uploadBlobPart(
    uploadId: string,
    offset: number,
    part: Blob,
    signal?: AbortSignal,
  ) {
    return apiAuthedAutoBinaryPOST<{ received: number }>(
      `/packs/admin/blobs/uploads/${uploadId}/parts?offset=${offset}`,
      part,
      undefined,
      signal,
    );
  }

  static completeBlobUpload(uploadId: string, sha512: string) {
    return apiAuthedAutoPOST<{ sha512: string; size: number }>(
      `/packs/admin/blobs/uploads/${uploadId}/complete`,
      { sha512 },
    );
  }

  static abortBlobUpload(uploadId: string) {
    return apiAuthedAutoDELETE<void>(`/packs/admin/blobs/uploads/${uploadId}`);
  }

  // ── Mod catalog ──────────────────────────────────────────────────────────

  /** With no `query` this browses the catalog by `sort` — that is what lets the
   *  picker show something before the admin has typed anything. */
  static searchMods(input: ModSearchInput) {
    return apiAuthedAutoGET<ModSearchPage>(
      `/packs/admin/catalog/search${queryString({
        platform: input.platform,
        query: input.query,
        gameVersion: input.gameVersion,
        loader: input.loader,
        // Sent only when on, as the string the DTO's transform expects. Omitted
        // rather than sent as "false" because `queryString` takes strings and
        // numbers, and absent already means false on the server.
        includeFabricViaConnector: input.includeFabricViaConnector ? 'true' : undefined,
        page: input.page,
        pageSize: input.pageSize,
        projectType: input.projectType,
        sort: input.sort,
        category: input.category,
      })}`,
    );
  }

  static categories(platform: ModPlatform, projectType: CatalogProjectType = 'mod') {
    return apiAuthedAutoGET<CatalogCategory[]>(
      `/packs/admin/catalog/categories${queryString({ platform, projectType })}`,
    );
  }

  static project(platform: ModPlatform, projectId: string) {
    return apiAuthedAutoGET<ModProject>(`/packs/admin/catalog/${platform}/${projectId}`);
  }

  /** One batched call per platform — this is how a dependency list gets names
   *  and icons instead of bare ids. */
  static projectSummaries(platform: ModPlatform, ids: string[]) {
    return apiAuthedAutoGET<ModSearchHit[]>(
      `/packs/admin/catalog/projects${queryString({ platform, ids: ids.join(',') })}`,
    );
  }

  // ── Version metadata (autocompletion) ────────────────────────────────────

  static minecraftVersions() {
    return apiAuthedAutoGET<GameVersion[]>('/packs/admin/meta/minecraft');
  }

  /** `loader` is the MANIFEST id ("fabric-loader"), not the catalog id. */
  static loaderVersions(loader: PackLoader, minecraft: string) {
    return apiAuthedAutoGET<LoaderVersion[]>(
      `/packs/admin/meta/loader${queryString({ loader, minecraft })}`,
    );
  }

  static curseforgeFiles(
    projectId: string,
    filters: { gameVersion?: string; loader?: CatalogLoader; pageSize?: number } = {},
  ) {
    return apiAuthedAutoGET<ModFile[]>(
      `/packs/admin/catalog/curseforge/${projectId}/files${queryString({
        gameVersion: filters.gameVersion,
        loader: filters.loader,
        pageSize: filters.pageSize,
      })}`,
    );
  }

  static modrinthVersions(
    projectId: string,
    filters: { gameVersion?: string; loader?: CatalogLoader } = {},
  ) {
    return apiAuthedAutoGET<ModFile[]>(
      `/packs/admin/catalog/modrinth/${projectId}/versions${queryString({
        gameVersion: filters.gameVersion,
        loader: filters.loader,
      })}`,
    );
  }

  /** CurseForge publishes only sha1/md5, so the server downloads and hashes the
   *  bytes for `curseforge` and `url` sources — this call can take seconds. */
  static resolveFile(source: ResolveSource) {
    return apiAuthedAutoPOST<ResolvedFile>('/packs/admin/catalog/resolve', { source });
  }

  // ── Access ───────────────────────────────────────────────────────────────

  static access(packId: string) {
    return apiAuthedAutoGET<PackAccess>(`/packs/admin/${packId}/access`);
  }

  static searchUsers(q: string) {
    return apiAuthedAutoGET<UserSearchHit[]>(
      `/packs/admin/users/search?q=${encodeURIComponent(q)}`,
    );
  }

  static grantToUser(packId: string, userId: number) {
    return apiAuthedAutoPOST<void>(`/packs/admin/${packId}/access`, { userId });
  }

  /** `source` scopes the revoke to one grant source (admin vs invite) so the
   *  other survives; older APIs ignore the param and delete both. */
  static revokeFromUser(packId: string, userId: number, source?: 'admin' | 'invite') {
    return apiAuthedAutoDELETE<void>(
      `/packs/admin/${packId}/access/user/${userId}${source ? `?source=${source}` : ''}`,
    );
  }

  /** Pre-grant to a UUID for a player who has not registered yet. */
  static grant(packId: string, uuid: string) {
    return apiAuthedAutoPOST<void>(`/packs/admin/${packId}/access/legacy`, {
      uuid,
    });
  }

  static revoke(packId: string, uuid: string) {
    return apiAuthedAutoDELETE<void>(
      `/packs/admin/${packId}/access/legacy/${uuid}`,
    );
  }

  // ── Invites ──────────────────────────────────────────────────────────────

  static invites(packId: string) {
    return apiAuthedAutoGET<InviteRow[]>(`/packs/admin/${packId}/invites`);
  }

  static createInvite(packId: string, maxUses: number, expiresAt?: string) {
    return apiAuthedAutoPOST<{ code: string }>(`/packs/admin/${packId}/invites`, {
      maxUses,
      ...(expiresAt ? { expiresAt } : {}),
    });
  }

  static revokeInvite(code: string) {
    return apiAuthedAutoDELETE<void>(`/packs/admin/invites/${code}`);
  }

  // ── Audit ────────────────────────────────────────────────────────────────

  static audit(packId: string, limit = 50) {
    return apiAuthedAutoGET<AuditRow[]>(`/packs/admin/${packId}/audit?limit=${limit}`);
  }
}
