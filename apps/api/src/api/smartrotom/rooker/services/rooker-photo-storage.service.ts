import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { ASSET, joinAssetPath } from '@boffmedia/asset-paths';
import {
  extensionMatchesSniff,
  resolveWithinUploads,
  sniffImageExtension,
} from '@api/boffmedia/util/upload/safe-path';
import {
  FURRET_PHOTO_EXTENSION_BY_MIMETYPE,
  FURRET_PHOTO_MAX_BYTES,
} from '../../documents/furret-photo-upload';

const SUBDIR = 'rooker';

export interface RookerPhotoFile {
  buffer: Buffer;
  mimetype: string;
}

export type RookerPhotoCheck =
  | { ok: true; extension: string }
  | { ok: false; reason: string };

/**
 * Stores Foto images for Rooker under `<uploads root>/rooker/<uuid>.<ext>`.
 *
 * Mirrors FurretPhotoStorageService (same limits, same magic-byte check) with one difference:
 * the upload happens BEFORE the trino exists, so the name is a random UUID instead of a row
 * id. The extension comes from the sniffed bytes, never from anything the client typed, so
 * there is nothing to traverse or overwrite. An upload that is never published stays on disk
 * (purge is out of scope).
 */
@Injectable()
export class RookerPhotoStorageService {
  /**
   * Checks the bytes before anything is written: size, a declared type we accept, magic bytes
   * that are jpg/png/webp (a gif or a script renamed .png fails here) and that agree with the
   * declared type.
   */
  inspect(file: RookerPhotoFile): RookerPhotoCheck {
    if (!file.buffer?.length) return { ok: false, reason: 'Empty image' };
    if (file.buffer.length > FURRET_PHOTO_MAX_BYTES) {
      return { ok: false, reason: 'Image is larger than 8 MB' };
    }
    const declared = FURRET_PHOTO_EXTENSION_BY_MIMETYPE[file.mimetype];
    if (!declared) {
      return { ok: false, reason: 'Unsupported image format' };
    }
    const sniffed = sniffImageExtension(file.buffer);
    if (
      !sniffed ||
      !Object.values(FURRET_PHOTO_EXTENSION_BY_MIMETYPE).includes(sniffed) ||
      !extensionMatchesSniff(declared, sniffed)
    ) {
      return { ok: false, reason: 'The file is not a valid jpg, png or webp' };
    }
    return { ok: true, extension: sniffed };
  }

  /** Writes the file and returns the public path the trino stores as its mediaUrl. */
  async save(extension: string, buffer: Buffer): Promise<string> {
    const name = `${randomUUID()}${extension}`;
    const target = resolveWithinUploads(SUBDIR, name);
    await mkdir(resolveWithinUploads(SUBDIR), { recursive: true });
    await writeFile(target, buffer);
    return joinAssetPath(ASSET.uploads.rooker, name);
  }
}
