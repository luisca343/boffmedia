import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { PackManifest } from "../../../packages/pack-schema/dist/esm/index.js";

const [destination] = process.argv.slice(2);
if (!destination) throw new Error("Indica un directorio nuevo para el pack de prueba.");

const root = resolve(destination);
await mkdir(root);
const blobs = join(root, "blobs");
await mkdir(blobs);

async function makeFile(path, text) {
  const data = Buffer.from(text + "\n", "utf8");
  const sha512 = createHash("sha512").update(data).digest("hex");
  await writeFile(join(blobs, sha512), data);
  return {
    path,
    sha512,
    fileSize: data.byteLength,
    env: { client: "required", server: "unsupported" },
    source: { kind: "override", blobSha512: sha512 },
  };
}

const shared = await makeFile("config/piloto/estable.txt", "contenido estable");
const removed = [
  await makeFile("config/piloto/retirado-intacto.txt", "retirar al actualizar"),
  await makeFile("config/piloto/retirado-editado.txt", "editar antes de actualizar"),
];
const added = await makeFile("config/piloto/nuevo.txt", "aparece en v2");
const initial = await makeFile("config/piloto/preferencias.txt", "valor inicial");

for (const [number, files] of [[1, [shared, ...removed]], [2, [shared, added]]]) {
  const manifest = PackManifest.parse({
    formatVersion: 1,
    pack: {
      id: "pk_piloto_sintetico",
      slug: "piloto-sintetico",
      name: "Piloto sintético",
      access: { kind: "public" },
    },
    version: {
      id: "v_piloto_" + number,
      name: "0.0." + number,
      createdAt: "2026-11-26T12:00:00Z",
      dependencies: { minecraft: "1.21.1" },
      files,
      initialFiles: [initial],
      ...(number === 2 ? { runtime: { memoryMib: 4096 } } : {}),
    },
  });
  await writeFile(join(root, "v" + number + ".json"), JSON.stringify(manifest, null, 2) + "\n");
}
