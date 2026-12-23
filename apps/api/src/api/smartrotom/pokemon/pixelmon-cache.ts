import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import * as fs from 'node:fs/promises';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { publicPath } from '@/config/paths';
import { cacheRoot, overlay, customResources } from './pixelmon-paths';
import { PixelmonArchive, selectArchive, type Index } from './pixelmon-archive';

// The JAR alongside the custom packs is authoritative. SHA-256 identifies immutable cache entries.
type Build = { version: string; sha256: string };
const hash = (data: Buffer) => createHash('sha256').update(data).digest('hex');
const compare = new Intl.Collator('en', { numeric: true });
const jarName = /^Pixelmon-1\.21\.1-(\d+\.\d+\.\d+)-universal\.jar$/i;
const metadata = 'META-INF/neoforge.mods.toml';

async function digest(file: string) {
  const sha = createHash('sha256');
  for await (const chunk of createReadStream(file)) sha.update(chunk);
  return sha.digest('hex');
}
async function store(file: string, value: unknown) {
  const temp = file + '.' + randomUUID();
  await fs.writeFile(temp, JSON.stringify(value, null, 2), { flag: 'wx' });
  await fs.rename(temp, file);
}
async function read<T>(file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T;
  } catch (e: any) {
    if (e.code !== 'ENOENT') throw e;
  }
}
function safe(key: string) {
  if (
    !/^(assets|data)\//.test(key) ||
    /[\\:\0]/.test(key) ||
    key.split('/').some((s) => !s || s === '.' || s === '..' || /[. ]$/.test(s))
  ) {
    throw new Error('Invalid Pixelmon resource path: ' + key);
  }
  return key;
}
async function findJar(root: string) {
  const jars: { path: string; version: string }[] = [];
  const dir = join(root, 'smartrotom/packs');
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const file of entries) {
    const match = jarName.exec(file.name);
    if (match && file.isFile())
      jars.push({ path: join(dir, file.name), version: match[1] });
  }
  jars.sort((a, b) => compare.compare(b.version, a.version));
  if (!jars.length)
    throw new Error('Missing Pixelmon JAR in public/smartrotom/packs');
  if (jars[0].version === jars[1]?.version)
    throw new Error('Duplicate Pixelmon JAR for ' + jars[0].version);
  return jars[0];
}
function verifyVersion(jar: AdmZip, version: string) {
  const toml = jar.getEntry(metadata)?.getData().toString('utf8') ?? '';
  const pixelmon = toml
    .split('[[mods]]')
    .find((section) => /^\s*modId\s*=\s*"pixelmon"/m.test(section));
  if (
    !pixelmon ||
    /^\s*version\s*=\s*"([^"]+)"/m.exec(pixelmon)?.[1] !== version
  )
    throw new Error('Pixelmon version does not match NeoForge metadata');
}

