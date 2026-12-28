import { open } from 'node:fs/promises';
import { crc32 } from 'node:zlib';
import { promisify } from 'node:util';
import { inflateRaw } from 'node:zlib';

const inflate = promisify(inflateRaw);
export type Entry = {
  offset: number;
  length: number;
  size: number;
  crc: number;
  method: number;
};
export type Index = Record<string, Entry>;

// Only offsets live in memory. An open handle keeps a request on the same
// immutable JAR even while a replacement is being prepared.
export class PixelmonArchive {
  private constructor(
    private readonly file: Awaited<ReturnType<typeof open>>,
    readonly index: Index,
    readonly version: string,
    readonly sha256: string,
  ) {}
  static async from(
    file: string,
    index: Index,
    version: string,
    sha256: string,
  ) {
    return new PixelmonArchive(await open(file, 'r'), index, version, sha256);
  }
  close() {
    return this.file.close();
  }
  has(key: string) {
    return Object.prototype.hasOwnProperty.call(this.index, key);
  }
  files(dir: string): string[] {
    const prefix = dir.replaceAll('\\', '/') + '/';
    return Object.keys(this.index)
      .filter(
        (k) => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'),
      )
      .map((k) => k.slice(prefix.length))
      .sort();
  }
  async read(key: string) {
    if (!this.has(key)) throw new Error('Missing Pixelmon entry ' + key);
    const { offset, length, size, method, crc } = this.index[key];
    const raw = Buffer.alloc(length);
    for (let n = 0; n < length; ) {
      const { bytesRead } = await this.file.read(
        raw,
        n,
        length - n,
        offset + n,
      );
      if (!bytesRead) throw new Error('Incomplete Pixelmon entry ' + key);
      n += bytesRead;
    }
    const bytes =
      method === 0
        ? raw
        : await inflate(raw, { maxOutputLength: Math.max(1, size) });
    if (bytes.length !== size || crc32(bytes) !== crc)
      throw new Error('Invalid Pixelmon entry ' + key);
    return bytes;
  }
  async json(key: string) {
    return JSON.parse(
      (await this.read(key.replaceAll('\\', '/'))).toString('utf8'),
    );
  }
}
let selected: PixelmonArchive | undefined;
export function archive() {
  if (!selected) throw new Error('Pixelmon JAR is not initialized');
  return selected;
}
export function selectArchive(value?: PixelmonArchive) {
  const prior = selected;
  selected = value;
  return prior;
}
export function hasResource(key: string) {
  return selected?.has(key) ?? false;
}
