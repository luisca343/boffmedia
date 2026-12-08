import { mkdtemp, readFile, readdir, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';

let mockRoot = '';
jest.mock('@/config/paths', () => ({
  uploadsPath: (...segments: string[]) => join(mockRoot, ...segments),
}));

import { FurretPhotoStorageService } from './furret-photo-storage.service';

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const WEBP = Buffer.concat([
  Buffer.from('RIFF', 'latin1'),
  Buffer.from([1, 0, 0, 0]),
  Buffer.from('WEBP', 'latin1'),
  Buffer.from('VP8 ', 'latin1'),
]);
const GIF = Buffer.from('GIF89a\u0001\u0000', 'latin1');
const SCRIPT = Buffer.from('<?php system($_GET["c"]); ?>', 'utf8');

describe('FurretPhotoStorageService', () => {
  let service: FurretPhotoStorageService;

  beforeEach(async () => {
    mockRoot = await mkdtemp(join(tmpdir(), 'furret-uploads-'));
    service = new FurretPhotoStorageService();
  });

  afterEach(async () => {
    await rm(mockRoot, { recursive: true, force: true });
  });

  describe('inspect()', () => {
    it('accepts jpg, png and webp whose bytes match the declared type', () => {
      expect(service.inspect({ buffer: JPG, mimetype: 'image/jpeg' })).toEqual({
        ok: true,
        extension: '.jpg',
      });
      expect(service.inspect({ buffer: PNG, mimetype: 'image/png' })).toEqual({
        ok: true,
        extension: '.png',
      });
      expect(service.inspect({ buffer: WEBP, mimetype: 'image/webp' })).toEqual(
        { ok: true, extension: '.webp' },
      );
    });

    it('rejects a gif even when its bytes are a real gif (SC-80)', () => {
      expect(service.inspect({ buffer: GIF, mimetype: 'image/gif' }).ok).toBe(
        false,
      );
      expect(service.inspect({ buffer: GIF, mimetype: 'image/png' }).ok).toBe(
        false,
      );
    });

    it('rejects a script renamed .png (SC-80)', () => {
      expect(
        service.inspect({ buffer: SCRIPT, mimetype: 'image/png' }).ok,
      ).toBe(false);
    });

    it('rejects bytes that contradict the declared type', () => {
      expect(service.inspect({ buffer: PNG, mimetype: 'image/jpeg' }).ok).toBe(
        false,
      );
    });

    it('rejects more than 8 MB and empty files (SC-80)', () => {
      const big = Buffer.concat([JPG, Buffer.alloc(8 * 1024 * 1024)]);
      expect(service.inspect({ buffer: big, mimetype: 'image/jpeg' }).ok).toBe(
        false,
      );
      expect(
        service.inspect({ buffer: Buffer.alloc(0), mimetype: 'image/png' }).ok,
      ).toBe(false);
    });
  });

  describe('save() / remove()', () => {
    it('writes <root>/furret/<id>.<ext> and returns the public path', async () => {
      const url = await service.save(12, '.jpg', JPG);
      expect(url).toBe('/uploads/furret/12.jpg');
      expect(await readFile(join(mockRoot, 'furret', '12.jpg'))).toEqual(JPG);
    });

    it('remove() deletes it and never throws when it is already gone', async () => {
      await service.save(12, '.png', PNG);
      await service.remove(12, '.png');
      expect(await readdir(join(mockRoot, 'furret'))).toEqual([]);
      await expect(service.remove(12, '.png')).resolves.toBeUndefined();
    });

    it('cannot be pointed outside the uploads root', async () => {
      await expect(
        service.save('../../escape' as unknown as number, '.jpg', JPG),
      ).rejects.toBeDefined();
      expect(await readdir(mockRoot)).not.toContain('escape.jpg');
    });
  });
});
