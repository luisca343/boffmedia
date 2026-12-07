// Preflight checks shared by `pnpm dev` (dev.mjs) and `pnpm prod:local`
// (prod-local.mjs).
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { createRequire } from 'node:module';
import { c } from './ui.mjs';
import { isPortFree, killTree, portOwner } from './proc.mjs';

export async function ask(question) {
  if (!process.stdin.isTTY) return false;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((r) => rl.question(question, r));
  rl.close();
  return /^(y|s|)$/i.test(answer.trim());
}

/**
 * Parses an env file with the API's own dotenv, so what the launcher sees is
 * what the app will. Returns {} when the file is missing.
 */
export function readEnvFile(apiDir, file) {
  try {
    const dotenv = createRequire(path.join(apiDir, 'package.json'))('dotenv');
    return dotenv.parse(fs.readFileSync(file));
  } catch {
    return {};
  }
}

export function checkNode(say) {
  const [major, minor] = process.versions.node.split('.').map(Number);
  const ok = major > 22 || (major === 22 && minor >= 12);
  say(`${ok ? c.green('✔') : c.red('✖')} Node ${process.versions.node}${ok ? '' : c.red('  (package.json requires >= 22.12)')}`);
  return ok;
}

/**
 * Each `[port, label]` must be bindable. A held port is almost always a dev
 * server left over from an earlier run, so the owner is named and, after a
 * yes (or with `kill: true`), its whole process tree is ended.
 * Returns the ports that are still busy.
 */
export async function checkPorts(ports, { say, kill = false, describeOwner }) {
  const busy = [];
  for (const [port, label] of ports) {
    if (await isPortFree(port)) {
      say(`${c.green('✔')} port ${port} free ${c.gray(`(${label})`)}`);
      continue;
    }
    const owner = portOwner(port);
    const who = describeOwner?.(port, owner) ?? (owner ? `${owner.name} (PID ${owner.pid})` : 'an unknown process');
    say(`${c.yellow('!')} port ${port} ${c.gray(`(${label})`)} is held by ${c.bold(who)} — probably left over from an earlier run`);
    const yes = owner && (kill || (await ask(`        ${c.bold('Kill it?')} ${c.dim('[Y/n]')} `)));
    if (yes) {
      await killTree(owner.pid);
      for (let i = 0; i < 20 && !(await isPortFree(port)); i++) await new Promise((r) => setTimeout(r, 150));
    }
    if (await isPortFree(port)) say(`${c.green('✔')} port ${port} freed`);
    else busy.push(`port ${port}`);
  }
  return busy;
}
