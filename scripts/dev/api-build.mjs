// Launcher side of the transpile-only dev API: fills the transpile cache
// before a boot and keeps it current while files are saved. See
// api-transpile.cjs for why this replaces `nest start --watch`.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadConfig, transpile, readCache, writeCache } = require('./api-transpile.cjs');

const isRuntimeSource = (rel) => rel.endsWith('.ts') && !rel.endsWith('.spec.ts') && !rel.endsWith('.d.ts');

export function createApiBuilder({ apiDir }) {
  const config = loadConfig(apiDir);
  const { ts, compilerOptions, srcDir, cachePath, key } = config;
  let cache = readCache(cachePath, key);

  function emit(full, mtimeMs) {
    const out = transpile(ts, compilerOptions, fs.readFileSync(full, 'utf8'), full);
    if (out.errors) {
      delete cache.files[full];
      return out.errors;
    }
    cache.files[full] = { m: mtimeMs, c: out.code };
    return [];
  }

  function walk(dir, acc = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, acc);
      else if (isRuntimeSource(entry.name)) acc.push(full);
    }
    return acc;
  }

  /** Emits every file whose mtime moved since the cache was written. */
  function build() {
    const t0 = performance.now();
    const seen = new Set();
    const errors = [];
    let emitted = 0;
    for (const full of walk(srcDir)) {
      seen.add(full);
      const { mtimeMs } = fs.statSync(full);
      if (cache.files[full]?.m === mtimeMs) continue;
      errors.push(...emit(full, mtimeMs));
      emitted++;
    }
    for (const full of Object.keys(cache.files)) if (!seen.has(full)) delete cache.files[full];
    if (emitted || !fs.existsSync(cachePath)) writeCache(cachePath, cache);
    return { total: seen.size, emitted, errors, ms: Math.round(performance.now() - t0) };
  }

  /**
   * Native recursive watcher (no polling). `onBatch({ files, errors, ms })`
   * fires once per debounced burst of saves that changed runtime code;
   * spec files and non-TS files never trigger it.
   */
  function watch(onBatch, { debounceMs = 250 } = {}) {
    const pending = new Set();
    let timer;
    const flush = () => {
      const t0 = performance.now();
      const files = [];
      const errors = [];
      for (const full of pending) {
        let stat;
        try {
          stat = fs.statSync(full);
        } catch {
          if (cache.files[full]) {
            delete cache.files[full];
            files.push(full);
          }
          continue;
        }
        if (!stat.isFile() || cache.files[full]?.m === stat.mtimeMs) continue;
        errors.push(...emit(full, stat.mtimeMs));
        files.push(full);
      }
      pending.clear();
      if (!files.length) return;
      writeCache(cachePath, cache);
      onBatch({ files: files.map((f) => path.relative(apiDir, f)), errors, ms: Math.round(performance.now() - t0) });
    };
    const watcher = fs.watch(srcDir, { recursive: true }, (_event, filename) => {
      if (!filename || !isRuntimeSource(filename.toString())) return;
      pending.add(path.join(srcDir, filename.toString()));
      clearTimeout(timer);
      timer = setTimeout(flush, debounceMs);
    });
    return () => {
      clearTimeout(timer);
      watcher.close();
    };
  }

  /** Environment + node flags the API child needs to run from the cache. */
  function childSpec() {
    return {
      args: ['--enable-source-maps', '-r', require.resolve('./api-hook.cjs'), path.join(srcDir, 'main.ts')],
      env: {
        DEV_API_DIR: apiDir,
        DEV_API_ALIASES: JSON.stringify(config.aliases),
        DEV_API_CACHE: cachePath,
        DEV_API_CACHE_KEY: key,
      },
    };
  }

  return { build, watch, childSpec, tsVersion: ts.version };
}
