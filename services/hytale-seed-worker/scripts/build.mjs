import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, writeFile, copyFile, readdir } from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { values } = parseArgs({ options: { server: { type: "string" }, assets: { type: "string" }, "java-home": { type: "string" }, "source-revision": { type: "string" } } });
if (!values.server || !values.assets || !(values["java-home"] || process.env.JAVA_HOME)) {
  throw new Error("Usage: node scripts/build.mjs --server <HytaleServer.jar> --assets <Assets.zip> --java-home <JDK25> [--source-revision <commit>]");
}
const server = resolve(values.server), assets = resolve(values.assets);
const javaHome = values["java-home"] || process.env.JAVA_HOME;
const executable = (name) => join(javaHome, "bin", name + (process.platform === "win32" ? ".exe" : ""));
const javaInfo = spawnSync(executable('java'), ['-version'], { encoding: 'utf8' });
const javaVersion = `${javaInfo.stdout}${javaInfo.stderr}`.match(/version "([^"]+)"/)?.[1];
if (!javaVersion || !javaVersion.startsWith('25.')) throw new Error('Build and run this adapter with Java 25');
async function digest(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
const build = join(root, "build"), classes = join(build, "classes"), meta = join(build, "metadata");
await mkdir(classes, { recursive: true });
await mkdir(meta, { recursive: true });
execFileSync(executable("jar"), ["--extract", "--file", server, "--dir", meta, "META-INF/MANIFEST.MF"], { stdio: "inherit" });
const manifest = await readFile(join(meta, "META-INF/MANIFEST.MF"), "utf8");
const property = (name) => manifest.match(new RegExp(`^${name}: (.+)$`, "m"))?.[1].trim();
if (property("Implementation-Patchline") !== "release") throw new Error("Only stable release artifacts are supported by this adapter");
const source = join(root, "src/main/java/com/boffmedia/hytale/SeedViewerPlugin.java");
const sourceFiles = (await readdir(dirname(source))).filter((file) => file.endsWith('.java')).sort().map((file) => join(dirname(source), file));
console.log("Hashing the server and complete assets to pin this engine...");
const [serverHash, assetsHash, sourceHashes] = await Promise.all([digest(server), digest(assets), Promise.all(sourceFiles.map(digest))]);
const adapterHash = createHash('sha256').update(sourceHashes.join(':')).digest('hex');
const fingerprint = createHash("sha256").update(JSON.stringify({ serverHash, assetsHash, adapterHash, javaVersion, schema: 1, config: "Default" })).digest("hex");
const engine = {
  id: `hytale-${property("Implementation-Version")}-v1-${fingerprint.slice(0, 16)}`,
  gameVersion: property("Implementation-Version"), patchline: "release", provider: "Hytale", config: "Default",
  sourceRevision: values["source-revision"] || "unspecified", serverRevision: property("Implementation-Revision-Id") || "unspecified",
  serverHash, assetsHash, adapterHash, javaVersion, schema: 1,
};
execFileSync(executable("javac"), ["--release", "25", "--add-modules", "jdk.httpserver", "-encoding", "UTF-8", "-cp", server, "-d", classes, ...sourceFiles], { stdio: "inherit" });
await writeFile(join(classes, "engine.json"), JSON.stringify(engine, null, 2) + "\n");
await writeFile(join(classes, "manifest.json"), JSON.stringify({ Group: "Boffmedia", Name: "SeedViewer", Version: "1.0.0", Main: "com.boffmedia.hytale.SeedViewerPlugin", ServerVersion: `=${engine.gameVersion}`, Authors: [{ Name: "Boffmedia" }], Description: "Private generation adapter for the Boffmedia seed viewer" }, null, 2));
await mkdir(join(build, 'mods'), { recursive: true });
const output = join(build, 'mods', "BoffmediaSeedViewer.jar");
execFileSync(executable("jar"), ["--create", "--file", output, "-C", classes, "."], { stdio: "inherit" });
await writeFile(join(build, "engine.json"), JSON.stringify(engine, null, 2) + "\n");
// Retain the adapter for every fingerprint; rebuilding a new release never removes an old engine.
const archive = join(root, 'engines', engine.id);
await mkdir(join(archive, 'mods'), { recursive: true });
await copyFile(output, join(archive, 'mods', 'BoffmediaSeedViewer.jar'));
await writeFile(join(archive, 'engine.json'), JSON.stringify(engine, null, 2) + '\n');
console.log(`Built ${output}\nEngine: ${engine.id}\nRetained adapter: ${archive}`);
