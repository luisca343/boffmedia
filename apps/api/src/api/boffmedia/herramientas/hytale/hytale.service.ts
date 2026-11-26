import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { AppException } from '@/common/exceptions/app.exception';
import {
  HytaleEngineDto,
  HytalePointDto,
  HytalePointRequestDto,
  HytaleTileDto,
  HytaleTileRequestDto,
  HytaleWorldDto,
  HytaleWorldRequestDto,
} from './hytale.dto';

const workerSchema = z
  .array(z.object({ url: z.url(), token: z.string().min(32) }))
  .max(16);
type Worker = z.infer<typeof workerSchema>[number];
type EngineWorker = { engine: HytaleEngineDto; worker: Worker };
const MAX_COORDINATE = 2000000;
const engineSchema = z.object({
  id: z.string().regex(/^hytale-[a-zA-Z0-9._-]{1,100}$/),
  gameVersion: z.string().regex(/^\d+\.\d+\.\d+[a-zA-Z0-9._-]*$/),
  schema: z.literal(1),
  patchline: z.literal('release'),
  provider: z.literal('Hytale'),
  config: z.literal('Default'),
  configVersion: z.string().min(1).max(100),
  chunkSize: z.literal(32),
  accuracy: z.literal('terrain-overview'),
  maxCoordinate: z.literal(MAX_COORDINATE),
  structureCategories: z.array(z.enum(['spawn', 'temple'])).max(2),
});
const positionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});
const worldSchema = z.object({
  engine: z.string(),
  seed: z.string(),
  effectiveSeed: z.number().int(),
  accuracy: z.literal('terrain-overview'),
  coverage: z.array(z.enum(['spawn', 'temple'])).max(2),
  spawns: z.array(positionSchema).max(100),
  markers: z
    .array(
      positionSchema.extend({
        id: z.string().max(256),
        name: z.string().max(256),
        category: z.enum(['spawn', 'temple']),
      }),
    )
    .max(100),
});
const biomeSchema = z.object({
  id: z.string().max(256),
  name: z.string().max(256),
  zone: z.string().max(256),
  color: z.number().int().min(0).max(0xffffff),
});

/** Canonical strings avoid JS precision loss and aliasing cache entries through leading zeros. */
export function normalizeHytaleSeed(seed: string): string {
  try {
    if (!/^-?\d{1,19}$/.test(seed)) throw new Error();
    const value = BigInt(seed);
    if (value < -(1n << 63n) || value > (1n << 63n) - 1n) throw new Error();
    return value.toString();
  } catch {
    throw new AppException(
      ApiErrorCode.HYTALE_INVALID_SEED,
      'Invalid signed 64-bit seed',
      HttpStatus.BAD_REQUEST,
    );
  }
}

