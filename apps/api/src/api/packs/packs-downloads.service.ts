import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { createHash, randomUUID } from 'crypto';
import { createReadStream, createWriteStream } from 'fs';
import {
  mkdir,
  readdir,
  rename,
  rm,
  stat,
  statfs,
  truncate,
  writeFile,
} from 'fs/promises';
import { dirname, join } from 'path';
import { Transform, type Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { firstValueFrom } from 'rxjs';
import { env } from '@/config/env';
import { laboonPath } from '@/config/paths';
import { UploadsRepository } from '@api/_repositories/boffmedia/uploads.repository';

// Every CurseForge byte is proxied. The key stays here because an
// embedded key is an extracted key, and an abused key is a revoked key, which
// would break the launcher for every user at once. Modrinth and plain URLs are
// NOT proxied: they need no key and the egress would be ours for nothing.

const CF_API = 'https://api.curseforge.com/v1';

/** An unbounded raw-body upload can fill the laboon volume, which also hosts
 *  launcher releases. Checked as the bytes stream in, never after. */
const MAX_BLOB_BYTES = 512 * 1024 * 1024;

/** What clients are told to send per request. Cloudflare, in front of the API,
 *  refuses bodies over 100 MB; far below that, a cut costs a short resend. */
const UPLOAD_PART_BYTES = 16 * 1024 * 1024;

/** A staged file nobody has written to for this long was abandoned. */
const STAGED_UPLOAD_MAX_IDLE_MS = 6 * 60 * 60 * 1000;

/** `edge.forgecdn.net` answers 401 to any request without this header. It is a
 *  header, never a query parameter. */
const CF_KEY_HEADER = 'x-api-key';

export interface ProxiedDownload {
  stream: Readable;
  contentType: string;
  contentLength: number | null;
  filename: string;
}

@Injectable()
export class PacksDownloadsService {
  private readonly logger = new Logger(PacksDownloadsService.name);
  private readonly dailyQuotaBytes = env.UPLOAD_DAILY_QUOTA_MB * 1024 * 1024;
  private readonly minFreeSpaceBytes =
    env.UPLOAD_MIN_FREE_SPACE_MB * 1024 * 1024;
  /** Staged uploads with a request in progress. */
  private readonly busyUploads = new Set<string>();

  constructor(
    private readonly http: HttpService,
    private readonly uploadsRepository: UploadsRepository,
  ) {}

  private get curseforgeKey(): string {
    if (!env.CURSEFORGE_API_KEY) {
      // A missing key is an operator problem, not a client one — say so as a 503
      // rather than letting it surface as an opaque 401 from the CDN.
      throw new ServiceUnavailableException({
        message: 'CURSEFORGE_API_KEY is not configured',
        userMessage:
          'El servidor no puede descargar archivos de CurseForge ahora mismo. Avisa a un administrador.',
      });
    }
    return env.CURSEFORGE_API_KEY;
  }

  /** Resolve the real CDN URL server-side and stream the bytes back. */
  async curseforge(
    projectId: number,
    fileId: number,
  ): Promise<ProxiedDownload> {
    const key = this.curseforgeKey;
    const url = await this.resolveCurseforgeUrl(projectId, fileId, key);

    const response = await firstValueFrom(
      this.http.get<Readable>(url, {
        responseType: 'stream',
        // The CDN itself needs the key too, not just the API host.
        headers: { [CF_KEY_HEADER]: key },
        timeout: 30_000,
        maxRedirects: 5,
        validateStatus: () => true,
      }),
    ).catch((error: unknown) => {
      this.logger.error(
        `CDN de CurseForge inalcanzable (${url}): ${asMessage(error)}`,
      );
      throw new BadGatewayException({
        message: 'curseforge cdn unreachable',
        userMessage:
          'No se ha podido contactar con CurseForge. Inténtalo de nuevo.',
      });
    });

    if (response.status === 401 || response.status === 403) {
      // Documented failure mode: the key was rejected or was not sent. Never a
      // client fault, so never a 4xx to the launcher.
      this.logger.error(
        `edge.forgecdn.net devolvió ${response.status} para ${projectId}/${fileId} — clave rechazada o ausente`,
      );
      throw new ServiceUnavailableException({
        message: `curseforge cdn rejected the api key (${response.status})`,
        userMessage:
          'CurseForge ha rechazado la clave del servidor. Avisa a un administrador.',
      });
    }
    if (response.status >= 400) {
      throw new BadGatewayException({
        message: `curseforge cdn returned ${response.status}`,
        userMessage: 'CurseForge no ha devuelto el archivo.',
      });
    }

    const length = Number(response.headers['content-length']);
    return {
      stream: response.data,
      contentType:
        (response.headers['content-type'] as string | undefined) ??
        'application/octet-stream',
      contentLength: Number.isFinite(length) ? length : null,
      filename: decodeURIComponent(url.split('/').pop() ?? `${fileId}.jar`),
    };
  }

  /** The CDN URL alone, without streaming it. The catalog service hashes the
   *  bytes itself, so it needs the URL but not this class's response handling. */
  async curseforgeDownloadUrl(
    projectId: number,
    fileId: number,
  ): Promise<string> {
    return this.resolveCurseforgeUrl(projectId, fileId, this.curseforgeKey);
  }

  private async resolveCurseforgeUrl(
    projectId: number,
    fileId: number,
    key: string,
  ): Promise<string> {
    const response = await firstValueFrom(
      this.http.get<{ data?: string | null }>(
        `${CF_API}/mods/${projectId}/files/${fileId}/download-url`,
        {
          headers: { [CF_KEY_HEADER]: key, accept: 'application/json' },
          timeout: 15_000,
          validateStatus: () => true,
        },
      ),
    ).catch((error: unknown) => {
      this.logger.error(`API de CurseForge inalcanzable: ${asMessage(error)}`);
      throw new BadGatewayException({
        message: 'curseforge api unreachable',
        userMessage:
          'No se ha podido contactar con CurseForge. Inténtalo de nuevo.',
      });
    });

    if (response.status === 401 || response.status === 403) {
      this.logger.error(
        `API de CurseForge devolvió ${response.status} para ${projectId}/${fileId}`,
      );
      throw new ServiceUnavailableException({
        message: `curseforge api rejected the api key (${response.status})`,
        userMessage:
          'CurseForge ha rechazado la clave del servidor. Avisa a un administrador.',
      });
    }
    if (response.status === 404 || !response.data?.data) {
      // `allowModDistribution: false`. There is no programmatic download
      // for these at all, so the launcher has to show a manual-download link.
      // This is not an edge case; it happens in most large packs.
      throw new NotFoundException({
        message: 'curseforge refuses third-party distribution for this file',
        userMessage:
          'El autor de este mod no permite descargas automáticas. Tendrás que bajarlo a mano desde CurseForge.',
      });
    }
    return response.data.data;
  }

  /**
   * Override blobs. Presigned URLs would presuppose object storage; blobs are
   * plain files under PACK_BLOB_DIR, so there is nothing to presign and this
   * streams them through the guard instead — never a public URL, always
   * entitlement-checked. Swap for a presign the day blobs move to S3.
   */
  async override(blobSha512: string): Promise<ProxiedDownload> {
    // Caller-validated hex, but re-asserted here: this value becomes a path
    // segment and a traversal would read arbitrary files.
    if (!/^[a-f0-9]{128}$/.test(blobSha512)) {
      throw new NotFoundException('Blob no encontrado');
    }

    const path = blobPath(blobSha512);
    const size = await stat(path).then(
      (s) => s.size,
      () => null,
    );
    if (size === null) {
      throw new NotFoundException({
        message: `override blob ${blobSha512.slice(0, 8)} is not on disk`,
        userMessage: 'Ese archivo del pack no está disponible en el servidor.',
      });
    }

    return {
      stream: createReadStream(path),
      contentType: 'application/octet-stream',
      contentLength: size,
      filename: blobSha512,
    };
  }

  /** Size of a blob already on disk, or null. Lets the dashboard skip uploading
   *  a file the server already has — the same content hash is the same bytes. */
  async blobSize(blobSha512: string): Promise<number | null> {
    if (!/^[a-f0-9]{128}$/.test(blobSha512)) return null;
    return stat(blobPath(blobSha512)).then(
      (s) => s.size,
      () => null,
    );
  }

  /**
   * Ingest an override blob. The hash is computed from the bytes as they land —
   * never taken from the client — so the name of the file on disk is always a
   * true digest of its contents, which is the only reason the launcher's
   * post-download sha512 check means anything.
   *
   * Writes to a temp file and renames: a half-written blob under its final
   * (correct-looking) name would be served forever and fail verification on
   * every machine.
   *
   * Pack authoring provides a user ID so blob bytes count toward the daily quota.
   */
  async storeBlob(
    source: Readable,
    userId?: number,
  ): Promise<{ sha512: string; size: number }> {
    await this.prepareStaging();

    let uploadLimit = MAX_BLOB_BYTES;
    if (userId !== undefined) {
      uploadLimit = Math.min(uploadLimit, await this.remainingQuota(userId));
    }

    const temp = join(stagingDir(), `${randomUUID()}.part`);

    const hash = createHash('sha512');
    let size = 0;
    const limitAndHash = byteLimit(
      uploadLimit,
      () => blobTooLarge(uploadLimit),
      (chunk) => {
        size += chunk.length;
        hash.update(chunk);
      },
    );

    try {
      await pipeline(source, limitAndHash, createWriteStream(temp));
    } catch (error: unknown) {
      await rm(temp, { force: true });
      if (error instanceof PayloadTooLargeException) throw error;
      throw new BadRequestException({
        message: `blob upload failed: ${asMessage(error)}`,
        userMessage: 'La subida se ha interrumpido. Inténtalo de nuevo.',
      });
    }

    if (size === 0) {
      await rm(temp, { force: true });
      throw new BadRequestException({
        message: 'empty blob upload',
        userMessage: 'El archivo está vacío.',
      });
    }

    const sha512 = hash.digest('hex');
    try {
      await this.publishBlob(temp, sha512, size, userId);
    } finally {
      await rm(temp, { force: true });
    }
    return { sha512, size };
  }

  // ── Uploads in parts ─────────────────────────────────────────────────────
  // For files the proxy would refuse as one request. The parts are written in
  // order into one staged file, whose name carries its owner and declared size:
  // there is nothing else to store, and an upload survives an API restart.

  /** Open an upload. Refuses here what would otherwise fail after the bytes
   *  have travelled: the size ceiling, the disk and the daily quota. */
  async startUpload(
    size: number,
    userId: number,
  ): Promise<{ uploadId: string; partSize: number }> {
    if (size > MAX_BLOB_BYTES) throw blobTooLarge(MAX_BLOB_BYTES);
    await this.prepareStaging(size);
    await this.sweepAbandonedUploads();

    // Open uploads are not billed yet, so they are counted here; otherwise any
    // number of them could be staged against the same remaining quota.
    const remaining =
      (await this.remainingQuota(userId)) - (await stagedBytes(userId));
    if (size > remaining) throw blobTooLarge(remaining);

    const uploadId = `${size}-${randomUUID()}`;
    await writeFile(stagedUpload(uploadId, userId).path, '', { flag: 'wx' });
    return { uploadId, partSize: UPLOAD_PART_BYTES };
  }

  /** Write one part at `offset`. Sending the same part again is always safe:
   *  whatever an interrupted attempt left past `offset` is cut off first. */
  async receivePart(
    uploadId: string,
    offset: number,
    source: Readable,
    userId: number,
  ): Promise<{ received: number }> {
    const upload = stagedUpload(uploadId, userId);
    return this.exclusively(upload.path, async () => {
      if (offset > (await stagedSize(upload.path))) {
        throw new BadRequestException({
          message: `part at ${offset} leaves a gap in upload ${uploadId}`,
          userMessage: 'Falta una parte del archivo. Vuelve a subirlo.',
        });
      }
      await this.prepareStaging();
      await truncate(upload.path, offset);

      let received = offset;
      const limit = byteLimit(
        upload.size - offset,
        () =>
          new BadRequestException({
            message: `upload ${uploadId} exceeds its declared ${upload.size} bytes`,
            userMessage:
              'El archivo ha cambiado mientras se subía. Vuelve a subirlo.',
          }),
        (chunk) => {
          received += chunk.length;
        },
      );
      try {
        await pipeline(
          source,
          limit,
          createWriteStream(upload.path, { flags: 'r+', start: offset }),
        );
      } catch (error: unknown) {
        if (error instanceof HttpException) throw error;
        throw new BadRequestException({
          message: `blob part failed: ${asMessage(error)}`,
          userMessage: 'La subida se ha interrumpido. Inténtalo de nuevo.',
        });
      }
      return { received };
    });
  }

  /** Hash the assembled file as it is on disk and publish it. The client's
   *  digest is only compared: the blob is named after the server's own. */
  async completeUpload(
    uploadId: string,
    expectedSha512: string,
    userId: number,
  ): Promise<{ sha512: string; size: number }> {
    const upload = stagedUpload(uploadId, userId);
    return this.exclusively(upload.path, async () => {
      const staged = await stagedSize(upload.path);
      if (staged !== upload.size) {
        throw new BadRequestException({
          message: `upload ${uploadId} has ${staged} of ${upload.size} bytes`,
          userMessage: 'El archivo no ha llegado entero. Vuelve a subirlo.',
        });
      }

      const hash = createHash('sha512');
      await pipeline(createReadStream(upload.path), hash);
      const sha512 = hash.digest('hex');
      if (sha512 !== expectedSha512.toLowerCase()) {
        await rm(upload.path, { force: true });
        throw new BadRequestException({
          message: `upload ${uploadId} does not match the announced sha512`,
          userMessage: 'El archivo ha llegado dañado. Vuelve a subirlo.',
        });
      }

      try {
        await this.publishBlob(upload.path, sha512, upload.size, userId);
      } catch (error: unknown) {
        // Over quota is final. Anything else keeps the bytes, so the client can
        // ask again without resending them.
        if (error instanceof PayloadTooLargeException)
          await rm(upload.path, { force: true });
        throw error;
      }
      return { sha512, size: upload.size };
    });
  }

  /** Drop an upload the client has given up on. */
  async abortUpload(uploadId: string, userId: number): Promise<void> {
    await rm(stagedUpload(uploadId, userId).path, { force: true });
  }

  /** Remove what closed tabs, lost connections and crashes left behind. */
  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async sweepAbandonedUploads(): Promise<void> {
    const cutoff = Date.now() - STAGED_UPLOAD_MAX_IDLE_MS;
    for (const name of await readdir(stagingDir()).catch(() => [])) {
      const path = join(stagingDir(), name);
      try {
        if ((await stat(path)).mtimeMs < cutoff) await rm(path);
      } catch (error: unknown) {
        // Finished or removed since the listing, or busy: the next pass sees it.
        this.logger.debug(`staged upload not swept: ${asMessage(error)}`);
      }
    }
  }

  /** One request at a time per upload: a client that timed out and retries can
   *  overlap with its own previous request, which is still being written. */
  private async exclusively<T>(
    path: string,
    work: () => Promise<T>,
  ): Promise<T> {
    if (this.busyUploads.has(path)) {
      throw new ConflictException({
        message: 'another request for this upload is still in progress',
        userMessage: 'La subida sigue en curso. Espera unos segundos.',
      });
    }
    this.busyUploads.add(path);
    try {
      return await work();
    } finally {
      this.busyUploads.delete(path);
    }
  }

  /** Make sure the staging folder exists and the disk has room (A17). */
  private async prepareStaging(incomingBytes = 0): Promise<void> {
    // Created before it is measured: statfs on a folder that does not exist yet
    // fails, and a fresh server would refuse its first upload forever.
    await mkdir(stagingDir(), { recursive: true });
    if (this.minFreeSpaceBytes <= 0) return;

    const stats = await statfs(blobDir()).catch(() => null);
    if (!stats) {
      throw new ServiceUnavailableException({
        message: 'Cannot determine available disk space',
        userMessage:
          'El servidor no puede verificar el espacio disponible. Inténtalo de nuevo.',
      });
    }
    const freeBytes = stats.bavail * stats.bsize - incomingBytes;
    if (freeBytes < this.minFreeSpaceBytes) {
      throw new ServiceUnavailableException({
        message: `insufficient free disk space (${freeBytes} < ${this.minFreeSpaceBytes})`,
        userMessage:
          'El servidor no tiene suficiente espacio en disco. Avisa a un administrador.',
      });
    }
  }

  /** Bytes the user may still upload today. */
  private async remainingQuota(userId: number): Promise<number> {
    if (this.dailyQuotaBytes <= 0) return Infinity;
    const dailyUsed =
      await this.uploadsRepository.getDailyUploadSizeBytes(userId);
    const remaining = this.dailyQuotaBytes - dailyUsed;
    if (remaining <= 0) {
      throw new PayloadTooLargeException({
        message: `user ${userId} has exceeded daily quota (${dailyUsed} >= ${this.dailyQuotaBytes})`,
        userMessage:
          'Has alcanzado el límite de subidas diarias. Inténtalo mañana.',
      });
    }
    return remaining;
  }

  /** Give a finished temp file its final name, billing it to the uploader. */
  private async publishBlob(
    temp: string,
    sha512: string,
    size: number,
    userId?: number,
  ): Promise<void> {
    const path = blobPath(sha512);
    const publish = async () => {
      await mkdir(dirname(path), { recursive: true });
      // An existing destination has the same digest and contains the same bytes.
      await rename(temp, path);
    };
    if (userId === undefined) await publish();
    else await this.uploadsRepository.registerBlobUpload(userId, size, publish);
  }
}

/** Content-addressed, sharded two levels so a pack with thousands of overrides
 *  does not put thousands of entries in one directory.
 *
 *  Resolved through `laboonPath`, exactly like the launcher-release store —
 *  PACK_BLOB_DIR is deliberately NOT read here. It holds the container path
 *  (`/app/laboon/pack-blobs`), which is identical to `laboonPath('pack-blobs')`
 *  under Docker (cwd is `/app`) but absolute-and-unwritable on a host dev run,
 *  where it turned every upload into `EACCES: mkdir '/app'`. Honouring it in one
 *  of the two stores and ignoring it in the other is what made that failure look
 *  like a packs bug rather than an environment one. */
function blobDir(): string {
  return laboonPath('pack-blobs');
}

function blobPath(sha512: string): string {
  return join(blobDir(), sha512.slice(0, 2), sha512.slice(2, 4), sha512);
}

/** Inside the blob folder, so publishing is a rename within one volume. */
function stagingDir(): string {
  return join(blobDir(), 'tmp');
}

/** The staged file behind an upload id. The owner is part of the name and comes
 *  from the session, so another account's id leads to a file that is not there. */
function stagedUpload(
  uploadId: string,
  userId: number,
): { path: string; size: number } {
  // Re-asserted here because the id becomes a path segment.
  if (!/^\d{1,10}-[a-f0-9-]{36}$/.test(uploadId))
    throw uploadNotFound(uploadId);
  return {
    path: join(stagingDir(), `${userId}-${uploadId}.upload`),
    size: Number(uploadId.split('-')[0]),
  };
}

async function stagedSize(path: string): Promise<number> {
  const stats = await stat(path).catch(() => null);
  if (!stats) throw uploadNotFound(path);
  return stats.size;
}

/** Declared bytes of the uploads this user has open. */
async function stagedBytes(userId: number): Promise<number> {
  return (await readdir(stagingDir()))
    .filter((name) => name.startsWith(`${userId}-`) && name.endsWith('.upload'))
    .reduce((total, name) => total + Number(name.split('-')[1]), 0);
}

function uploadNotFound(uploadId: string): NotFoundException {
  return new NotFoundException({
    message: `no open upload ${uploadId}`,
    userMessage: 'Esta subida ya no existe en el servidor. Empieza de nuevo.',
  });
}

function blobTooLarge(limit: number): PayloadTooLargeException {
  return new PayloadTooLargeException({
    message: `Blob exceeds the ${limit}-byte upload limit`,
    userMessage:
      limit < MAX_BLOB_BYTES
        ? 'El archivo supera el espacio que queda en tu cuota de hoy.'
        : 'Ese archivo es demasiado grande (máx. 512 MB).',
  });
}

/** Pass bytes through, failing with `refuse()` as soon as they go over `limit`. */
function byteLimit(
  limit: number,
  refuse: () => HttpException,
  onChunk: (chunk: Buffer) => void,
): Transform {
  let seen = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      seen += chunk.length;
      if (seen > limit) return callback(refuse());
      onChunk(chunk);
      callback(null, chunk);
    },
  });
}

function asMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
