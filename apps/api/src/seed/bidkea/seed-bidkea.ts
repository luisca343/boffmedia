import * as dotenv from 'dotenv';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import pino from 'pino';
import {
  BIDKEA_ROOMS,
  BIDKEA_SKIN_TYPES,
  BidkeaRoom,
  BidkeaSkinType,
} from '../../_db/schema/SmartRotomBidkea';
import { BidkeaPiecesRepository } from '../../api/smartrotom/bidkea/repositories/pieces.repository';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
  PieceUpsert,
} from '../../api/smartrotom/bidkea/repositories/interfaces/pieces.repository.interface';

const logger = pino({ name: 'bidkea-seed' });

/** A skin id that starts with this is a stand-in the owner has not replaced yet. */
export const PLACEHOLDER_SKIN_PREFIX = 'PLACEHOLDER';

/** One piece of `catalogue.json` (`pieces[]`). Spanish only. */
export interface CatalogueEntry {
  slug: string;
  name: string;
  description: string;
  room: BidkeaRoom;
  price: number;
  size: { w: number; h: number; d: number };
  skin: { id: string; type: BidkeaSkinType };
  code: string;
  order: number;
  exportDir: string;
}

/** One copy of a piece in an ambiente: [x, z] or [x, z, y], whole blocks from the wall corner. */
export type AmbientePosition = [number, number] | [number, number, number];

/** One ambiente of `catalogue.json` (`ambientes[]`): a room composed from catalogue pieces. */
export interface AmbienteEntry {
  slug: string;
  name: string;
  description: string;
  room: { w: number; d: number };
  featured?: boolean;
  items: { slug: string; at: AmbientePosition[] }[];
}

export interface CatalogueFile {
  pieces: CatalogueEntry[];
  /** Not stored: the asset build bakes them into scenes and a static manifest (SL2). */
  ambientes?: AmbienteEntry[];
}

export interface LoadOptions {
  /** True refuses placeholder skin ids: a piece nobody can collect must never go on sale. */
  production: boolean;
  /** Whether the OBJ export folder of a piece exists. */
  hasExport: (exportDir: string) => boolean;
}

export interface LoadReport {
  added: string[];
  changed: string[];
  deactivated: string[];
}

export class CatalogueError extends Error {}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isPosInt = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1;
const isText = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;

/** Checks the whole file; throws naming the first bad entry. Nothing is written by it. */
export function validateCatalogue(
  file: CatalogueFile,
  options: LoadOptions,
): void {
  if (!file || !Array.isArray(file.pieces)) {
    throw new CatalogueError('The catalogue file has no "pieces" array');
  }
  const slugs = new Set<string>();
  const codes = new Set<string>();
  file.pieces.forEach((p, i) => {
    const fail = (why: string): never => {
      throw new CatalogueError(`Piece #${i + 1} "${p?.slug ?? '?'}": ${why}`);
    };
    if (typeof p?.slug !== 'string' || p.slug.length > 64 || !SLUG.test(p.slug))
      fail('slug must be lowercase a-z, 0-9 and hyphens (max 64)');
    if (slugs.has(p.slug)) fail('slug is repeated');
    slugs.add(p.slug);
    if (!isText(p.name, 80)) fail('name is required (max 80)');
    if (!isText(p.description, 600)) fail('description is required (max 600)');
    if (!(BIDKEA_ROOMS as readonly string[]).includes(p.room))
      fail(`room must be one of ${BIDKEA_ROOMS.join(', ')}`);
    if (!isPosInt(p.price)) fail('price must be an integer >= 1');
    if (!isPosInt(p.size?.w) || !isPosInt(p.size?.h) || !isPosInt(p.size?.d))
      fail('size w, h and d must be integers >= 1');
    if (!isText(p.skin?.id, 255)) fail('skin id is required');
    if (!(BIDKEA_SKIN_TYPES as readonly string[]).includes(p.skin?.type))
      fail(`skin type must be one of ${BIDKEA_SKIN_TYPES.join(', ')}`);
    if (options.production && p.skin.id.startsWith(PLACEHOLDER_SKIN_PREFIX))
      fail('skin id is still a placeholder; refused in production');
    if (!isText(p.code, 32)) fail('code is required (max 32)');
    if (codes.has(p.code)) fail('code is repeated');
    codes.add(p.code);
    if (typeof p.order !== 'number' || !Number.isInteger(p.order))
      fail('order must be an integer');
    if (!isText(p.exportDir, 64)) fail('exportDir is required');
    if (!options.hasExport(p.exportDir))
      fail(`no OBJ export found under bidkea-src/${p.exportDir}`);
  });
}

const isWhole = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0;

/**
 * Checks the ambientes against the pieces of the same file: known slugs, whole-block positions
 * inside the room, footprints that do not overlap (pieces may stack when their heights do not
 * meet). Throws naming the first bad ambiente. scripts/tools/build-bidkea-assets.mjs applies the
 * same rules before it bakes a scene.
 */
