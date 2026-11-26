import { spawn, spawnSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { values } = parseArgs({ options: { server: { type: "string" }, assets: { type: "string" }, java: { type: "string" }, "run-dir": { type: "string" }, "engine-dir": { type: "string" } } });
if (!values.server || !values.assets || !process.env.HYTALE_SEED_TOKEN || process.env.HYTALE_SEED_TOKEN.length < 32) throw new Error("Supply --server, --assets and HYTALE_SEED_TOKEN (32+ characters)");
const engineDir = resolve(values['engine-dir'] || join(root, 'build'));
const engine = JSON.parse(await readFile(join(engineDir, "engine.json"), "utf8"));
const java = values.java || 'java';
const javaInfo = spawnSync(java, ['-version'], { encoding: 'utf8' });
const javaVersion = `${javaInfo.stdout}${javaInfo.stderr}`.match(/version "([^"]+)"/)?.[1];
if (javaVersion !== engine.javaVersion) throw new Error(`Engine requires Java ${engine.javaVersion}; got ${javaVersion || 'unavailable'}`);
async function digest(file) { const hash = createHash('sha256'); for await (const chunk of createReadStream(file)) hash.update(chunk); return hash.digest('hex'); }
const [serverHash, assetsHash] = await Promise.all([digest(resolve(values.server)), digest(resolve(values.assets))]);
if (serverHash !== engine.serverHash || assetsHash !== engine.assetsHash) throw new Error('Server/assets do not match this immutable engine. Build a separate engine for changed files.');
const cwd = resolve(values["run-dir"] || join(root, "run", engine.id));
await mkdir(cwd, { recursive: true });
// 0.7.2's bare-mode first-run permissions loader flushes an already closed writer.
// An existing empty permissions file avoids that upstream boot failure. Never replace a user's file.
await writeFile(join(cwd, "permissions.json"), "{}\n", { flag: "wx" }).catch((error) => { if (error.code !== "EEXIST") throw error; });
// 0.7.2 bare mode also fails its listener startup assertion. Use an authenticated,
// loopback-only ephemeral game listener; the dedicated plugin disables default-world creation.
const child = spawn(java, ["-Xmx4g", "-XX:ActiveProcessorCount=4", "--add-modules", "jdk.httpserver", "--enable-native-access=ALL-UNNAMED", "-jar", resolve(values.server), "--assets", resolve(values.assets), "--mods", join(engineDir, "mods"), "--bind", "127.0.0.1:0", "--auth-mode", "authenticated", "--disable-sentry", "--disable-file-watcher"], { cwd, stdio: "inherit", windowsHide: true, env: { ...process.env, HYTALE_SEED_WORKER: "1" } });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("error", (error) => { console.error(error.message); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
