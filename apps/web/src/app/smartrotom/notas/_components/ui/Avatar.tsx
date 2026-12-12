import { useState, type CSSProperties } from "react";
import { minecraftAvatarUrl } from "@boffmedia/asset-paths";

// A coloured initial disc — the single source of avatar truth for authors. The initial
// carries the meaning; colour is decoration (dark ink on the marker hues, white on others).
export function Avatar({
  name,
  color,
  size = 18,
  ring = "rgb(var(--nt-paper))",
  decorative = false,
  className = "",
}: {
  name: string;
  color: string;
  size?: number;
  ring?: string;
  /** The name is rendered next to it: hide the disc from assistive tech. */
  decorative?: boolean;
  className?: string;
}) {
  const style: CSSProperties = {
    width: size,
    height: size,
    background: color,
    borderColor: ring,
    fontSize: Math.max(11, size * 0.5),
  };
  return (
    <span
      className={`grid flex-none place-items-center rounded-full border-[1.5px] font-bold text-[#141B2D] ${className}`}
      style={style}
      title={decorative ? undefined : name}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
    >
      {(name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

// A player's real Minecraft head (the same render the rest of SmartRotom uses). When the head
// service is down the initial in a disc stands in, so a list never shows a broken image.
export function PlayerHead({
  uuid,
  name,
  size = 24,
  decorative = false,
  className = "",
}: {
  uuid: string | null | undefined;
  name: string;
  size?: number;
  /** The name is rendered next to it: hide the head from assistive tech. */
  decorative?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!uuid || failed) {
    return <Avatar name={name} color="rgb(var(--nt-mk))" size={size} decorative={decorative} className={className} />;
  }
  return (
    <img
      src={minecraftAvatarUrl(uuid)}
      alt={decorative ? "" : name}
      title={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
      className={`flex-none rounded-[5px] bg-nt-hover-strong object-cover [image-rendering:pixelated] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