export function validateAmbientes(file: CatalogueFile): void {
  const ambientes = file.ambientes ?? [];
  if (!Array.isArray(ambientes)) {
    throw new CatalogueError('"ambientes" must be an array');
  }
  const pieces = new Map(file.pieces.map((p) => [p.slug, p]));
  const slugs = new Set<string>();
  let featured = 0;
  ambientes.forEach((a, i) => {
    const fail = (why: string): never => {
      throw new CatalogueError(
        `Ambiente #${i + 1} "${a?.slug ?? '?'}": ${why}`,
      );
    };
    if (typeof a?.slug !== 'string' || a.slug.length > 64 || !SLUG.test(a.slug))
      fail('slug must be lowercase a-z, 0-9 and hyphens (max 64)');
    if (slugs.has(a.slug)) fail('slug is repeated');
    slugs.add(a.slug);
    if (!isText(a.name, 80)) fail('name is required (max 80)');
    if (!isText(a.description, 600)) fail('description is required (max 600)');
    if (!isPosInt(a.room?.w) || !isPosInt(a.room?.d))
      fail('room w and d must be integers >= 1');
    if (a.featured !== undefined && typeof a.featured !== 'boolean')
      fail('featured must be true or false');
    if (a.featured) featured += 1;
    if (featured > 1) fail('only one ambiente can be featured');
    if (!Array.isArray(a.items) || a.items.length === 0)
      fail('items must list at least one piece');
    const boxes: { slug: string; lo: number[]; hi: number[] }[] = [];
    for (const item of a.items) {
      const piece = pieces.get(item?.slug);
      if (!piece) fail(`piece "${item?.slug}" is not in the catalogue`);
      if (!Array.isArray(item.at) || item.at.length === 0)
        fail(`piece "${item.slug}" has no positions`);
      for (const at of item.at) {
        const where = `piece "${item.slug}" at [${Array.isArray(at) ? at.join(', ') : '?'}]`;
        if (
          !Array.isArray(at) ||
          at.length < 2 ||
          at.length > 3 ||
          !at.every(isWhole)
        )
          fail(`${where}: a position is [x, z] or [x, z, y] in whole blocks`);
        const [x, z, y = 0] = at;
        const { w, h, d } = piece!.size;
        if (x + w > a.room.w || z + d > a.room.d)
          fail(`${where} is outside the room`);
        const box = {
          slug: item.slug,
          lo: [x, y, z],
          hi: [x + w, y + h, z + d],
        };
        const hit = boxes.find((o) =>
          [0, 1, 2].every((k) => box.lo[k] < o.hi[k] && o.lo[k] < box.hi[k]),
        );
        if (hit) fail(`${where} overlaps "${hit.slug}"`);
        boxes.push(box);
      }
    }
  });
}

function toUpsert(e: CatalogueEntry): PieceUpsert {
  return {
    slug: e.slug,
    name: e.name,
    description: e.description,
    room: e.room,
    price: e.price,
    w: e.size.w,
    h: e.size.h,
    d: e.size.d,
    skinId: e.skin.id,
    skinType: e.skin.type,
    code: e.code,
    sortOrder: e.order,
  };
}

function differs(row: PieceRow, next: PieceUpsert): boolean {
  if (!row.active) return true;
  return (Object.keys(next) as (keyof PieceUpsert)[]).some(
    (k) => row[k] !== next[k],
  );
}

/**
 * Validates everything first (so a bad entry changes nothing), then upserts by slug. Pieces that
 * left the file are deactivated, never deleted: order lines still point at them. Idempotent.
 */
export async function loadCatalogue(
  repository: IBidkeaPiecesRepository,
  file: CatalogueFile,
  options: LoadOptions,
): Promise<LoadReport> {
  validateCatalogue(file, options);
  validateAmbientes(file);

  const existing = new Map(
    (await repository.findAll()).map((r) => [r.slug, r]),
  );
  const report: LoadReport = { added: [], changed: [], deactivated: [] };
  for (const entry of file.pieces) {
    const next = toUpsert(entry);
    const row = existing.get(entry.slug);
    if (!row) report.added.push(entry.slug);
    else if (differs(row, next)) report.changed.push(entry.slug);
    else continue;
    await repository.upsertBySlug(next);
  }
  report.deactivated = await repository.deactivateMissing(
    file.pieces.map((p) => p.slug),
  );
  return report;
}

/** The repo-root `public/` folder (a junction to apps/web/public). */
const PUBLIC_ROOT = resolve(__dirname, '../../../../../public');

function exportPresent(exportDir: string): boolean {
  const dir = resolve(PUBLIC_ROOT, 'smartrotom/bidkea-src', exportDir);
  return (
    existsSync(dir) &&
    readdirSync(dir).some((f) => f.toLowerCase().endsWith('.obj'))
  );
}

async function main() {
  dotenv.config({ quiet: true });
  const { env } = await import('@/config/env');
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL env var is required');

  const file = JSON.parse(
    readFileSync(resolve(__dirname, 'catalogue.json'), 'utf8'),
  ) as CatalogueFile;
  const production = process.env.NODE_ENV === 'production';

  const connection = await mysql.createConnection(env.DATABASE_URL);
  try {
    const repository = new BidkeaPiecesRepository(drizzle(connection));
    const report = await loadCatalogue(repository, file, {
      production,
      hasExport: exportPresent,
    });
    logger.info(
      `Bidkea catalogue: ${report.added.length} added, ${report.changed.length} changed, ${report.deactivated.length} deactivated`,
    );
    for (const [what, slugs] of Object.entries(report)) {
      if (slugs.length > 0) logger.info(`${what}: ${slugs.join(', ')}`);
    }
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    logger.error(error instanceof CatalogueError ? error.message : error);
    process.exit(1);
  });
}
