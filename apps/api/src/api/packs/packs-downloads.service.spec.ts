import { createHash } from 'crypto';
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  utimes,
  writeFile,
} from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { Readable } from 'stream';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  PayloadTooLargeException,
} from '@nestjs/common';

import { env } from '@/config/env';
import * as paths from '@/config/paths';
import { PacksDownloadsService } from './packs-downloads.service';
import { UploadsRepository } from '@api/_repositories/boffmedia/uploads.repository';

// Mock fs/promises for A17 tests (statfs)
jest.mock('fs/promises', () => ({
  ...jest.requireActual('fs/promises'),
  statfs: jest.fn(),
}));

// The blob store is the half of the download path with no database behind it:
// if the name on disk is not a true digest of the bytes, every launcher fails
// verification and there is nothing in MySQL that would reveal why.
describe('PacksDownloadsService — override blobs', () => {
  let service: PacksDownloadsService;
  let dir: string;
  let laboon: jest.SpiedFunction<typeof paths.laboonPath>;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'pack-blobs-'));
    laboon = jest
      .spyOn(paths, 'laboonPath')
      .mockImplementation((...segments) => join(dir, ...segments));
  });

  afterAll(async () => {
    laboon.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });

  beforeEach(() => {
    // Create service with mock dependencies for each test
    const mockUploadsRepository = {
      getDailyUploadSizeBytes: jest.fn().mockResolvedValue(0),
    } as any;
    service = new PacksDownloadsService({} as never, mockUploadsRepository);

    // Setup default mock for statfs (plenty of space)
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Access mocked fs/promises for testing
    const mockStatfs = require('fs/promises').statfs as jest.Mock;
    mockStatfs.mockResolvedValue({
      bavail: 100 * 1024 * 1024,
      bsize: 1024,
    } as any);
  });

  // Production, 2026-12-21: the folder did not exist, statfs answered ENOENT and
  // every upload was refused with half a terabyte free.
  it('accepts the first upload on a server with no blob folder yet', async () => {
    await rm(join(dir, 'pack-blobs'), { recursive: true, force: true });
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Access mocked fs/promises for testing
    const mockStatfs = require('fs/promises').statfs as jest.Mock;
    mockStatfs.mockImplementation(async (path: string) => {
      await readdir(path);
      return { bavail: 100 * 1024 * 1024, bsize: 1024 };
    });
    const { size } = await service.storeBlob(
      Readable.from([Buffer.from('first')]),
    );
    expect(size).toBe(5);
  });

  it('names the blob after a hash of the bytes it actually received', async () => {
    const bytes = Buffer.from('options:txt\nfov:1.0\n');
    const { sha512, size } = await service.storeBlob(Readable.from([bytes]));

    expect(sha512).toBe(createHash('sha512').update(bytes).digest('hex'));
    expect(size).toBe(bytes.length);
    await expect(service.blobSize(sha512)).resolves.toBe(bytes.length);
  });

  it('is idempotent: re-uploading the same bytes is not an error', async () => {
    const bytes = Buffer.from('same bytes');
    const first = await service.storeBlob(Readable.from([bytes]));
    const second = await service.storeBlob(Readable.from([bytes]));
    expect(second).toEqual(first);
  });

  it('rejects an empty body rather than storing the hash of nothing', async () => {
    await expect(service.storeBlob(Readable.from([]))).rejects.toThrow();
  });

  it('reports an unknown blob as absent, and never treats a bad hash as a path', async () => {
    await expect(service.blobSize('a'.repeat(128))).resolves.toBeNull();
    await expect(service.blobSize('../../etc/passwd')).resolves.toBeNull();
  });
});

