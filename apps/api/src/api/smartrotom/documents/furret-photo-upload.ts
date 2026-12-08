import { BadRequestException } from '@nestjs/common';
import { memoryStorage } from 'multer';

/**
 * Reader photos for Furret Today (the in-game screenshot or a picked file).
 *
 * Modelled on starbank/account-image.ts: `memoryStorage` because the file is
 * named after the submission id, which does not exist until the row is
 * inserted, and a rejected or failed submission must leave nothing on disk.
 * Only the cheap checks live here (size, declared type); the magic-byte
 * check runs in FurretPhotoStorageService on the bytes themselves.
 */

export const FURRET_PHOTO_MAX_BYTES = 8 * 1024 * 1024;

/** gif is deliberately absent: a screenshot is never animated. */
export const FURRET_PHOTO_EXTENSION_BY_MIMETYPE: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const FURRET_PHOTO_FIELD = 'image';

export const FURRET_PHOTO_UPLOAD = {
  storage: memoryStorage(),
  // Over the limit multer aborts the request; Nest answers 413.
  limits: { fileSize: FURRET_PHOTO_MAX_BYTES, files: 1 },
  fileFilter: (
    _req: unknown,
    file: { mimetype: string },
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (FURRET_PHOTO_EXTENSION_BY_MIMETYPE[file.mimetype]) {
      cb(null, true);
    } else {
      cb(
        new BadRequestException(
          'Unsupported image format. Use jpg, png or webp.',
        ),
        false,
      );
    }
  },
};
