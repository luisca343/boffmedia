// Preloaded (`node -r`) into the dev API by scripts/dev/dev.mjs.
//
// 1. Resolves tsconfig path aliases (`@/x`, `@api/x`, `@repositories/x`) to
//    files under apps/api/src.
// 2. Runs `.ts` files from the transpile cache the launcher just filled
//    (see api-transpile.cjs). A file missing from the cache, or edited since,
//    is transpiled here on the spot, so a stale cache is slow, never wrong.
'use strict';

const fs = require('fs');
const Module = require('module');
const path = require('path');
const { loadConfig, transpile, readCache } = require('./api-transpile.cjs');

const apiDir = process.env.DEV_API_DIR || process.cwd();
const aliases = JSON.parse(process.env.DEV_API_ALIASES || '[]');
const cachePath = process.env.DEV_API_CACHE;
const cacheKey = process.env.DEV_API_CACHE_KEY;

const cache = cachePath && cacheKey ? readCache(cachePath, cacheKey) : { files: {} };

let config; // loaded lazily: typescript itself takes seconds to require
let misses = 0;

const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  for (const a of aliases) {
    if (a.wildcard ? request.startsWith(a.prefix) : request === a.prefix) {
      const mapped = a.wildcard
        ? path.join(a.target, request.slice(a.prefix.length))
        : a.target;
      return resolve.call(this, mapped, parent, ...rest);
    }
  }
  return resolve.call(this, request, parent, ...rest);
};

require.extensions['.ts'] = function (module, filename) {
  const entry = cache.files[filename];
  if (entry && entry.m === fs.statSync(filename).mtimeMs) {
    module._compile(entry.c, filename);
    return;
  }
  misses++;
  config = config || loadConfig(apiDir);
  const out = transpile(config.ts, config.compilerOptions, fs.readFileSync(filename, 'utf8'), filename);
  if (out.errors) throw new SyntaxError(out.errors.join('\n'));
  module._compile(out.code, filename);
};

process.once('beforeExit', () => {
  if (misses) process.stderr.write(`[dev] ${misses} file(s) transpiled outside the cache\n`);
});