// ─── A17: Per-user daily quota and free-space checks (behavioral tests) ────────
describe('PacksDownloadsService — A17 behavioral tests', () => {
  let service: PacksDownloadsService;
  let dir: string;
  let laboon: jest.SpiedFunction<typeof paths.laboonPath>;
  let mockUploadsRepository: jest.Mocked<UploadsRepository>;
  let mockHttpService: any;
  let mockStatfs: jest.Mock;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'pack-blobs-a17-behavior-'));
    laboon = jest
      .spyOn(paths, 'laboonPath')
      .mockImplementation((...segments) => join(dir, ...segments));

    // Get reference to mocked statfs
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Access mocked fs/promises for testing
    mockStatfs = require('fs/promises').statfs as jest.Mock;
  });

  afterAll(async () => {
    laboon.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockUploadsRepository = {
      getDailyUploadSizeBytes: jest.fn(),
      registerBlobUpload: jest.fn(
        (_userId: number, _size: number, publish: () => Promise<void>) =>
          publish(),
      ),
    } as any;

    mockHttpService = {};
    service = new PacksDownloadsService(mockHttpService, mockUploadsRepository);

    // Default: plenty of free space
    mockStatfs.mockResolvedValue({
      bavail: 100 * 1024 * 1024,
      bsize: 1024,
    } as any);
  });

  describe('daily quota enforcement', () => {
    it('stops an upload at the remaining quota and clears its temporary file', async () => {
      mockUploadsRepository.getDailyUploadSizeBytes.mockResolvedValue(
        env.UPLOAD_DAILY_QUOTA_MB * 1024 * 1024 - 4,
      );
      const bytes = Buffer.from('five!');
      const sha512 = createHash('sha512').update(bytes).digest('hex');

      await expect(
        service.storeBlob(Readable.from([bytes]), 1),
      ).rejects.toThrow(PayloadTooLargeException);
      await expect(service.blobSize(sha512)).resolves.toBeNull();
      await expect(readdir(join(dir, 'pack-blobs', 'tmp'))).resolves.toEqual(
        [],
      );
    });

    it('rejects when daily total already at quota (userId provided)', async () => {
      const dailyQuotaMB = env.UPLOAD_DAILY_QUOTA_MB;
      const dailyQuotaBytes = dailyQuotaMB * 1024 * 1024;

      // User has used exactly the full quota
      mockUploadsRepository.getDailyUploadSizeBytes.mockResolvedValue(
        dailyQuotaBytes,
      );

      const bytes = Buffer.from('test');
      await expect(
        service.storeBlob(Readable.from([bytes]), 1),
      ).rejects.toThrow(PayloadTooLargeException);

      expect(
        mockUploadsRepository.getDailyUploadSizeBytes,
      ).toHaveBeenCalledWith(1);
    });

    it('allows upload when daily total is under quota', async () => {
      const dailyQuotaMB = env.UPLOAD_DAILY_QUOTA_MB;
      const dailyQuotaBytes = dailyQuotaMB * 1024 * 1024;

      // User has used only 10% of quota
      mockUploadsRepository.getDailyUploadSizeBytes.mockResolvedValue(
        Math.floor(dailyQuotaBytes * 0.1),
      );

      const bytes = Buffer.from('test data');
      const result = await service.storeBlob(Readable.from([bytes]), 1);

      expect(result).toHaveProperty('sha512');
      expect(result.size).toBe(bytes.length);
      expect(mockUploadsRepository.registerBlobUpload).toHaveBeenCalledWith(
        1,
        bytes.length,
        expect.any(Function),
      );
      expect(
        mockUploadsRepository.getDailyUploadSizeBytes,
      ).toHaveBeenCalledWith(1);
    });

    it('cleans staging when concurrent consumption leaves insufficient quota at publication', async () => {
      jest
        .mocked(mockUploadsRepository.getDailyUploadSizeBytes)
        .mockResolvedValue(0);
      jest
        .mocked(mockUploadsRepository.registerBlobUpload)
        .mockRejectedValue(new PayloadTooLargeException());
      const bytes = Buffer.from('blob rejected after streaming');
      const sha512 = createHash('sha512').update(bytes).digest('hex');

      await expect(
        service.storeBlob(Readable.from([bytes]), 1),
      ).rejects.toThrow(PayloadTooLargeException);
      await expect(service.blobSize(sha512)).resolves.toBeNull();
      await expect(readdir(join(dir, 'pack-blobs', 'tmp'))).resolves.toEqual(
        [],
      );
    });
  });

  describe('free disk space enforcement', () => {
    it('rejects when free disk space is below threshold', async () => {
      // Mock statfs to return less than minimum free space
      mockStatfs.mockResolvedValue({
        bavail: 1,
        bsize: 1024, // Only 1KB free, way below 10GB threshold
      } as any);

      const bytes = Buffer.from('test');
      await expect(
        service.storeBlob(Readable.from([bytes]), 1),
      ).rejects.toThrow(ServiceUnavailableException);

      // Should not query quota if free-space check fails first
      expect(
        mockUploadsRepository.getDailyUploadSizeBytes,
      ).not.toHaveBeenCalled();
    });

    it('rejects when free-space probe throws (deliberate: no silent bypass)', async () => {
      // Mock statfs to throw (e.g., permission error on disk)
      mockStatfs.mockRejectedValue(new Error('EACCES: permission denied'));

      const bytes = Buffer.from('test');
      await expect(
        service.storeBlob(Readable.from([bytes]), 1),
      ).rejects.toThrow(ServiceUnavailableException);

      // CRITICAL: Disk probe failure must reject, not silently proceed
      // This is a deliberate design decision: a broken disk probe takes uploads down
      expect(
        mockUploadsRepository.getDailyUploadSizeBytes,
      ).not.toHaveBeenCalled();
    });
  });
});

