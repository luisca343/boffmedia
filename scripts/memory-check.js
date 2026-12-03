#!/usr/bin/env node

/**
 * Memory check before running heavy Node.js processes.
 * Verifies available memory before running heavy Node.js processes
 * Exits with code 1 if insufficient memory (prevents OOM crash)
 */

const { readFileSync } = require('node:fs');
const os = require('os');

const MIN_AVAILABLE_MB = 4096; // 4GB minimum required (eslint needs 2GB per process)
const WARN_AVAILABLE_MB = 5120; // 5GB warning threshold

function readLinuxMemoryInfo() {
  if (process.platform !== 'linux') return undefined;
  try {
    return readFileSync('/proc/meminfo', 'utf8');
  } catch {
    return undefined;
  }
}

const meminfo = readLinuxMemoryInfo();
const availableKb = meminfo?.match(/MemAvailable:\s+(\d+)\s+kB/)?.[1];
const available = availableKb
  ? Math.floor(Number(availableKb) / 1024)
  : Math.floor(os.freemem() / (1024 * 1024));
const swapTotal = meminfo?.match(/SwapTotal:\s+(\d+)\s+kB/)?.[1];
const swapFree = meminfo?.match(/SwapFree:\s+(\d+)\s+kB/)?.[1];
const totalMem = Math.floor(os.totalmem() / (1024 * 1024));

console.log(`Memory Status:`);
console.log(`  Total: ${totalMem}MB`);
console.log(`  Available: ${available}MB`);
if (swapTotal && swapFree) {
  console.log(`  Swap Used: ${Math.floor((Number(swapTotal) - Number(swapFree)) / 1024)}MB`);
}

if (available < MIN_AVAILABLE_MB) {
  console.error(`\n❌ INSUFFICIENT MEMORY: ${available}MB available, ${MIN_AVAILABLE_MB}MB required`);
  console.error(`\nTo free memory:`);
  console.error(`  1. Close unnecessary VSCode tabs/extensions`);
  console.error(`  2. Stop unused dev servers`);
  console.error(`  3. Run: wsl --shutdown (from Windows) and restart`);
  process.exit(1);
}

if (available < WARN_AVAILABLE_MB) {
  console.warn(`\n⚠️  LOW MEMORY WARNING: ${available}MB available`);
  console.warn(`   Consider freeing memory before continuing.`);
}

console.log(`\n✅ Sufficient memory available (${available}MB)`);
process.exit(0);
