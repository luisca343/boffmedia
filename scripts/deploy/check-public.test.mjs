import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { auditPublic } from './check-public.mjs';

function fixture(t, paths) {
  const dir = mkdtempSync(join(tmpdir(), 'public-audit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const path of paths) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), '');
  }
  return dir;
}

test('compares exact relative paths, including spaces, Unicode and case', (t) => {
  const local = fixture(t, ['fonts/Ñ 20/a.woff2', 'B.png', 'icons/a.png', 'b/a.png']);
  const report = auditPublic(local, 'test', '/mnt/public', () =>
    Buffer.from('./fonts/Ñ 20/a.woff2\0./b.png\0./icons/a.png\0./remote-only\0DONE\0'));
  assert.equal(report.localFiles, 4);
  assert.equal(report.deployedFiles, 4);
  assert.equal(report.missingCount, 2);
  assert.deepEqual(report.missing, ['B.png', 'b/a.png']);
});

test('distinguishes a complete match, an empty server and a failed inventory', (t) => {
  const local = fixture(t, ['one']);
  const check = (output) => auditPublic(local, 'test', '/mnt/public', () => Buffer.from(output));
  assert.deepEqual(check('./one\0DONE\0').missing, []);
  assert.deepEqual(check('DONE\0').missing, ['one']);
  assert.throws(() => check('./one\0'), /Incomplete/);
  assert.throws(() => check('Welcome!\n./one\0DONE\0'), /Unexpected/);
  assert.throws(() => auditPublic(local, 'test', '/mnt/public', () => {
    throw new Error('SSH connection lost');
  }), /SSH connection lost/);
});

test('rejects empty development trees and invalid SSH targets before connecting', (t) => {
  const local = fixture(t, []);
  assert.throws(() => auditPublic(local, 'test', '/mnt/public'), /No files/);
  assert.throws(() => auditPublic(local, '-V', '/mnt/public'), /BOFF_DEPLOY_HOST/);
  assert.throws(() => auditPublic(local, 'test', '/mnt/..'), /BOFF_PUBLIC_ROOT/);
});

test('runs the remote find command on a POSIX fixture', { skip: process.platform === 'win32' }, (t) => {
  const local = fixture(t, ['line\nbreak', 'linked']);
  const remote = join(fixture(t, ["user's dir/line\nbreak"]), "user's dir");
  symlinkSync('line\nbreak', join(remote, 'linked'));
  symlinkSync('linked', join(local, 'local-link'));
  const report = auditPublic(local, 'test', remote, (cmd, args) => {
    assert.equal(cmd, 'ssh');
    return execFileSync('sh', ['-c', args.at(-1)]);
  });
  assert.deepEqual(report.missing, ['linked']);
});
