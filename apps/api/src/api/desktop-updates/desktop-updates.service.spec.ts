import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { createHash } from 'crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { Readable } from 'stream';
import { buffer } from 'stream/consumers';
import * as paths from '@/config/paths';
import { DesktopUpdatesService } from './desktop-updates.service';
import { DesktopReleasesRepository } from './repositories/desktop-releases.repository';
import { DesktopRelease } from '@/_db/schema/DesktopReleases';

describe('DesktopUpdatesService', () => {
  let service: DesktopUpdatesService;
  let repository: DesktopReleasesRepository;

  const mockRelease = (
    overrides?: Partial<DesktopRelease>,
  ): DesktopRelease => ({
    id: 1,
    version: '1.0.0',
    target: 'windows-x86_64',
    signature: 'test-sig',
    notes: 'Test release',
    artifactName: 'test.exe',
    artifactStorageId: null,
    artifactSha512: 'abc123',
    sizeBytes: 1000,
    published: true,
    publishedAt: new Date(),
    uploadedBy: 1,
    rolloutPercent: 100,
    paused: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DesktopUpdatesService,
        {
          provide: DesktopReleasesRepository,
          useValue: {
            listPublishedForTarget: jest.fn(),
            findById: jest.fn(),
            findByVersionTarget: jest.fn(),
            upsert: jest.fn(),
            remove: jest.fn(),
            setRolloutPercent: jest.fn(),
            setPaused: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<DesktopUpdatesService>(DesktopUpdatesService);
    repository = module.get<DesktopReleasesRepository>(
      DesktopReleasesRepository,
    );
  });

  describe('artifact generations', () => {
    const input = {
      version: '1.0.0',
      target: 'windows-x86_64',
      filename: 'test.exe',
      signature: 'signed-installer',
      notes: null,
    };
    const legacyBytes = Buffer.from('legacy');
    let root: string;
    let releaseDirectory: string;
    let generations: string;
    let current: DesktopRelease;

    const download = () => service.artifact(input.version, input.target);
    const publish = (bytes: string) =>
      service.publishArtifact(Readable.from([bytes]), input, 1);

    beforeEach(async () => {
      root = await mkdtemp(join(tmpdir(), 'boffmedia-desktop-test-'));
      jest
        .spyOn(paths, 'laboonPath')
        .mockImplementation((...segments) => join(root, ...segments));
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
      releaseDirectory = join(
        root,
        'desktop-releases',
        input.version,
        input.target,
      );
      generations = join(releaseDirectory, '.artifacts');
      await mkdir(releaseDirectory, { recursive: true });
      await writeFile(join(releaseDirectory, input.filename), legacyBytes);
      current = mockRelease({ sizeBytes: legacyBytes.length });
      jest
        .spyOn(repository, 'findByVersionTarget')
        .mockImplementation(async () => current);
    });

    afterEach(async () => {
      jest.restoreAllMocks();
      await rm(root, { recursive: true, force: true });
    });

    it('keeps published legacy bytes and metadata when persistence rejects a replacement', async () => {
      const error = new Error('synthetic database rejection');
      jest.spyOn(repository, 'upsert').mockRejectedValueOnce(error);

      await expect(publish('replacement')).rejects.toBe(error);

      expect(current.artifactStorageId).toBeNull();
      const artifact = await download();
      expect(artifact.filename).toBe(input.filename);
      expect(artifact.contentLength).toBe(legacyBytes.length);
      await expect(buffer(artifact.stream)).resolves.toEqual(legacyBytes);
    });

    it('keeps a generation if the database commits but loses its acknowledgement', async () => {
      const error = new Error('synthetic acknowledgement loss');
      jest.spyOn(repository, 'upsert').mockImplementationOnce(async (row) => {
        current = { ...current, ...row };
        throw error;
      });

      await expect(publish('committed')).rejects.toBe(error);

      expect(current.artifactStorageId).not.toBeNull();
      await expect(buffer((await download()).stream)).resolves.toEqual(
        Buffer.from('committed'),
      );
    });

    it('isolates overlapping uploads and returns each committed generation metadata', async () => {
      let notifyFirst!: () => void;
      let releaseFirst!: () => void;
      const firstReady = new Promise<void>((resolve) => {
        notifyFirst = resolve;
      });
      const firstCanCommit = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
      const upsert = jest
        .spyOn(repository, 'upsert')
        .mockImplementationOnce(async (row) => {
          notifyFirst();
          await firstCanCommit;
          current = { ...current, ...row };
          return current;
        })
        .mockImplementationOnce(async (row) => {
          current = { ...current, ...row };
          return current;
        });
      const first = publish('first');
      await Promise.race([first, firstReady]);

      try {
        await expect(buffer((await download()).stream)).resolves.toEqual(
          legacyBytes,
        );
        const second = await publish('second');
        const secondStream = (await download()).stream;
        releaseFirst();

        await expect(first).resolves.toMatchObject({
          artifactName: input.filename,
          artifactSha512: createHash('sha512').update('first').digest('hex'),
        });
        expect(second.artifactSha512).toBe(
          createHash('sha512').update('second').digest('hex'),
        );
        expect(upsert.mock.calls[0][0].artifactStorageId).not.toBe(
          upsert.mock.calls[1][0].artifactStorageId,
        );
        await expect(buffer(secondStream)).resolves.toEqual(
          Buffer.from('second'),
        );
        await expect(buffer((await download()).stream)).resolves.toEqual(
          Buffer.from('first'),
        );
      } finally {
        releaseFirst();
        await first;
      }
    });

    it('rejects missing generation bytes even when a same-size legacy file exists', async () => {
      current.artifactStorageId = 'f21dc026-2638-4efc-89ea-0773b2eea062';

      await expect(download()).rejects.toHaveProperty('status', 404);
    });

    it.each([
      ['empty', () => Readable.from([])],
      [
        'interrupted',
        () =>
          Readable.from(
            (function* () {
              yield 'partial';
              throw new Error('synthetic stream failure');
            })(),
          ),
      ],
    ])(
      'cleans the private generation after an %s upload',
      async (_reason, source) => {
        await expect(
          service.publishArtifact(source(), input, 1),
        ).rejects.toHaveProperty('status', 400);

        expect(repository.upsert).not.toHaveBeenCalled();
        await expect(readdir(generations)).resolves.toEqual([]);
        await expect(
          readFile(join(releaseDirectory, input.filename)),
        ).resolves.toEqual(legacyBytes);
      },
    );

    it('removes only the generation returned by the row deletion', async () => {
      jest.spyOn(repository, 'upsert').mockImplementation(async (row) => {
        current = { ...current, ...row };
        return current;
      });
      await publish('removed');
      const deleted = current;
      jest.spyOn(repository, 'remove').mockImplementationOnce(async () => {
        await publish('recreated');
        return deleted;
      });

      await service.remove(deleted.id);

      await expect(readdir(generations)).resolves.toEqual([
        current.artifactStorageId,
      ]);
      await expect(buffer((await download()).stream)).resolves.toEqual(
        Buffer.from('recreated'),
      );
      await expect(
        readFile(join(releaseDirectory, input.filename)),
      ).resolves.toEqual(legacyBytes);
    });
  });

  describe('feed with rollout and paused', () => {
    it('should not offer a paused release even if published and in rollout', async () => {
      const release = mockRelease({
        version: '2.0.0',
        paused: true,
        rolloutPercent: 100,
      });

      jest
        .spyOn(repository, 'listPublishedForTarget')
        .mockResolvedValue([release]);

      const result = await service.feed(
        'windows-x86_64',
        '1.0.0',
        'http://localhost:3000',
        { deviceId: 'device-001' },
      );

      expect(result).toBeNull();
    });

    it('should offer a release at 100% rollout to all clients', async () => {
      const release = mockRelease({
        version: '2.0.0',
        paused: false,
        rolloutPercent: 100,
      });

      jest
        .spyOn(repository, 'listPublishedForTarget')
        .mockResolvedValue([release]);

      const result = await service.feed(
        'windows-x86_64',
        '1.0.0',
        'http://localhost:3000',
        { deviceId: 'device-001' },
      );

      expect(result).not.toBeNull();
      expect(result?.version).toBe('2.0.0');
    });

    it('should offer a release at 0% rollout to no clients', async () => {
      const release = mockRelease({
        version: '2.0.0',
        paused: false,
        rolloutPercent: 0,
      });

      jest
        .spyOn(repository, 'listPublishedForTarget')
        .mockResolvedValue([release]);

      const result = await service.feed(
        'windows-x86_64',
        '1.0.0',
        'http://localhost:3000',
        { deviceId: 'device-001' },
      );

      expect(result).toBeNull();
    });

    it('should consistently assign the same device to the same rollout bucket', async () => {
      const release = mockRelease({
        version: '2.0.0',
        paused: false,
        rolloutPercent: 50,
      });

      jest
        .spyOn(repository, 'listPublishedForTarget')
        .mockResolvedValue([release]);

      // Same device ID should get the same answer on repeated calls
      const deviceId = 'stable-device-001';
      const result1 = await service.feed(
        'windows-x86_64',
        '1.0.0',
        'http://localhost:3000',
        { deviceId },
      );

      const result2 = await service.feed(
        'windows-x86_64',
        '1.0.0',
        'http://localhost:3000',
        { deviceId },
      );

      // Both should be the same (either both included or both excluded)
      if (result1 === null) {
        expect(result2).toBeNull();
      } else {
        expect(result2).not.toBeNull();
        expect(result2?.version).toBe(result1?.version);
      }
    });

    it('should split population evenly across rollout percentages', async () => {
      const release = mockRelease({
        version: '2.0.0',
        paused: false,
        rolloutPercent: 50,
      });

      jest
        .spyOn(repository, 'listPublishedForTarget')
        .mockResolvedValue([release]);

      // Test 100 different device IDs to verify ~50% get the release
      let includedCount = 0;
      for (let i = 0; i < 100; i++) {
        const result = await service.feed(
          'windows-x86_64',
          '1.0.0',
          'http://localhost:3000',
          { deviceId: `device-${i}` },
        );
        if (result !== null) {
          includedCount++;
        }
      }

      // With 100 devices and 50% rollout, we expect ~50 to be included.
      // Allow 10% variance to account for hash distribution
      expect(includedCount).toBeGreaterThanOrEqual(40);
      expect(includedCount).toBeLessThanOrEqual(60);
    });

    it('should handle clients without device ID (default include)', async () => {
      const release = mockRelease({
        version: '2.0.0',
        paused: false,
        rolloutPercent: 50,
      });

      jest
        .spyOn(repository, 'listPublishedForTarget')
        .mockResolvedValue([release]);

      // No clientId provided - should default to including the release
      const result = await service.feed(
        'windows-x86_64',
        '1.0.0',
        'http://localhost:3000',
        undefined,
      );

      expect(result).not.toBeNull();
      expect(result?.version).toBe('2.0.0');
    });

    it('should filter out both paused and out-of-rollout releases', async () => {
      const releases = [
        mockRelease({
          id: 1,
          version: '2.0.0',
          paused: true,
          rolloutPercent: 100,
        }),
        mockRelease({
          id: 2,
          version: '3.0.0',
          paused: false,
          rolloutPercent: 0,
        }),
        mockRelease({
          id: 3,
          version: '4.0.0',
          paused: false,
          rolloutPercent: 100,
        }),
      ];

      jest
        .spyOn(repository, 'listPublishedForTarget')
        .mockResolvedValue(releases);

      const result = await service.feed(
        'windows-x86_64',
        '1.0.0',
        'http://localhost:3000',
        { deviceId: 'device-001' },
      );

      // Should offer the newest eligible release (4.0.0)
      expect(result?.version).toBe('4.0.0');
    });
  });
});
