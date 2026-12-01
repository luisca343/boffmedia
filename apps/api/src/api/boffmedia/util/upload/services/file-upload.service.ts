import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { UploadRepository } from '@repositories/boffmedia/upload.repository';
import { UploadsRepository } from '@repositories/boffmedia/uploads.repository';
import { AuthPrincipal } from '@api/_utils/decorators/current-user.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import {
  ALLOWED_IMAGE_EXTENSIONS,
  extensionMatchesSniff,
  extensionOf,
  resolveWithinUploads,
  safeExistingFilename,
  safeFilename,
  safeSubdir,
  sniffImageExtension,
} from '../safe-path';

export interface FileUploadRequest {
  file: Express.Multer.File;
  path?: string;
  filename?: string | string[];
  actor: AuthPrincipal;
}

export interface FileUploadResponse {
  filename: string;
  path: string;
  url: string;
  size: number;
  mimetype: string;
}

@Injectable()
export class FileUploadService {
  constructor(
    private readonly uploadRepository: UploadRepository,
    private readonly uploadsRepository: UploadsRepository,
  ) {}

  async uploadFile(
    uploadRequest: FileUploadRequest,
  ): Promise<FileUploadResponse> {
    const { file, path, filename, actor } = uploadRequest;

    if (!file) {
      throw new BadRequestException('No file provided');
    }

    if (!actor) {
      throw new BadRequestException('Actor is required');
    }

    const sanitizedPath = safeSubdir(path) ?? '';
    const finalFilename = safeFilename(filename, file.originalname);
    const finalPath = resolveWithinUploads(sanitizedPath, finalFilename);
    if (!Buffer.isBuffer(file.buffer) || !file.buffer.length) {
      throw new BadRequestException('No file content provided');
    }
    const size = file.buffer.length;
    if (size > 10 * 1024 * 1024) {
      throw new PayloadTooLargeException('File size exceeds 10MB');
    }
    const extension = extensionOf(finalFilename);
    let mimetype =
      extension === '.bin' ? 'application/octet-stream' : file.mimetype;
    if (ALLOWED_IMAGE_EXTENSIONS.has(extension)) {
      const sniffed = sniffImageExtension(file.buffer);
      if (!sniffed || !extensionMatchesSniff(extension, sniffed)) {
        throw new BadRequestException(
          'File content does not match the image type',
        );
      }
      mimetype =
        sniffed === '.jpg' ? 'image/jpeg' : `image/${sniffed.slice(1)}`;
    }

    const stagedFile = await this.uploadRepository.stageFile(file.buffer);
    try {
      await this.uploadsRepository.registerUpload(
        actor.userId,
        sanitizedPath,
        finalFilename,
        mimetype,
        size,
        () => this.uploadRepository.publishFile(stagedFile, finalPath),
      );
    } finally {
      await this.uploadRepository.removeStagedFile(stagedFile);
    }

    return {
      filename: finalFilename,
      path: finalPath,
      url: this.uploadRepository.constructUrlPath(sanitizedPath, finalFilename),
      size,
      mimetype,
    };
  }

  async deleteFile(
    path: string,
    filename: string,
    actor: AuthPrincipal,
  ): Promise<{ success: boolean }> {
    if (!actor) {
      throw new BadRequestException('Actor is required');
    }

    // Both values are validated before they touch the filesystem: this used to
    // join an unvalidated `filename` onto the upload directory, so
    // `filename: '../../../x'` deleted any file the process could reach.
    const sanitizedPath = safeSubdir(path) ?? '';
    const safeName = safeExistingFilename(filename);
    const filePath = resolveWithinUploads(sanitizedPath, safeName);

    const exists = await this.uploadRepository.fileExists(filePath);
    if (!exists) {
      throw new BadRequestException('File not found');
    }

    // Check ownership: the actor must own the file or be a BoffMedia admin.
    // Files with no row are legacy (pre-dating this table) and admin-only.
    const upload = await this.uploadsRepository.findByLocation(
      sanitizedPath,
      safeName,
    );
    const isAdmin = actor.roles?.includes(USER_ROLES.BOFF_ADMIN) ?? false;

    if (!upload) {
      // Legacy file — admin-only
      if (!isAdmin) {
        throw new ForbiddenException(
          'Cannot delete legacy file: admin access required',
        );
      }
    } else if (upload.ownerUserId !== actor.userId && !isAdmin) {
      // Non-legacy file — owner or admin only
      throw new ForbiddenException(
        'You do not have permission to delete this file',
      );
    }

    await this.uploadRepository.deleteFile(filePath);

    // Mark the ownership record as deleted if it exists.
    if (upload) {
      await this.uploadsRepository.markDeleted(upload.id);
    }

    return { success: true };
  }

  async getFileInfo(
    path: string,
    filename: string,
    actor: AuthPrincipal,
  ): Promise<{ exists: boolean; size?: number; createdAt?: Date }> {
    if (!actor) {
      throw new BadRequestException('Actor is required');
    }

    const sanitizedPath = safeSubdir(path) ?? '';
    const safeName = safeExistingFilename(filename);
    const filePath = resolveWithinUploads(sanitizedPath, safeName);

    const exists = await this.uploadRepository.fileExists(filePath);
    if (!exists) {
      return { exists: false };
    }

    // Check ownership: the actor must own the file or be a BoffMedia admin.
    // Files with no row are legacy (pre-dating this table) and admin-only.
    const upload = await this.uploadsRepository.findByLocation(
      sanitizedPath,
      safeName,
    );
    const isAdmin = actor.roles?.includes(USER_ROLES.BOFF_ADMIN) ?? false;

    if (!upload) {
      // Legacy file — admin-only
      if (!isAdmin) {
        throw new ForbiddenException(
          'Cannot access legacy file: admin access required',
        );
      }
    } else if (upload.ownerUserId !== actor.userId && !isAdmin) {
      // Non-legacy file — owner or admin only
      throw new ForbiddenException(
        'You do not have permission to access this file',
      );
    }

    const fileInfo = await this.uploadRepository.getFileInfo(filePath);
    return {
      exists: true,
      size: fileInfo?.size,
      createdAt: fileInfo?.createdAt,
    };
  }

  async validateFileType(
    file: Express.Multer.File,
    allowedTypes: string[],
  ): Promise<boolean> {
    if (!file || !file.originalname) {
      return false;
    }

    const extension = file.originalname
      .toLowerCase()
      .substring(file.originalname.lastIndexOf('.'));
    return allowedTypes.includes(extension);
  }

  async validateFileSize(
    file: Express.Multer.File,
    maxSizeInBytes: number,
  ): Promise<boolean> {
    return file && file.size <= maxSizeInBytes;
  }
}