export function validateHytaleExtent(dto: HytaleTileRequestDto): void {
  if (
    ![16, 32, 64].includes(dto.samples) ||
    !Number.isInteger(dto.step) ||
    dto.step < 1 ||
    dto.step > 1024 ||
    (dto.step & (dto.step - 1)) !== 0 ||
    !Number.isInteger(dto.tileX) ||
    !Number.isInteger(dto.tileZ)
  ) {
    throw new AppException(
      ApiErrorCode.HYTALE_INVALID_TILE,
      'Invalid tile resolution',
      HttpStatus.BAD_REQUEST,
    );
  }
  for (const origin of [
    dto.tileX * dto.samples * dto.step,
    dto.tileZ * dto.samples * dto.step,
  ]) {
    if (
      !Number.isSafeInteger(origin) ||
      origin - dto.step < -MAX_COORDINATE ||
      origin + dto.samples * dto.step > MAX_COORDINATE
    ) {
      throw new AppException(
        ApiErrorCode.HYTALE_INVALID_TILE,
        'Tile outside supported extent',
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}

@Injectable()
export class HytaleService {
  private readonly workers: Worker[];
  private catalogue: EngineWorker[] = [];
  private catalogueAt = 0;
  private catalogueLoading?: Promise<EngineWorker[]>;
  private readonly cache = new Map<
    string,
    { value: unknown; expires: number }
  >();
  private readonly pending = new Map<string, Promise<unknown>>();

  constructor(config: ConfigService) {
    // Never log this configuration: bearer tokens belong only to the private API-to-worker hop.
    this.workers = workerSchema.parse(
      JSON.parse(config.get<string>('HYTALE_SEED_WORKERS_JSON') || '[]'),
    );
    for (const worker of this.workers) {
      const url = new URL(worker.url);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      )
        throw new Error('Invalid Hytale worker URL');
      worker.url = url.href.replace(/\/$/, '');
    }
  }

  private unavailable(): AppException {
    return new AppException(
      ApiErrorCode.HYTALE_ENGINE_UNAVAILABLE,
      'Hytale generation engine unavailable',
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }

  private async workerRequest<T>(
    worker: Worker,
    path: string,
    body?: unknown,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${worker.url}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          Authorization: `Bearer ${worker.token}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(body ? 35000 : 5000),
        redirect: 'error',
      });
    } catch {
      throw this.unavailable();
    }
    if (response.status === 429)
      throw new AppException(
        ApiErrorCode.HYTALE_WORKER_BUSY,
        'Hytale generation queue full',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (!response.ok) throw this.unavailable();
    // Fixed-size tile grids fit comfortably inside this cap; a faulty worker cannot exhaust the API heap.
    const reader = response.body?.getReader();
    if (!reader) throw this.unavailable();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 1048576) {
          await reader.cancel();
          throw this.unavailable();
        }
        chunks.push(value);
      }
      return JSON.parse(Buffer.concat(chunks).toString('utf8')) as T;
    } catch {
      throw this.unavailable();
    } finally {
      reader.releaseLock();
    }
  }

  private async engines(): Promise<EngineWorker[]> {
    if (Date.now() - this.catalogueAt < 30000) return this.catalogue;
    if (this.catalogueLoading) return this.catalogueLoading;
    this.catalogueLoading = (async () => {
      const results = await Promise.allSettled(
        this.workers.map(async (worker) => {
          const parsed = engineSchema.safeParse(
            await this.workerRequest<unknown>(worker, '/engine'),
          );
          if (!parsed.success) throw this.unavailable();
          const engine = parsed.data;
          return { engine, worker };
        }),
      );
      const unique = new Map<string, EngineWorker>();
      for (const result of results)
        if (result.status === 'fulfilled')
          unique.set(result.value.engine.id, result.value);
      this.catalogue = [...unique.values()].sort((a, b) =>
        b.engine.gameVersion.localeCompare(a.engine.gameVersion, undefined, {
          numeric: true,
        }),
      );
      if (this.workers.length && !this.catalogue.length)
        throw this.unavailable();
      this.catalogueAt = Date.now();
      return this.catalogue;
    })();
    try {
      return await this.catalogueLoading;
    } finally {
      this.catalogueLoading = undefined;
    }
  }

  async getEngines(): Promise<HytaleEngineDto[]> {
    return (await this.engines()).map(({ engine }) => engine);
  }

  private async query<T>(
    path: string,
    request: HytaleWorldRequestDto,
    validate: (value: T) => boolean,
  ): Promise<T> {
    const body = { ...request, seed: normalizeHytaleSeed(request.seed) };
    const key = JSON.stringify([
      path,
      Object.entries(body).sort(([a], [b]) => a.localeCompare(b)),
    ]);
    const cached = this.cache.get(key);
    if (cached && cached.expires > Date.now()) {
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached.value as T;
    }
    if (cached) this.cache.delete(key);
    const pending = this.pending.get(key);
    if (pending) return pending as Promise<T>;
    const selected = (await this.engines()).find(
      ({ engine }) => engine.id === request.engine,
    );
    const joined = this.pending.get(key);
    if (joined) return joined as Promise<T>;
    // A missing historical engine must never fall back to the latest release.
    if (!selected) throw this.unavailable();
    if (this.pending.size >= 8)
      throw new AppException(
        ApiErrorCode.HYTALE_WORKER_BUSY,
        'Hytale generation queue full',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    const operation = this.workerRequest<T>(selected.worker, path, body).then(
      (value) => {
        if (!validate(value)) throw this.unavailable();
        this.cache.set(key, { value, expires: Date.now() + 3600000 });
        while (this.cache.size > 128)
          this.cache.delete(this.cache.keys().next().value!);
        return value;
      },
    );
    this.pending.set(key, operation);
    try {
      return await operation;
    } finally {
      this.pending.delete(key);
    }
  }

  world(dto: HytaleWorldRequestDto): Promise<HytaleWorldDto> {
    return this.query(
      '/world',
      dto,
      (value: HytaleWorldDto) =>
        worldSchema.safeParse(value).success &&
        value.engine === dto.engine &&
        value.seed === normalizeHytaleSeed(dto.seed) &&
        value.effectiveSeed === Number(BigInt.asIntN(32, BigInt(dto.seed))),
    );
  }

  tile(dto: HytaleTileRequestDto): Promise<HytaleTileDto> {
    validateHytaleExtent(dto);
    return this.query('/tile', dto, (value: HytaleTileDto) => {
      const size = (dto.samples + 2) ** 2;
      return (
        value?.schema === 1 &&
        value.engine === dto.engine &&
        value.samples === dto.samples &&
        value.step === dto.step &&
        value.x0 === dto.tileX * dto.samples * dto.step &&
        value.z0 === dto.tileZ * dto.samples * dto.step &&
        Array.isArray(value.palette) &&
        value.palette.length > 0 &&
        value.palette.length <= size &&
        value.palette.every((biome) => biomeSchema.safeParse(biome).success) &&
        Array.isArray(value.biome) &&
        value.biome.length === size &&
        value.biome.every(
          (id) => Number.isInteger(id) && id >= 0 && id < value.palette.length,
        ) &&
        Array.isArray(value.surfaceY) &&
        value.surfaceY.length === size &&
        value.surfaceY.every(
          (height) =>
            Number.isInteger(height) &&
            height >= -2147483648 &&
            height <= 2147483647,
        ) &&
        Array.isArray(value.fluid) &&
        value.fluid.length === size &&
        value.fluid.every((fluid) => fluid === 0 || fluid === 1 || fluid === 2)
      );
    });
  }

  inspect(dto: HytalePointRequestDto): Promise<HytalePointDto> {
    return this.query(
      '/inspect',
      dto,
      (value: HytalePointDto) =>
        value?.x === dto.x &&
        value.z === dto.z &&
        typeof value.biome === 'string' &&
        typeof value.zone === 'string' &&
        value.accuracy === 'terrain-overview' &&
        Number.isInteger(value.surfaceY),
    );
  }
}
