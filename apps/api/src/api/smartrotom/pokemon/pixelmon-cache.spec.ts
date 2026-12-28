import { createHash } from 'node:crypto';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { archive, selectArchive } from './pixelmon-archive';
import { initializePixelmon } from './pixelmon-cache';
import { denyPixelmonJar, pixelmonAssets } from './pixelmon-assets';
import { overlay } from './pixelmon-paths';

const key = 'data/pixelmon/species/001_test.json';
const sprite =
  'assets/pixelmon/textures/pokemon/001_test/all/base/none/sprite.png';
let root: string;
let cache: string;
async function fixture(version = '9.4.3', content = 'original') {
  const zip = new AdmZip();
  zip.addFile(
    'META-INF/neoforge.mods.toml',
    Buffer.from('[[mods]]\nmodId="pixelmon"\nversion="' + version + '"\n'),
  );
  zip.addFile(key, Buffer.from(JSON.stringify({ name: content })));
  zip.addFile('data/pixelmon/moves/test.json', Buffer.from('{}'));
  zip.addFile('data/pixelmon/spawning/standard/test.json', Buffer.from('{}'));
  zip.addFile(sprite, Buffer.from('image'));
  const bytes = zip.toBuffer();
  const dir = join(root, 'smartrotom/packs');
  await fs.mkdir(dir, { recursive: true });
  const file = join(dir, 'Pixelmon-1.21.1-' + version + '-universal.jar');
  await fs.writeFile(file, bytes);
  return {
    version,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    file,
  };
}

beforeEach(async () => {
  root = await fs.mkdtemp(join(tmpdir(), 'wingull-pixelmon-'));
  cache = join(root, 'private');
});
afterEach(async () => {
  await selectArchive()?.close();
  await fs.rm(root, { recursive: true, force: true });
});

it('reads from the archive and reuses the index without an unpacked tree', async () => {
  const build = await fixture();
  const load = async () => {
    expect(await archive().json(key)).toEqual({ name: 'original' });
    expect(archive().files('data/pixelmon/species')).toEqual(['001_test.json']);
  };
  await initializePixelmon(load, root, cache);
  const dir = join(cache, build.sha256);
  const time = (await fs.stat(join(dir, 'index.json'))).mtimeMs;
  await initializePixelmon(load, root, cache);
  expect((await fs.stat(join(dir, 'index.json'))).mtimeMs).toBe(time);
  expect((await fs.readdir(dir)).sort()).toEqual(['index.json', 'source.jar']);
  expect(
    createHash('sha256')
      .update(await fs.readFile(build.file))
      .digest('hex'),
  ).toBe(build.sha256);
});

it('ignores a stale JAR in public and selects the file alongside the packs', async () => {
  const build = await fixture();
  await fs.copyFile(
    build.file,
    join(root, 'Pixelmon-1.21.1-9.9.9-universal.jar'),
  );
  const result = await initializePixelmon(async () => {}, root, cache);
  expect(result.fallback).toBe(false);
  expect(archive().sha256).toBe(build.sha256);
});

it('keeps the previous archive if the JAR is incomplete, missing or rejected by the loader', async () => {
  const build = await fixture();
  const load = async () => {};
  await initializePixelmon(load, root, cache);
  await fs.writeFile(build.file, 'incomplete');
  expect((await initializePixelmon(load, root, cache)).fallback).toBe(true);
  await fs.unlink(build.file);
  expect((await initializePixelmon(load, root, cache)).fallback).toBe(true);
  await fixture('9.4.4', 'bad');
  const check = async () => {
    if ((await archive().json(key)).name === 'bad')
      throw new Error('incompatible');
  };
  const result = await initializePixelmon(check, root, cache);
  expect(result.active.sha256).toBe(build.sha256);
  expect((await archive().json(key)).name).toBe('original');
});

