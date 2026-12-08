import { ASSET, staticAsset } from "@/lib/assets";

/**
 * The Furret Today pictures, by ROLE. This is the one file to touch to swap art.
 *
 * - `logo`   the app icon (Furret around a globe, full disc). Next to the wordmark.
 * - `mascot` the 3D Furret standing (transparent). Cover art, Cartas, collector strip.
 * - `empty`  the sticker Furret under a globe (transparent). Empty, error, not-found.
 *
 * WHERE THE FILES LIVE: `ART_DIR` below is the only folder constant. Files are
 * served from `apps/web/public` + `ASSET.smartrotom.img` + `ART_DIR`. Move the
 * folder, change that one line.
 *
 * ADD AN IMAGE: drop the file in that folder and append an entry to the role's
 * list: `img(file, width, height, { alt, opaque })`. width/height are the file's
 * intrinsic pixels (the layout ratio, so nothing shifts while it loads). Keep the
 * default `alt: ""` when the image sits next to its own heading or wordmark
 * (decorative); give a short localized label at the spot instead (`alt` prop) if
 * the picture is the only thing saying who it is. Add `opaque: true` if the file
 * has no alpha (a solid background).
 *
 * WHICH ONE A SPOT SHOWS: `pickFurretArt(role, seed?)`. No seed = the first
 * image of the role. With a seed (any string: an article id, an issue number) the
 * pick is a stable hash of it, so the same seed always gets the same image on
 * server and client: no hydration mismatch, no flash. Spots pass it through
 * `<FurretMascot role="mascot" seed={article.id} />`.
 */
export type FurretRole = "logo" | "mascot" | "empty";

export type FurretImage = {
  /** Resolved URL. */
  src: string;
  /** Intrinsic pixels; only the ratio is used for layout. */
  width: number;
  height: number;
  alt: string;
  /**
   * Set for a file with an opaque background (no alpha). It is drawn as a round
   * inked badge, because a white square on the yellow panels looks like a bug and
   * blending turns the pink Furret orange. Leave off for transparent art.
   */
  opaque?: boolean;
};

/** Folder under `ASSET.smartrotom.img` that holds the Furret Today art. */
const ART_DIR = "apps";

const img = (
  file: string,
  width: number,
  height: number,
  extra: { alt?: string; opaque?: boolean } = {},
): FurretImage => ({
  src: staticAsset(ASSET.smartrotom.img, ART_DIR, file),
  width,
  height,
  alt: extra.alt ?? "",
  opaque: extra.opaque,
});

export const FURRET_ART: Record<FurretRole, readonly FurretImage[]> = {
  logo: [img("furrettoday.webp", 1024, 1024)],
  mascot: [img("furrettoday/furret2.png", 512, 512)],
  // default.webp is opaque white (RGB, no alpha): shown as a round badge.
  empty: [img("furrettoday/default.webp", 512, 512, { opaque: true })],
};

/** Stable, dependency-free string hash (FNV-1a, unsigned). */
function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function pickFurretArt(role: FurretRole, seed?: string): FurretImage {
  const list = FURRET_ART[role];
  if (seed === undefined || list.length === 1) return list[0];
  return list[hash(seed) % list.length];
}
