import type { HandJar, HandMod } from "./types";

// Mods changed by hand in the `mods/` folder of an own pack. Rust compares the
// folder with the manifest (install/hand_mods.rs); what lives here is the part
// the renderer owns: which jars the player asked to keep out of the pack, and
// how a difference reads.

/** Fired after any of the differences is settled, so every open list re-reads. */
export const HAND_MODS_CHANGED = "boffmedia:hand-mods-changed";

function keptKey(slug: string): string {
  return "desktop:hand-mods-kept:" + encodeURIComponent(slug);
}

function keptHashes(slug: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(keptKey(slug)) ?? "[]");
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** Remember that a jar is the player's own and does not go in the pack. Keyed
 *  by its bytes: another build of the same file is a new question. */
export function keepOutOfPack(slug: string, sha512: string) {
  const kept = keptHashes(slug);
  if (kept.includes(sha512)) return;
  localStorage.setItem(keptKey(slug), JSON.stringify([...kept, sha512]));
}

/** The differences still to be settled. Only a jar the pack knows nothing about
 *  can be kept out; the rest change what the next launch does to the folder. */
export function pendingHandMods(slug: string, items: HandMod[]): HandMod[] {
  const kept = new Set(keptHashes(slug));
  return items.filter((item) => !(item.kind === "added" && item.file && kept.has(item.file.sha512)));
}

export function handModKey(item: HandMod): string {
  return [item.kind, item.file?.path, item.file?.sha512, item.pack?.path].join("|");
}

export function jarFileName(jar: HandJar): string {
  return jar.path.split("/").pop() ?? jar.path;
}

/** The mod's name, and what tells its two files apart: the version when both
 *  declare a different one, the file name otherwise (two builds of one version). */
export function handModLabels(item: HandMod): { name: string; folder: string; pack: string } {
  const { file, pack } = item;
  const byVersion = !!file?.version && !!pack?.version && file.version !== pack.version;
  const label = (jar: HandJar | null) =>
    !jar ? "" : byVersion && jar.version ? jar.version : jarFileName(jar);
  const known = file ?? pack;
  return {
    name: file?.name ?? pack?.name ?? (known ? jarFileName(known) : ""),
    folder: label(file),
    pack: label(pack),
  };
}