it('selects the newest compatible JAR automatically and reports overlay collisions', async () => {
  const build = await fixture();
  const load = async () => {};
  await initializePixelmon(load, root, cache);
  await fixture('9.4.9', 'intermediate');
  const update = await fixture('9.4.10', 'new');
  await fs.mkdir(join(root, overlay, 'data/pixelmon/species'), {
    recursive: true,
  });
  await fs.writeFile(join(root, overlay, key), '{}');
  const result = await initializePixelmon(load, root, cache);
  expect(result.fallback).toBe(false);
  expect(result.active.sha256).toBe(update.sha256);
  expect((await archive().json(key)).name).toBe('new');
  const report = JSON.parse(
    await fs.readFile(join(cache, 'changes.json'), 'utf8'),
  );
  expect(report.previous.sha256).toBe(build.sha256);
  expect(report.changes.conflicts).toContain(key);
  expect(
    JSON.parse(await fs.readFile(join(cache, 'active.json'), 'utf8')),
  ).toEqual(result.active);
});

it('accepts a replacement with the same version and a new digest', async () => {
  const build = await fixture();
  const load = async () => {};
  await initializePixelmon(load, root, cache);
  const replacement = await fixture(build.version, 'repacked');
  const result = await initializePixelmon(load, root, cache);
  expect(result.active.sha256).not.toBe(build.sha256);
  expect(result.active.sha256).toBe(replacement.sha256);
  expect((await archive().json(key)).name).toBe('repacked');
});

it('rejects a renamed cached JAR and recovers the last valid one', async () => {
  const build = await fixture();
  const load = async () => {};
  await initializePixelmon(load, root, cache);
  const newer = await fixture('9.4.4', 'new');
  await initializePixelmon(load, root, cache);
  await fs.copyFile(build.file, newer.file);
  const result = await initializePixelmon(load, root, cache);
  expect(result.fallback).toBe(true);
  expect(result.active.sha256).toBe(newer.sha256);
  expect(archive().version).toBe('9.4.4');
});

it('accepts a newer version on a clean installation without a preconfigured hash', async () => {
  const build = await fixture('9.5.0');
  const result = await initializePixelmon(async () => {}, root, cache);
  expect(result.active.sha256).toBe(build.sha256);
  expect(result.fallback).toBe(false);
});

it('does not activate an invalid first installation', async () => {
  const build = await fixture();
  await fs.writeFile(build.file, 'invalid');
  await expect(
    initializePixelmon(async () => {}, root, cache),
  ).rejects.toThrow();
  await expect(fs.stat(join(cache, 'active.json'))).rejects.toMatchObject({
    code: 'ENOENT',
  });
});

it('rejects versions older than the Wingull baseline', async () => {
  await fixture('9.3.16');
  await expect(initializePixelmon(async () => {}, root, cache)).rejects.toThrow(
    '9.4.3',
  );
});

it('restricts HTTP reads to sprites', async () => {
  await fixture();
  await initializePixelmon(async () => {}, root, cache);
  const res: any = {
    set: jest.fn().mockReturnThis(),
    type: jest.fn().mockReturnThis(),
    send: jest.fn(),
    sendStatus: jest.fn(),
  };
  for (const route of [
    '/packs/Pixelmon.jar',
    '/packs/Pixelmon%2eJAR',
    '/packs/pixelmon/' + key,
  ]) {
    await pixelmonAssets({ path: route, method: 'GET' } as any, res, jest.fn());
    expect(res.sendStatus).toHaveBeenLastCalledWith(404);
  }
  await pixelmonAssets(
    { path: '/packs/pixelmon/' + sprite, method: 'GET' } as any,
    res,
    jest.fn(),
  );
  expect(res.send).toHaveBeenCalledWith(Buffer.from('image'));
});

it('keeps the mod out of the public folder', () => {
  const folder = '/smartrotom/packs/';
  const jar = 'Pixelmon-1.21.1-9.4.3-universal.jar';
  for (const path of [
    folder + jar,
    folder + jar.toUpperCase(),
    folder + 'pixelmon%2D9.jar',
    '/smartrotom//packs/' + jar + '/',
  ]) {
    const res: any = { sendStatus: jest.fn() };
    const next = jest.fn();
    void denyPixelmonJar({ path } as any, res, next);
    expect(res.sendStatus).toHaveBeenCalledWith(404);
    expect(next).not.toHaveBeenCalled();
  }
  const next = jest.fn();
  void denyPixelmonJar(
    { path: folder + 'resourcepack/pack.png' } as any,
    {} as any,
    next,
  );
  expect(next).toHaveBeenCalled();
});
