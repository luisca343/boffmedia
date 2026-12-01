import {
  Injectable,
  BadRequestException,
  PayloadTooLargeException,
} from '@nestjs/common';
import sharp from 'sharp';
import { env } from '@/config/env';
import { AuthPrincipal } from '@api/_utils/decorators/current-user.decorator';
import {
  FileUploadService,
  FileUploadRequest,
  FileUploadResponse,
} from './file-upload.service';
import { ALLOWED_IMAGE_EXTENSIONS, safeFilename } from '../safe-path';

export interface ImageUploadRequest extends FileUploadRequest {
  maxSizeInMB?: number;
}

@Injectable()
export class ImageUploadService {
  private readonly allowedImageTypes = [
    '.jpg',
    '.jpeg',
    '.png',
    '.gif',
    '.webp',
  ];
  private readonly defaultMaxSizeInBytes = 5 * 1024 * 1024; // 5MB
  private readonly maxImageWidth = env.MAX_IMAGE_WIDTH;
  private readonly maxImageHeight = env.MAX_IMAGE_HEIGHT;

  constructor(private readonly fileUploadService: FileUploadService) {}

  async uploadImage(
    imageRequest: ImageUploadRequest,
  ): Promise<FileUploadResponse> {
    const { file, maxSizeInMB, ...uploadRequest } = imageRequest;

    if (!file) {
      throw new BadRequestException('No image file provided');
    }

    // Validate image type
    const isValidType = await this.fileUploadService.validateFileType(
      file,
      this.allowedImageTypes,
    );
    if (!isValidType) {
      throw new BadRequestException(
        'Only image files (jpg, jpeg, png, gif, webp) are allowed',
      );
    }

    // Validate file size
    const requestedMax = Number(maxSizeInMB);
    const maxSize =
      Number.isFinite(requestedMax) && requestedMax > 0
        ? Math.min(requestedMax * 1024 * 1024, this.defaultMaxSizeInBytes)
        : this.defaultMaxSizeInBytes;
    const isValidSize = await this.fileUploadService.validateFileSize(
      file,
      maxSize,
    );
    if (!isValidSize) {
      const maxSizeMB = Math.round(maxSize / (1024 * 1024));
      throw new BadRequestException(
        `Image size must be less than ${maxSizeMB}MB`,
      );
    }

    // Validate image dimensions before processing (A16: prevent decompression bombs)
    await this.validateImageDimensions(file);

    // Upload the image
    return this.fileUploadService.uploadFile({
      file,
      ...uploadRequest,
      filename: safeFilename(
        uploadRequest.filename,
        file.originalname,
        ALLOWED_IMAGE_EXTENSIONS,
      ),
    });
  }

  /** Validate image dimensions by reading metadata only (fast, safe against bombs).
   *  Sharp.metadata() reads only the image header, never the full file.
   *  This check happens BEFORE any decode, so a malicious header fails here. */
  private async validateImageDimensions(
    file: Express.Multer.File,
  ): Promise<void> {
    if (!file.buffer && !file.path) {
      return; // Cannot validate without data
    }

    try {
      const metadata = await sharp(file.buffer || file.path).metadata();
      if (!metadata.width || !metadata.height) {
        throw new BadRequestException('Cannot determine image dimensions');
      }

      if (
        metadata.width > this.maxImageWidth ||
        metadata.height > this.maxImageHeight
      ) {
        throw new PayloadTooLargeException({
          message: `Image dimensions exceed ${this.maxImageWidth}×${this.maxImageHeight}px limit`,
          userMessage: `La imagen es demasiado grande (máx. ${this.maxImageWidth}×${this.maxImageHeight}px).`,
        });
      }
    } catch (error: unknown) {
      if (error instanceof PayloadTooLargeException) {
        throw error;
      }
      // Re-throw validation errors but catch parsing errors
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException({
        message: `Failed to validate image dimensions: ${error instanceof Error ? error.message : String(error)}`,
        userMessage: 'La imagen no es válida o está corrupta.',
      });
    }
  }

  async deleteImage(
    path: string,
    filename: string,
    actor: AuthPrincipal,
  ): Promise<{ success: boolean }> {
    return this.fileUploadService.deleteFile(path, filename, actor);
  }

  async getImageInfo(
    path: string,
    filename: string,
    actor: AuthPrincipal,
  ): Promise<{ exists: boolean; size?: number; createdAt?: Date }> {
    return this.fileUploadService.getFileInfo(path, filename, actor);
  }

  getSupportedImageTypes(): string[] {
    return [...this.allowedImageTypes];
  }

  getMaxImageSize(): number {
    return this.defaultMaxSizeInBytes;
  }
}
