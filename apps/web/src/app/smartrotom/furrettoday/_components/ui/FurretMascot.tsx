import { type FurretRole, pickFurretArt } from "../../_utils/furretArt";

/**
 * Furret's picture. `role` chooses the art (logo, mascot, empty) from the list in
 * `_utils/furretArt.ts`; `size` is the rendered width and the height follows the
 * image's own ratio. Decorative by default (`alt=""`); pass `alt` where the
 * picture is the only thing saying who it is.
 *
 * Plain `<img>`, like the rest of the app: the files are static and already
 * sized, and the pick is deterministic so SSR and client agree.
 */
export function FurretMascot({
  role = "mascot",
  seed,
  size = 120,
  alt,
  className,
  style,
}: {
  role?: FurretRole;
  /** Picks among several images of the role, stably. Omit for the first. */
  seed?: string;
  size?: number;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const art = pickFurretArt(role, seed);
  const text = alt ?? art.alt;
  return (
    <img
      src={art.src}
      alt={text}
      aria-hidden={text === "" ? true : undefined}
      width={size}
      height={Math.round((size * art.height) / art.width)}
      draggable={false}
      decoding="async"
      className={`block max-w-full shrink-0 ${
        art.opaque ? "border-ft rounded-full border-ft-ink bg-white " : ""
      }${className ?? ""}`}
      style={style}
    />
  );
}
