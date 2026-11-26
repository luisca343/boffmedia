import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { CLIENT_ENGINES } from './engines.generated';
import { KERNEL_LOADERS } from './kernel-loaders.generated';
import { loadEngineBytes } from './engine-source';

describe('retained engines', () => {
  it('preserves the exact executable kernel and data for every catalog entry', async () => {
    for (const engine of CLIENT_ENGINES) {
      const folder = new URL(`../worldgen/kernels/${engine.kernelHash}/`, import.meta.url);
      const hash = createHash('sha256');
      for (const name of (await readdir(folder)).filter(name => name.endsWith('.mjs')).sort()) {
        hash.update(name).update((await readFile(new URL(name, folder), 'utf8')).replace(/\r\n/g, '\n'));
      }
      expect(hash.digest('hex')).toBe(engine.kernelHash);
      expect(await loadEngineBytes(engine)).toHaveLength(engine.bytes);
      expect((await KERNEL_LOADERS[engine.kernelHash]()).HytaleEvaluator).toBeDefined();
    }
  });
});