describe('PacksDownloadsService — uploads in parts', () => {
  const quotaBytes = env.UPLOAD_DAILY_QUOTA_MB * 1024 * 1024;
  const file = Buffer.from('a jar that arrives in three parts');
  const sha512 = createHash('sha512').update(file).digest('hex');
  const OWNER = 7;

  let service: PacksDownloadsService;
  let dir: string;
  let laboon: jest.SpiedFunction<typeof paths.laboonPath>;
  let uploads: {
    getDailyUploadSizeBytes: jest.Mock;
    registerBlobUpload: jest.Mock;
  };
  let mockStatfs: jest.Mock;

  const staged = () => readdir(join(dir, 'pack-blobs', 'tmp'));
  const part = (bytes: Buffer) => Readable.from([bytes]);
  /** A connection that delivers some bytes and then dies. */
  const cutAfter = (bytes: Buffer) =>
    Readable.from(
      (async function* () {
        yield bytes;
        throw new Error('ECONNRESET');
      })(),
    );

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'pack-blobs-parts-'));
    laboon = jest
      .spyOn(paths, 'laboonPath')
      .mockImplementation((...segments) => join(dir, ...segments));
    uploads = {
      getDailyUploadSizeBytes: jest.fn().mockResolvedValue(0),
      registerBlobUpload: jest.fn(
        (_userId: number, _size: number, publish: () => Promise<void>) =>
          publish(),
      ),
    };
    service = new PacksDownloadsService({} as never, uploads as never);
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Access mocked fs/promises for testing
    mockStatfs = require('fs/promises').statfs as jest.Mock;
    mockStatfs.mockResolvedValue({ bavail: 100 * 1024 * 1024, bsize: 1024 });
  });

  afterEach(async () => {
    laboon.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });

  it('assembles the parts into one blob named after its own hash', async () => {
    const { uploadId } = await service.startUpload(file.length, OWNER);
    await service.receivePart(uploadId, 0, part(file.subarray(0, 10)), OWNER);
    await service.receivePart(uploadId, 10, part(file.subarray(10, 20)), OWNER);
    await expect(
      service.receivePart(uploadId, 20, part(file.subarray(20)), OWNER),
    ).resolves.toEqual({ received: file.length });

    // Not served before it is complete.
    await expect(service.blobSize(sha512)).resolves.toBeNull();
    await expect(
      service.completeUpload(uploadId, sha512.toUpperCase(), OWNER),
    ).resolves.toEqual({ sha512, size: file.length });

    const stored = join(
      dir,
      'pack-blobs',
      sha512.slice(0, 2),
      sha512.slice(2, 4),
      sha512,
    );
    await expect(readFile(stored)).resolves.toEqual(file);
    await expect(staged()).resolves.toEqual([]);
    expect(uploads.registerBlobUpload).toHaveBeenCalledTimes(1);
    expect(uploads.registerBlobUpload).toHaveBeenCalledWith(
      OWNER,
      file.length,
      expect.any(Function),
    );
  });

  it('tells clients to send parts the proxy accepts', async () => {
    const { partSize } = await service.startUpload(file.length, OWNER);
    expect(partSize).toBeLessThan(100_000_000);
  });

  it('refuses a file whose hash is not the announced one, and keeps nothing', async () => {
    const { uploadId } = await service.startUpload(file.length, OWNER);
    const damaged = Buffer.from(file);
    damaged[3] ^= 1;
    await service.receivePart(uploadId, 0, part(damaged), OWNER);

    await expect(
      service.completeUpload(uploadId, sha512, OWNER),
    ).rejects.toThrow(BadRequestException);
    await expect(service.blobSize(sha512)).resolves.toBeNull();
    await expect(staged()).resolves.toEqual([]);
    expect(uploads.registerBlobUpload).not.toHaveBeenCalled();
  });

  it('continues after a part is cut halfway', async () => {
    const { uploadId } = await service.startUpload(file.length, OWNER);
    await service.receivePart(uploadId, 0, part(file.subarray(0, 10)), OWNER);
    await expect(
      service.receivePart(
        uploadId,
        10,
        cutAfter(Buffer.from('garbage')),
        OWNER,
      ),
    ).rejects.toThrow(BadRequestException);

    // A new instance: the upload also outlives an API restart.
    service = new PacksDownloadsService({} as never, uploads as never);
    await service.receivePart(uploadId, 10, part(file.subarray(10)), OWNER);
    await expect(
      service.completeUpload(uploadId, sha512, OWNER),
    ).resolves.toEqual({ sha512, size: file.length });
  });

  it('does not publish an incomplete file, nor accept a gap or extra bytes', async () => {
    const { uploadId } = await service.startUpload(file.length, OWNER);
    await service.receivePart(uploadId, 0, part(file.subarray(0, 10)), OWNER);
    await expect(
      service.completeUpload(uploadId, sha512, OWNER),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.receivePart(uploadId, 11, part(file.subarray(11)), OWNER),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.receivePart(uploadId, 10, part(file), OWNER),
    ).rejects.toThrow(BadRequestException);
    await expect(service.blobSize(sha512)).resolves.toBeNull();
  });

  it('takes one request at a time per upload', async () => {
    const { uploadId } = await service.startUpload(file.length, OWNER);
    const slow = new Readable({ read() {} });
    const first = service.receivePart(uploadId, 0, slow, OWNER);
    await expect(
      service.receivePart(uploadId, 0, part(file), OWNER),
    ).rejects.toThrow(ConflictException);
    slow.push(file);
    slow.push(null);
    await expect(first).resolves.toEqual({ received: file.length });
  });

  it('keeps an upload out of reach of other accounts, and never treats an id as a path', async () => {
    const { uploadId } = await service.startUpload(file.length, OWNER);
    await expect(
      service.receivePart(uploadId, 0, part(file), OWNER + 1),
    ).rejects.toThrow(NotFoundException);
    await service.abortUpload(uploadId, OWNER + 1);
    await expect(staged()).resolves.toHaveLength(1);
    await expect(
      service.abortUpload('../../../etc/passwd', OWNER),
    ).rejects.toThrow(NotFoundException);

    await service.abortUpload(uploadId, OWNER);
    await expect(staged()).resolves.toEqual([]);
  });

  describe('limits', () => {
    it('refuses at the start a file over the size ceiling or the remaining quota', async () => {
      await expect(
        service.startUpload(512 * 1024 * 1024 + 1, OWNER),
      ).rejects.toThrow(PayloadTooLargeException);
      uploads.getDailyUploadSizeBytes.mockResolvedValue(quotaBytes - 10);
      await expect(service.startUpload(11, OWNER)).rejects.toThrow(
        PayloadTooLargeException,
      );
      await expect(staged()).resolves.toEqual([]);
    });

    it('counts the uploads still open against the quota, only for their owner', async () => {
      uploads.getDailyUploadSizeBytes.mockResolvedValue(quotaBytes - 100);
      await service.startUpload(60, OWNER);
      await expect(service.startUpload(60, OWNER)).rejects.toThrow(
        PayloadTooLargeException,
      );
      await expect(service.startUpload(60, OWNER + 1)).resolves.toBeDefined();
    });

    it('drops the file when the quota ran out before publishing', async () => {
      const { uploadId } = await service.startUpload(file.length, OWNER);
      await service.receivePart(uploadId, 0, part(file), OWNER);
      uploads.registerBlobUpload.mockRejectedValue(
        new PayloadTooLargeException(),
      );
      await expect(
        service.completeUpload(uploadId, sha512, OWNER),
      ).rejects.toThrow(PayloadTooLargeException);
      await expect(service.blobSize(sha512)).resolves.toBeNull();
      await expect(staged()).resolves.toEqual([]);
    });

    it('checks free disk space at the start, with the file counted, and on every part', async () => {
      const minimum = env.UPLOAD_MIN_FREE_SPACE_MB * 1024 * 1024;
      mockStatfs.mockResolvedValue({ bavail: minimum + 10, bsize: 1 });
      await expect(service.startUpload(11, OWNER)).rejects.toThrow(
        ServiceUnavailableException,
      );
      const { uploadId } = await service.startUpload(10, OWNER);
      mockStatfs.mockResolvedValue({ bavail: minimum - 1, bsize: 1 });
      await expect(
        service.receivePart(uploadId, 0, part(Buffer.alloc(10)), OWNER),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  it('sweeps abandoned staging files and leaves the ones in use', async () => {
    const tmp = join(dir, 'pack-blobs', 'tmp');
    await mkdir(tmp, { recursive: true });
    const { uploadId: old } = await service.startUpload(5, OWNER);
    const { uploadId: live } = await service.startUpload(5, OWNER);
    await writeFile(join(tmp, 'crashed.part'), 'x');
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await utimes(join(tmp, `${OWNER}-${old}.upload`), yesterday, yesterday);
    await utimes(join(tmp, 'crashed.part'), yesterday, yesterday);

    await service.sweepAbandonedUploads();
    await expect(staged()).resolves.toEqual([`${OWNER}-${live}.upload`]);
  });
});
