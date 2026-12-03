import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiConsumes,
  ApiBody,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { memoryStorage } from 'multer';

import { UploadFacadeService } from './upload.facade.service';
import { UploadImageDto, UploadFileDto, DeleteFileDto } from './dto/upload.dto';
import { SkipEnvelope } from '@/common/decorators/skip-envelope.decorator';
import {
  CurrentUser,
  AuthPrincipal,
} from '@api/_utils/decorators/current-user.decorator';
import { ALLOWED_IMAGE_EXTENSIONS, extensionOf, safeSubdir } from './safe-path';

function imageFileFilter(
  _req: unknown,
  file: { originalname: string; mimetype: string },
  callback: (error: Error | null, acceptFile: boolean) => void,
): void {
  const declaredType = (file.mimetype ?? '').toLowerCase();
  const extension = extensionOf(file.originalname ?? '');

  if (
    !declaredType.startsWith('image/') ||
    !ALLOWED_IMAGE_EXTENSIONS.has(extension)
  ) {
    return callback(
      new BadRequestException('Only image files are allowed!'),
      false,
    );
  }
  callback(null, true);
}

@ApiTags('BoffMedia 🛠 | Upload')
@Controller('upload')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT')
@SkipEnvelope()
export class UploadController {
  constructor(private readonly uploadFacadeService: UploadFacadeService) {}

  // ==================== IMAGE UPLOAD ENDPOINTS ====================

  @Post('image')
  @ApiOperation({ summary: 'Upload an image file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadImageDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Image uploaded successfully.',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 200 },
        message: { type: 'string', example: 'Image uploaded successfully' },
        data: {
          type: 'object',
          properties: {
            filename: { type: 'string', example: 'image.jpg' },
            path: { type: 'string', example: 'uploads/images/image.jpg' },
            url: { type: 'string', example: '/uploads/images/image.jpg' },
            size: { type: 'number', example: 1024000 },
            mimetype: { type: 'string', example: 'image/jpeg' },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid file type or no file provided.',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      fileFilter: imageFileFilter,
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB limit
        files: 1,
        fields: 3,
        fieldSize: 256,
      },
    }),
  )
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
    @Body('path') path?: string | string[],
    @Body('filename') filename?: string | string[],
    @Body('maxSizeInMB') maxSizeInMB?: number,
    @CurrentUser() actor?: AuthPrincipal,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!actor) {
      throw new BadRequestException('Authentication required');
    }

    const result = await this.uploadFacadeService.uploadImage({
      file,
      path: safeSubdir(path),
      filename,
      maxSizeInMB: maxSizeInMB || 5,
      actor,
    });

    return {
      statusCode: HttpStatus.OK,
      message: 'Image uploaded successfully',
      data: result,
    };
  }

  @Post('file')
  @ApiOperation({ summary: 'Upload any file type' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadFileDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'File uploaded successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'No file provided.',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit for general files
        files: 1,
        fields: 2,
        fieldSize: 256,
      },
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body('path') path?: string | string[],
    @Body('filename') filename?: string | string[],
    @CurrentUser() actor?: AuthPrincipal,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!actor) {
      throw new BadRequestException('Authentication required');
    }

    const result = await this.uploadFacadeService.uploadFile({
      file,
      path: safeSubdir(path),
      filename,
      actor,
    });

    return {
      statusCode: HttpStatus.OK,
      message: 'File uploaded successfully',
      data: result,
    };
  }

  // ==================== FILE MANAGEMENT ENDPOINTS ====================

  @Delete('file')
  @ApiOperation({ summary: 'Delete a file' })
  @ApiBody({ type: DeleteFileDto })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'File deleted successfully.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'File not found.',
  })
  async deleteFile(
    @Body() deleteFileDto: DeleteFileDto,
    @CurrentUser() actor?: AuthPrincipal,
  ) {
    if (!actor) {
      throw new BadRequestException('Authentication required');
    }

    const result = await this.uploadFacadeService.deleteFile(
      deleteFileDto.path || '',
      deleteFileDto.filename,
      actor,
    );

    return {
      statusCode: HttpStatus.OK,
      message: result.message,
      data: { success: result.success },
    };
  }

  @Get('info')
  @ApiOperation({ summary: 'Get file information' })
  @ApiQuery({ name: 'path', required: false, description: 'File path' })
  @ApiQuery({ name: 'filename', required: true, description: 'Filename' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'File information retrieved successfully.',
  })
  async getFileInfo(
    @Query('path') path?: string,
    @Query('filename') filename?: string,
    @CurrentUser() actor?: AuthPrincipal,
  ) {
    if (!filename) {
      throw new BadRequestException('Filename is required');
    }

    if (!actor) {
      throw new BadRequestException('Authentication required');
    }

    const result = await this.uploadFacadeService.getFileInfo(
      path || '',
      filename,
      actor,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'File information retrieved successfully',
      data: result,
    };
  }

  // ==================== UTILITY ENDPOINTS ====================

  @Get('supported-types')
  @ApiOperation({ summary: 'Get supported image file types' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Supported types retrieved successfully.',
  })
  async getSupportedImageTypes() {
    const types = this.uploadFacadeService.getSupportedImageTypes();

    return {
      statusCode: HttpStatus.OK,
      message: 'Supported image types retrieved successfully',
      data: { supportedTypes: types },
    };
  }

  @Get('limits')
  @ApiOperation({ summary: 'Get upload limits' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Upload limits retrieved successfully.',
  })
  async getUploadLimits() {
    const maxImageSize = this.uploadFacadeService.getMaxImageSize();

    return {
      statusCode: HttpStatus.OK,
      message: 'Upload limits retrieved successfully',
      data: {
        maxImageSizeBytes: maxImageSize,
        maxImageSizeMB: Math.round(maxImageSize / (1024 * 1024)),
      },
    };
  }
}
