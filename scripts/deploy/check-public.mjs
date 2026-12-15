import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));

function collectFiles(root, paths, prefix = '') {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const relative = prefix + entry.name;
    if (entry.isDirectory()) collectFiles(join(root, entry.name), paths, relative + '/');
    else if (entry.isFile()) paths.add(relative);
  }
}

export function auditPublic(localRoot, host, remoteRoot, run = execFileSync) {
  if (!host || /^-|\s/.test(host)) throw new Error('Invalid BOFF_DEPLOY_HOST');
  if (!posix.isAbsolute(remoteRoot) || posix.resolve(remoteRoot) === '/') {
    throw new Error('BOFF_PUBLIC_ROOT must be an absolute directory below /');
  }

  const missing = new Set();
  collectFiles(localRoot, missing);
  const localFiles = missing.size;
  if (!localFiles) throw new Error(`No files in ${localRoot}. Check the local public volume.`);

  // SSH passes its command to a remote shell. Keep the root a single literal argument.
  const quotedRoot = "'" + remoteRoot.replaceAll("'", "'\\''") + "'";
  const output = run('ssh', [
    '-T', '-C', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
    '-o', 'ConnectTimeout=10', '--', host,
    `cd ${quotedRoot} && find . -type f -print0 && printf 'DONE\\0'`,
  ], { maxBuffer: 128 * 1024 * 1024, timeout: 180_000, windowsHide: true });

  // NUL is unambiguous even for filenames with newlines. Reject partial output
  // or login banners instead of interpreting them as missing assets.
  const paths = new TextDecoder('utf-8', { fatal: true }).decode(output).split('\0');
  if (paths.pop() !== '' || paths.pop() !== 'DONE') throw new Error('Incomplete remote inventory');
  for (const path of paths) {
    if (!path.startsWith('./')) throw new Error('Unexpected SSH output in remote inventory');
    missing.delete(path.slice(2));
  }

  return {
    checkedAt: new Date().toISOString(),
    target: `${host}:${remoteRoot}`,
    localFiles,
    deployedFiles: paths.length,
    missingCount: missing.size,
    missing: [...missing].sort(),
  };
}

function main() {
  const host = process.env.BOFF_DEPLOY_HOST || 'boffmedia';
  const root = process.env.BOFF_PUBLIC_ROOT || '/mnt/public';
  console.log(`Checking public/ against ${host}:${root} (paths only)...`);
  const report = auditPublic(join(repo, 'public'), host, root);

  mkdirSync(join(repo, 'var'), { recursive: true });
  const file = join(repo, 'var', 'public-audit.json');
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(report, null, 2) + '\n');
  renameSync(temp, file);

  console.log(`${report.localFiles} local, ${report.deployedFiles} deployed, ${report.missingCount} missing.`);
  for (const path of report.missing.slice(0, 20)) console.log('  Missing:', JSON.stringify(path));
  if (report.missingCount > 20) console.log(`  ... and ${report.missingCount - 20} more`);
  console.log('Full report: var/public-audit.json');
  return report.missingCount ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error('Public audit failed. Report not updated.', error.message);
    process.exitCode = 2;
  }
}
