import { Injectable } from '@nestjs/common';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { ASSET, joinAssetPath } from '@boffmedia/asset-paths';
import {
  extensionMatchesSniff,
  resolveWithinUploads,
  sniffImageExtension,
} from '@api/boffmedia/util/upload/safe-path';
import {
  FURRET_PHOTO_EXTENSION_BY_MIMETYPE,
  FURRET_PHOTO_MAX_BYTES,
} from '../furret-photo-upload';

const SUBDIR = 'furret';

export interface FurretPhotoFile {
  buffer: Buffer;
  mimetype: string;
}

export type FurretPhotoCheck =
  | { ok: true; extension: string }
  | { ok: false; reason: string };

/**
 * Stores reader photos under `<uploads root>/furret/<submissionId>.<ext>`.
 * The name is the DB id and the extension comes from the sniffed bytes, never
 * from anything the client typed, so there is nothing to traverse or overwrite.
 */
@Injectable()
export class FurretPhotoStorageService {
  /**
   * Checks the bytes before anything is written: size, a declared type we
   * accept, magic bytes that are jpg/png/webp (a gif or a script renamed
   * .png fails here) and that agree with the declared type.
   */
  inspect(file: FurretPhotoFile): FurretPhotoCheck {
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

  /** Writes the file and returns the public path to store on the row. */
  async save(
    submissionId: number,
    extension: string,
    buffer: Buffer,
  ): Promise<string> {
    const name = `${submissionId}${extension}`;
    const target = resolveWithinUploads(SUBDIR, name);
    await mkdir(resolveWithinUploads(SUBDIR), { recursive: true });
    await writeFile(target, buffer);
    return joinAssetPath(ASSET.uploads.furret, name);
  }

  /** Best effort: cleanup after a failed submission must never mask the error. */
  async remove(submissionId: number, extension: string): Promise<void> {
    try {
      await unlink(resolveWithinUploads(SUBDIR, `${submissionId}${extension}`));
    } catch {
      // nothing was written, or it is already gone
    }
  }
}
