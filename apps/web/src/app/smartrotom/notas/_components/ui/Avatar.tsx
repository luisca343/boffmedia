import type { CSSProperties } from "react";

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
