// Shared by the dev launcher (scripts/dev/api-build.mjs) and the require hook
// it preloads into the API (scripts/dev/api-hook.cjs).
//
// The dev API runs from TypeScript's OWN emitter (`ts.transpileModule`), not
// from SWC or esbuild, so the output keeps production's semantics: imports run
// in source order, CommonJS exports are plain properties (circular
// `forwardRef` imports keep working), and decorator metadata keeps tsc's
// `typeof X === "function" ? X : Object` guard. SWC broke all three when it
// was tried. What transpile-only cannot know is a type declared in ANOTHER
// file: an imported enum in decorator metadata becomes `Object`, not `String`.
// Runtime is unaffected, but the OpenAPI document can differ, so run
// `pnpm dev --typed` before `pnpm generate:shared`.
//
// Compiled code lives in ONE cache file, not one .js per module. On the
// Windows drive this repo sits on, writing 150 small files took 10.4 s against
// 0.1 s on the system NVMe. A per-file output folder is what made the first
// version of this runner take two minutes.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const v8 = require('v8');
const { createRequire } = require('module');

// Bump when the emit settings change, so every cached file is re-emitted.
const RUNNER_VERSION = 2;

// Only the options that change emitted JavaScript. The rest of tsconfig
// (paths, lib, types, strictness) only matters to the type checker, and
// passing it to transpileModule made it ~50% slower for no change in output.
const EMIT_KEYS = [
  'target',
  'experimentalDecorators',
  'emitDecoratorMetadata',
  'esModuleInterop',
  'allowSyntheticDefaultImports',
  'removeComments',
  'useDefineForClassFields',
  'importHelpers',
  'downlevelIteration',
  'jsx',
  'preserveConstEnums',
];

function cachePathFor(apiDir) {
  return path.join(apiDir, 'node_modules', '.cache', 'boffmedia-dev', 'api-transpile.bin');
}

function loadConfig(apiDir) {
  const ts = createRequire(path.join(apiDir, 'package.json'))('typescript');
  const tsconfigPath = path.join(apiDir, 'tsconfig.json');
  const raw = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
  if (raw.error) {
    throw new Error(ts.flattenDiagnosticMessageText(raw.error.messageText, '\n'));
  }
  const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, apiDir);
  const compilerOptions = {};
  for (const key of EMIT_KEYS) {
    if (parsed.options[key] !== undefined) compilerOptions[key] = parsed.options[key];
  }
  compilerOptions.module = ts.ModuleKind.CommonJS;
  compilerOptions.inlineSourceMap = true;

  const srcDir = path.join(apiDir, 'src');
  // tsconfig `paths` that point inside src/. `nest build` rewrites these at
  // compile time; the hook resolves them at require time instead. Paths that
  // leave src (@boffmedia/shared — types only) are left to Node.
  const aliases = [];
  for (const [pattern, targets] of Object.entries(parsed.options.paths || {})) {
    const target = path.resolve(parsed.options.baseUrl || apiDir, targets[0]);
    const rel = path.relative(srcDir, target);
    if (rel.startsWith('..') || path.isAbsolute(rel)) continue;
    const wildcard = pattern.endsWith('*');
    aliases.push({
      prefix: wildcard ? pattern.slice(0, -1) : pattern,
      target: wildcard ? target.replace(/\*$/, '') : target,
      wildcard,
    });
  }
  // Longest prefix first, so `@api/` wins over `@/`.
  aliases.sort((a, b) => b.prefix.length - a.prefix.length);

  const key = crypto
    .createHash('sha1')
    .update(`${RUNNER_VERSION}|${ts.version}|${JSON.stringify(compilerOptions)}`)
    .digest('hex');

  return { ts, compilerOptions, aliases, key, srcDir, cachePath: cachePathFor(apiDir) };
}

/** Returns `{ code }` or `{ errors: string[] }` (syntax errors only). */
function transpile(ts, compilerOptions, source, fileName) {
  const result = ts.transpileModule(source, {
    compilerOptions,
    fileName,
    reportDiagnostics: true,
  });
  const errors = (result.diagnostics || []).filter(
    (d) => d.category === ts.DiagnosticCategory.Error,
  );
  if (errors.length) {
    return {
      errors: errors.map((d) => {
        const pos = d.file
          ? d.file.getLineAndCharacterOfPosition(d.start || 0)
          : { line: 0, character: 0 };
        return `${fileName}:${pos.line + 1}:${pos.character + 1}  ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`;
      }),
    };
  }
  return { code: result.outputText };
}

function readCache(cachePath, key) {
  try {
    const cache = v8.deserialize(fs.readFileSync(cachePath));
    if (cache && cache.key === key) return cache;
  } catch {
    /* missing or from an older runner */
  }
  return { key, files: Object.create(null) };
}

function writeCache(cachePath, cache) {
  fs.mkdirSync(path.dirname(cachePath), { recursive: true });
  const tmp = `${cachePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, v8.serialize(cache));
  fs.renameSync(tmp, cachePath);
}

module.exports = { loadConfig, transpile, readCache, writeCache, cachePathFor };
