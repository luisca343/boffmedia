import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { FileUploadService } from './file-upload.service';
import { UploadRepository } from '@repositories/boffmedia/upload.repository';
import { UploadsRepository } from '@repositories/boffmedia/uploads.repository';
import { AuthPrincipal } from '@api/_utils/decorators/current-user.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { promises as fsPromises } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import * as paths from '@/config/paths';

const mockRepo = {
  fileExists: jest.fn(),
  deleteFile: jest.fn(),
  getFileInfo: jest.fn(),
};

const mockUploadsRepo = {
  registerUpload: jest.fn(),
  findByLocation: jest.fn(),
  markDeleted: jest.fn(),
};

const makeFile = (
  name = 'photo.png',
  size = 1024,
  mimetype = 'image/png',
  hasPath = true,
) => {
  const file: any = {
    originalname: name,
    filename: name,
    mimetype,
    size,
  };
  if (hasPath) {
    file.path = `/tmp/${name}`;
  } else {
    file.buffer = Buffer.alloc(size);
  }
  return file as Express.Multer.File;
};

const makeActor = (userId = 1, roles: string[] = []): AuthPrincipal => ({
  userId,
  username: `user${userId}`,
  roles,
});

describe('FileUploadService', () => {
  let service: FileUploadService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FileUploadService,
        { provide: UploadRepository, useValue: mockRepo },
        { provide: UploadsRepository, useValue: mockUploadsRepo },
      ],
    }).compile();

    service = module.get<FileUploadService>(FileUploadService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── uploadFile ───────────────────────────────────────────────────────────────

  describe('uploadFile()', () => {
    let root: string;
    let uploadService: FileUploadService;
    let register: jest.SpiedFunction<UploadsRepository['registerUpload']>;
    const file = (content = 'photo'): Express.Multer.File => {
      const buffer = Buffer.concat([
        Buffer.from('89504e470d0a1a0a', 'hex'),
        Buffer.from(content),
      ]);
      return {
        ...makeFile(
          'photo.png',
          buffer.length,
          'application/octet-stream',
          false,
        ),
        buffer,
      };
    };

    beforeEach(async () => {
      root = await fsPromises.mkdtemp(join(tmpdir(), 'boff-upload-'));
      jest
        .spyOn(paths, 'uploadsPath')
        .mockImplementation((...segments) => join(root, ...segments));
      register = mockUploadsRepo.registerUpload;
      register.mockImplementation(
        async (_owner, _path, _name, _mime, _size, publish) => {
          await publish();
        },
      );
      uploadService = new FileUploadService(
        new UploadRepository(),
        mockUploadsRepo as unknown as UploadsRepository,
      );
    });

    afterEach(async () => {
      jest.restoreAllMocks();
      await fsPromises.rm(root, { recursive: true, force: true });
    });

    it('preserves custom URLs and persists the bytes and detected MIME type', async () => {
      const image = file();
      const result = await uploadService.uploadFile({
        file: image,
        actor: makeActor(),
        path: 'profiles/covers',
        filename: '42-cover-1712345678901.png',
      });

      expect(result).toEqual({
        url: '/uploads/profiles/covers/42-cover-1712345678901.png',
        filename: '42-cover-1712345678901.png',
        path: join(root, 'profiles', 'covers', '42-cover-1712345678901.png'),
        size: image.buffer.length,
        mimetype: 'image/png',
      });
      await expect(fsPromises.readFile(result.path)).resolves.toEqual(
        image.buffer,
      );
      expect(register).toHaveBeenCalledWith(
        1,
        'profiles/covers',
        result.filename,
        'image/png',
        image.buffer.length,
        expect.any(Function),
      );
      await expect(fsPromises.readdir(join(root, '.staging'))).resolves.toEqual(
        [],
      );
    });

    it('generates independent names for files without a custom filename', async () => {
      const first = await uploadService.uploadFile({
        file: file(),
        actor: makeActor(),
      });
      const second = await uploadService.uploadFile({
        file: file(),
        actor: makeActor(),
      });
      expect(first.filename).toMatch(/^[\da-f-]{36}\.png$/);
      expect(first.filename).not.toBe(second.filename);
    });

    it('throws when no file is provided', async () => {
      await expect(
        uploadService.uploadFile({
          file: null as unknown as Express.Multer.File,
          actor: makeActor(),
        }),
      ).rejects.toThrow('No file provided');
    });

    it('throws when no actor is provided', async () => {
      await expect(
        uploadService.uploadFile({
          file: file(),
          actor: null as unknown as AuthPrincipal,
        }),
      ).rejects.toThrow('Actor is required');
    });

    it.each(['../image.png', 'nested/image.png', '..\\image.png', 'NUL.png'])(
      'rejects invalid filenames (%s) before reserving ownership',
      async (filename) => {
        await expect(
          uploadService.uploadFile({
            file: file(),
            filename,
            actor: makeActor(),
          }),
        ).rejects.toThrow('Invalid filename');
        expect(register).not.toHaveBeenCalled();
      },
    );

    it.each(['../photos', '/photos', 'Profiles', 'a/../../b'])(
      'rejects invalid destinations (%s) before reserving ownership',
      async (path) => {
        await expect(
          uploadService.uploadFile({ file: file(), path, actor: makeActor() }),
        ).rejects.toThrow('Invalid upload path');
        expect(register).not.toHaveBeenCalled();
      },
    );

    it('rejects mismatched content without writing either staging or public files', async () => {
      await expect(
        uploadService.uploadFile({
          file: file(),
          filename: 'photo.webp',
          actor: makeActor(),
        }),
      ).rejects.toThrow('File content does not match the image type');
      expect(register).not.toHaveBeenCalled();
      await expect(fsPromises.readdir(root)).resolves.toEqual([]);
    });

    it('leaves a legacy file intact when another user selects its name', async () => {
      const legacyPath = join(root, 'photo.png');
      await fsPromises.writeFile(legacyPath, 'existing bytes');
      await expect(
        uploadService.uploadFile({
          file: file(),
          filename: 'photo.png',
          actor: makeActor(2),
        }),
      ).rejects.toMatchObject({ status: 409 });

      await expect(fsPromises.readFile(legacyPath, 'utf8')).resolves.toBe(
        'existing bytes',
      );
      await expect(fsPromises.readdir(join(root, '.staging'))).resolves.toEqual(
        [],
      );
    });

    it('lets only one simultaneous upload publish to a shared destination', async () => {
      const files = [file('first'), file('second')];
      const results = await Promise.allSettled(
        files.map((image, i) =>
          uploadService.uploadFile({
            file: image,
            filename: 'photo.png',
            actor: makeActor(i + 1),
          }),
        ),
      );

      const winner = results.findIndex(
        (result) => result.status === 'fulfilled',
      );
      expect(winner).toBeGreaterThanOrEqual(0);
      expect(results[1 - winner]).toMatchObject({
        status: 'rejected',
        reason: { status: 409 },
      });
      await expect(
        fsPromises.readFile(join(root, 'photo.png')),
      ).resolves.toEqual(files[winner].buffer);
      await expect(fsPromises.readdir(join(root, '.staging'))).resolves.toEqual(
        [],
      );
    });

    it('keeps existing bytes and removes only private staging when registration fails', async () => {
      const existing = join(root, 'photo.png');
      await fsPromises.writeFile(existing, 'existing bytes');
      register.mockRejectedValueOnce(new Error('Database unavailable'));

      await expect(
        uploadService.uploadFile({
          file: file(),
          filename: 'photo.png',
          actor: makeActor(2),
        }),
      ).rejects.toThrow('Database unavailable');

      await expect(fsPromises.readFile(existing, 'utf8')).resolves.toBe(
        'existing bytes',
      );
      await expect(fsPromises.readdir(join(root, '.staging'))).resolves.toEqual(
        [],
      );
    });

    it('cleans a partial private write without registering or touching the public file', async () => {
      const existing = join(root, 'photo.png');
      await fsPromises.writeFile(existing, 'existing bytes');
      const writeFile = fsPromises.writeFile;
      jest
        .spyOn(fsPromises, 'writeFile')
        .mockImplementationOnce(async (...args) => {
          await writeFile(...args);
          throw new Error('Disk write failed');
        });

      await expect(
        uploadService.uploadFile({
          file: file(),
          filename: 'photo.png',
          actor: makeActor(2),
        }),
      ).rejects.toThrow('Disk write failed');

      expect(register).not.toHaveBeenCalled();
      await expect(fsPromises.readFile(existing, 'utf8')).resolves.toBe(
        'existing bytes',
      );
      await expect(fsPromises.readdir(join(root, '.staging'))).resolves.toEqual(
        [],
      );
    });

    it('rejects linked directories in the public destination', async () => {
      const other = join(root, 'other');
      await fsPromises.mkdir(other);
      await fsPromises.symlink(other, join(root, 'profiles'), 'junction');

      await expect(
        uploadService.uploadFile({
          file: file(),
          path: 'profiles',
          filename: 'photo.png',
          actor: makeActor(),
        }),
      ).rejects.toThrow('Invalid upload directory');
      await expect(fsPromises.readdir(other)).resolves.toEqual([]);
      await expect(fsPromises.readdir(join(root, '.staging'))).resolves.toEqual(
        [],
      );
    });
  });

  // ─── deleteFile ───────────────────────────────────────────────────────────────

  describe('deleteFile()', () => {
    // deleteFile used to join an unvalidated filename onto the upload
    // directory, so this input deleted any file the process could reach.
    it('refuses a traversing filename instead of deleting outside the root', async () => {
      const actor = makeActor();
      mockRepo.fileExists.mockResolvedValue(true);

      await expect(
        service.deleteFile('', '../../../important.db', actor),
      ).rejects.toThrow('Invalid filename');
      expect(mockRepo.deleteFile).not.toHaveBeenCalled();
    });

    it('throws when actor is not provided', async () => {
      mockRepo.fileExists.mockResolvedValue(true);

      await expect(
        service.deleteFile('', 'photo.png', null as any),
      ).rejects.toThrow('Actor is required');
    });

    it('deletes existing file and returns success when owner', async () => {
      const actor = makeActor(1);
      mockRepo.fileExists.mockResolvedValue(true);
      mockUploadsRepo.findByLocation.mockResolvedValue({
        id: 1,
        ownerUserId: 1,
        subdir: '',
        filename: 'photo.png',
        mimetype: 'image/png',
        size: 1024,
        createdAt: new Date(),
        deletedAt: null,
      });

      const result = await service.deleteFile('', 'photo.png', actor);

      expect(result.success).toBe(true);
      expect(mockRepo.deleteFile).toHaveBeenCalled();
      expect(mockUploadsRepo.markDeleted).toHaveBeenCalledWith(1);
    });

    it('deletes legacy file when actor is admin', async () => {
      const actor = makeActor(2, [USER_ROLES.BOFF_ADMIN]);
      mockRepo.fileExists.mockResolvedValue(true);
      mockUploadsRepo.findByLocation.mockResolvedValue(null); // Legacy file

      const result = await service.deleteFile('', 'photo.png', actor);

      expect(result.success).toBe(true);
      expect(mockRepo.deleteFile).toHaveBeenCalled();
    });

    it('rejects non-owner who tries to delete owned file', async () => {
      const actor = makeActor(2);
      mockRepo.fileExists.mockResolvedValue(true);
      mockUploadsRepo.findByLocation.mockResolvedValue({
        id: 1,
        ownerUserId: 1, // Different user
        subdir: '',
        filename: 'photo.png',
        mimetype: 'image/png',
        size: 1024,
        createdAt: new Date(),
        deletedAt: null,
      });

      await expect(service.deleteFile('', 'photo.png', actor)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockRepo.deleteFile).not.toHaveBeenCalled();
    });

    it('rejects non-admin who tries to delete legacy file', async () => {
      const actor = makeActor(1);
      mockRepo.fileExists.mockResolvedValue(true);
      mockUploadsRepo.findByLocation.mockResolvedValue(null); // Legacy file

      await expect(service.deleteFile('', 'photo.png', actor)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockRepo.deleteFile).not.toHaveBeenCalled();
    });

    it('allows admin to delete non-owned file', async () => {
      const actor = makeActor(2, [USER_ROLES.BOFF_ADMIN]);
      mockRepo.fileExists.mockResolvedValue(true);
      mockUploadsRepo.findByLocation.mockResolvedValue({
        id: 1,
        ownerUserId: 1, // Different user
        subdir: '',
        filename: 'photo.png',
        mimetype: 'image/png',
        size: 1024,
        createdAt: new Date(),
        deletedAt: null,
      });

      const result = await service.deleteFile('', 'photo.png', actor);

      expect(result.success).toBe(true);
      expect(mockRepo.deleteFile).toHaveBeenCalled();
    });

    it('throws when filename is empty', async () => {
      const actor = makeActor();
      await expect(service.deleteFile('', '', actor)).rejects.toThrow(
        'Filename is required',
      );
    });

    it('throws when file does not exist', async () => {
      const actor = makeActor();
      mockRepo.fileExists.mockResolvedValue(false);

      await expect(service.deleteFile('', 'ghost.png', actor)).rejects.toThrow(
        'File not found',
      );
    });
  });

  // ─── getFileInfo ──────────────────────────────────────────────────────────────

  describe('getFileInfo()', () => {
    it('returns file info when file exists and actor is owner', async () => {
      const actor = makeActor(1);
      mockRepo.fileExists.mockResolvedValue(true);
      mockRepo.getFileInfo.mockResolvedValue({
        size: 2048,
        createdAt: new Date('2026-01-01'),
      });
      mockUploadsRepo.findByLocation.mockResolvedValue({
        id: 1,
        ownerUserId: 1,
        subdir: '',
        filename: 'photo.png',
        mimetype: 'image/png',
        size: 2048,
        createdAt: new Date('2026-01-01'),
        deletedAt: null,
      });

      const result = await service.getFileInfo('', 'photo.png', actor);

      expect(result.exists).toBe(true);
      expect(result.size).toBe(2048);
    });

    it('returns legacy file info when actor is admin', async () => {
      const actor = makeActor(1, [USER_ROLES.BOFF_ADMIN]);
      mockRepo.fileExists.mockResolvedValue(true);
      mockRepo.getFileInfo.mockResolvedValue({
        size: 2048,
        createdAt: new Date('2026-01-01'),
      });
      mockUploadsRepo.findByLocation.mockResolvedValue(null); // Legacy file

      const result = await service.getFileInfo('', 'photo.png', actor);

      expect(result.exists).toBe(true);
      expect(result.size).toBe(2048);
    });

    it('throws when actor is not provided', async () => {
      mockRepo.fileExists.mockResolvedValue(true);

      await expect(
        service.getFileInfo('', 'photo.png', null as any),
      ).rejects.toThrow('Actor is required');
    });

    it('rejects non-owner who tries to access owned file', async () => {
      const actor = makeActor(2);
      mockRepo.fileExists.mockResolvedValue(true);
      mockUploadsRepo.findByLocation.mockResolvedValue({
        id: 1,
        ownerUserId: 1, // Different user
        subdir: '',
        filename: 'photo.png',
        mimetype: 'image/png',
        size: 2048,
        createdAt: new Date('2026-01-01'),
        deletedAt: null,
      });

      await expect(service.getFileInfo('', 'photo.png', actor)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('rejects non-admin who tries to access legacy file', async () => {
      const actor = makeActor(1);
      mockRepo.fileExists.mockResolvedValue(true);
      mockUploadsRepo.findByLocation.mockResolvedValue(null); // Legacy file

      await expect(service.getFileInfo('', 'photo.png', actor)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('allows admin to access non-owned file', async () => {
      const actor = makeActor(2, [USER_ROLES.BOFF_ADMIN]);
      mockRepo.fileExists.mockResolvedValue(true);
      mockRepo.getFileInfo.mockResolvedValue({
        size: 2048,
        createdAt: new Date('2026-01-01'),
      });
      mockUploadsRepo.findByLocation.mockResolvedValue({
        id: 1,
        ownerUserId: 1, // Different user
        subdir: '',
        filename: 'photo.png',
        mimetype: 'image/png',
        size: 2048,
        createdAt: new Date('2026-01-01'),
        deletedAt: null,
      });

      const result = await service.getFileInfo('', 'photo.png', actor);

      expect(result.exists).toBe(true);
      expect(result.size).toBe(2048);
    });

    it('returns exists=false when file not found', async () => {
      const actor = makeActor();
      mockRepo.fileExists.mockResolvedValue(false);

      const result = await service.getFileInfo('', 'ghost.png', actor);

      expect(result.exists).toBe(false);
    });

    it('throws when filename is empty', async () => {
      const actor = makeActor();
      await expect(service.getFileInfo('', '', actor)).rejects.toThrow(
        'Filename is required',
      );
    });
  });

  // ─── validateFileType ─────────────────────────────────────────────────────────

  describe('validateFileType()', () => {
    it('returns true when extension matches allowed types', async () => {
      await expect(
        service.validateFileType(makeFile('image.png'), ['.png', '.jpg']),
      ).resolves.toBe(true);
    });

    it('returns false when extension is not allowed', async () => {
      await expect(
        service.validateFileType(makeFile('file.exe'), ['.png', '.jpg']),
      ).resolves.toBe(false);
    });

    it('returns false when file is null', async () => {
      await expect(
        service.validateFileType(null as any, ['.png']),
      ).resolves.toBe(false);
    });
  });

  // ─── validateFileSize ─────────────────────────────────────────────────────────

  describe('validateFileSize()', () => {
    it('returns true when file size is within limit', async () => {
      await expect(
        service.validateFileSize(makeFile('f.png', 1024), 2048),
      ).resolves.toBe(true);
    });

    it('returns false when file size exceeds limit', async () => {
      await expect(
        service.validateFileSize(makeFile('f.png', 5000), 2048),
      ).resolves.toBe(false);
    });
  });
});
