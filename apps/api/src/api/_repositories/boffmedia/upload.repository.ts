import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { promises as fs } from 'fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'path';

import { uploadsPath } from '@/config/paths';

@Injectable()
export class UploadRepository {
  private readonly logger = new Logger(UploadRepository.name);
  private readonly baseUploadDir = resolve(uploadsPath());

  async stageFile(buffer: Buffer): Promise<string> {
    await fs.mkdir(this.baseUploadDir, { recursive: true });
    const staging = join(this.baseUploadDir, '.staging');
    await this.ensureDirectory(staging, true, 0o700);
    const directory = await fs.mkdtemp(join(staging, 'upload-'));
    const filePath = join(directory, 'data');
    try {
      await fs.writeFile(filePath, buffer, { flag: 'wx' });
      return filePath;
    } catch (error) {
      await this.removeStagedFile(filePath);
      throw error;
    }
  }

  async removeStagedFile(filePath: string): Promise<void> {
    try {
      await this.unlinkIfPresent(filePath);
      await fs.rmdir(dirname(filePath));
    } catch (error) {
      this.logger.error('Could not remove private upload staging file', error);
    }
  }

  async publishFile(stagedFile: string, filePath: string): Promise<void> {
    await this.checkParentDirectories(filePath, true);
    try {
      // Both paths are on the same local filesystem. The link makes complete
      // bytes visible atomically and fails if the destination already exists.
      await fs.link(stagedFile, filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new ConflictException(
          'An upload already exists at this location',
        );
      }
      throw error;
    }
  }

  async deleteFile(filePath: string): Promise<void> {
    if (await this.fileExists(filePath)) {
      await this.unlinkIfPresent(filePath);
    }
  }

  async fileExists(filePath: string): Promise<boolean> {
    return (await this.getFileInfo(filePath)) !== null;
  }

  async getFileInfo(
    filePath: string,
  ): Promise<{ size: number; createdAt: Date } | null> {
    try {
      await this.checkParentDirectories(filePath, false);
      const stats = await fs.lstat(filePath);
      if (!stats.isFile()) return null;
      return { size: stats.size, createdAt: stats.birthtime };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  private async checkParentDirectories(filePath: string, create: boolean) {
    const subdir = relative(this.baseUploadDir, dirname(filePath));
    if (isAbsolute(subdir) || subdir.split(sep).includes('..')) {
      throw new BadRequestException('Invalid upload location');
    }

    // The configured root itself can be a deployment-managed symlink. Paths
    // underneath it come from requests and must traverse real directories.
    let directory = this.baseUploadDir;
    for (const segment of subdir.split(sep).filter(Boolean)) {
      directory = join(directory, segment);
      await this.ensureDirectory(directory, create);
    }
  }

  private async ensureDirectory(
    directory: string,
    create: boolean,
    mode?: number,
  ): Promise<void> {
    if (create) {
      try {
        await fs.mkdir(directory, { mode });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
    }
    if (!(await fs.lstat(directory)).isDirectory()) {
      throw new BadRequestException('Invalid upload directory');
    }
  }

  private async unlinkIfPresent(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  constructUrlPath(subPath: string, filename: string): string {
    return subPath ? `/uploads/${subPath}/${filename}` : `/uploads/${filename}`;
  }
}