async function buildIndex(input: Buffer, version: string, folder: string) {
  const jar = new AdmZip(input);
  verifyVersion(jar, version);
  const index: Index = {};

  const entries = jar
    .getEntries()
    .filter((e) => !e.isDirectory && /^(assets|data)\//.test(e.entryName));
  let total = 0;
  if (entries.length > 100000) throw new Error('Too many Pixelmon resources');
  for (const entry of entries) {
    const key = safe(entry.entryName);
    total += entry.header.size;
    if (total > 2 ** 31 || entry.header.size > 64 * 1024 ** 2 || index[key])
      throw new Error('Invalid or duplicate resource ' + key);
    const header = entry.header;
    header.loadLocalHeaderFromBinary(input);
    const offset = header.realDataOffset;
    if (
      header.encrypted ||
      ![0, 8].includes(header.method) ||
      offset + header.compressedSize > input.length ||
      header.compressedSize > 64 * 1024 ** 2
    )
      throw new Error('Unsupported Pixelmon entry ' + key);
    index[key] = {
      offset,
      length: header.compressedSize,
      size: header.size,
      crc: header.crc,
      method: header.method,
    };
  }
  for (const prefix of [
    'data/pixelmon/species/',
    'data/pixelmon/moves/',
    'data/pixelmon/spawning/',
    'assets/pixelmon/textures/pokemon/',
  ]) {
    if (!Object.keys(index).some((k) => k.startsWith(prefix)))
      throw new Error('Missing ' + prefix);
  }
  await store(join(folder, 'index.json'), index);
  return index;
}
async function prepare(
  file: string,
  build: Build,
  folder: string,
  active?: Build,
) {
  const existing = await read<Index>(join(folder, 'index.json'));
  if (existing) {
    if ((await digest(join(folder, 'source.jar'))) !== build.sha256)
      throw new Error('Damaged Pixelmon cache');
    // A cached archive might be reintroduced under a different filename.
    if (active?.sha256 !== build.sha256 || active.version !== build.version)
      verifyVersion(new AdmZip(join(folder, 'source.jar')), build.version);
    return existing;
  }
  if ((await fs.stat(file)).size > 1024 ** 3)
    throw new Error('Oversized Pixelmon JAR');
  const bytes = await fs.readFile(file);
  if (hash(bytes) !== build.sha256)
    throw new Error('Pixelmon JAR changed during import');
  const temp = await fs.mkdtemp(folder + '.tmp-');
  try {
    const index = await buildIndex(bytes, build.version, temp);
    await fs.writeFile(join(temp, 'source.jar'), bytes, { flag: 'wx' });
    await fs.rename(temp, folder);
    return index;
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}
async function diff(root: string, previous: Index, current: Index) {
  const keys = [
    ...new Set([...Object.keys(previous), ...Object.keys(current)]),
  ];
  const changed = keys.filter(
    (k) =>
      previous[k]?.crc !== current[k]?.crc ||
      previous[k]?.size !== current[k]?.size,
  );
  const conflicts: string[] = [];
  for (const key of changed) {
    const custom = join(
      root,
      key.startsWith('data/') ? overlay : customResources,
      safe(key),
    );
    if (
      await fs.stat(custom).then(
        (s) => s.isFile(),
        (e) => {
          if (e.code !== 'ENOENT') throw e;
          return false;
        },
      )
    )
      conflicts.push(key);
  }
  return {
    conflicts,
    added: changed.filter((k) => !previous[k]),
    removed: changed.filter((k) => !current[k]),
    updated: changed.filter((k) => previous[k] && current[k]),
  };
}
async function start(
  dir: string,
  build: Build,
  index: Index,
  load: () => Promise<void>,
) {
  const next = await PixelmonArchive.from(
    join(dir, 'source.jar'),
    index,
    build.version,
    build.sha256,
  );
  const old = selectArchive(next);
  try {
    await load();
  } catch (error) {
    selectArchive(old);
    await next.close();
    throw error;
  }
  await old?.close();
}

export async function initializePixelmon(
  load: () => Promise<void>,
  root = publicPath(),
  cache = cacheRoot(),
) {
  await fs.mkdir(cache, { recursive: true });
  const pointer = join(cache, 'active.json');
  const previous = await read<Build>(pointer);
  if (previous && !/^[a-f0-9]{64}$/.test(previous.sha256))
    throw new Error('Invalid Pixelmon cache pointer');
  const previousDir = previous && join(cache, previous.sha256);
  const previousIndex =
    previousDir && (await read<Index>(join(previousDir, 'index.json')));
  let candidate: Build | undefined;
  try {
    const jar = await findJar(root);
    candidate = { version: jar.version, sha256: await digest(jar.path) };
    if (compare.compare(jar.version, '9.4.3') < 0)
      throw new Error('Wingull requires Pixelmon 9.4.3 or later');
    const folder = join(cache, candidate.sha256);
    const index = await prepare(jar.path, candidate, folder, previous);
    if (candidate.sha256 !== previous?.sha256) {
      const changes = previousIndex
        ? await diff(root, previousIndex, index)
        : undefined;
      await store(join(cache, 'changes.json'), {
        previous,
        candidate,
        changes,
      });
    }
    await start(folder, candidate, index, load);
    if (candidate.sha256 !== previous?.sha256) await store(pointer, candidate);
    return { active: candidate, fallback: false };
  } catch (e) {
    const reason = String(e);
    await store(join(cache, 'rejected.json'), { candidate, reason, previous });
    if (
      !previous ||
      !previousDir ||
      !previousIndex ||
      (candidate?.sha256 === previous.sha256 &&
        candidate.version === previous.version)
    )
      throw e;
    if ((await digest(join(previousDir, 'source.jar'))) !== previous.sha256)
      throw new Error('Damaged Pixelmon backup');
    await start(previousDir, previous, previousIndex, load);
    return { active: previous, fallback: true, reason };
  }
}
