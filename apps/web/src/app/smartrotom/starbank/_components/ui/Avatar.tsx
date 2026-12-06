"use client";
import * as React from "react";
import { accountImageUrl, AVATAR_FALLBACK, accountColor, initials } from "../../_utils/account";
import type { SBAccount } from "../../_types";

interface AvatarProps {
  name?: string;
  src?: string;
  initials?: string;
  color?: string;
  size?: number;
  square?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onError?: () => void;
}

// Initials sit on a data colour (account palette or a caller's hex). Pick the ink that reads
// best — white or the app's navy — and, when neither reaches 4.6:1, deepen the fill until
// white does. Non-hex colours are left as given.
const NAVY: [number, number, number] = [12, 24, 48];
function lum([r, g, b]: number[]) {
  const f = (v: number) => ((v /= 255), v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
function monogramColors(color: string): { bg: string; fg: string } {
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) return { bg: color, fg: "#fff" };
  const rgb = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  const white = [255, 255, 255];
  if (ratio(rgb, white) >= 4.6) return { bg: color, fg: "#fff" };
  if (ratio(rgb, NAVY) >= 4.6) return { bg: color, fg: `rgb(${NAVY.join(" ")})` };
  for (let k = 0.04; k < 1; k += 0.04) {
    const deep = rgb.map((v) => Math.round(v * (1 - k)));
    if (ratio(deep, white) >= 4.6) return { bg: `rgb(${deep.join(" ")})`, fg: "#fff" };
  }
  return { bg: color, fg: "#fff" };
}

/** Presentational avatar — image (pixelated) or initials monogram. */
export function Avatar({ name, src, initials: ini, color, size = 36, square = false, className = "", style, onError }: AvatarProps) {
  const radius = square ? 8 : 999;
  if (src) {
    return (
      <span
        className={"inline-block shrink-0 overflow-hidden " + className}
        style={{ width: size, height: size, borderRadius: radius, background: color || "#dbeafe", ...style }}
      >
        <img
          src={src}
          alt={name || ""}
          width={size}
          height={size}
          onError={onError}
          className="block h-full w-full object-cover [image-rendering:pixelated]"
        />
      </span>
    );
  }
  const label = ini || (name ? name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() : "?");
  const mono = monogramColors(color || "#93c5fd");
  return (
    <span
      className={"inline-grid shrink-0 place-items-center font-bold " + className}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: mono.bg,
        color: mono.fg,
        fontSize: Math.max(11, size * 0.36),
        letterSpacing: "-0.02em",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,.16)",
        ...style,
      }}
    >
      {label}
    </span>
  );
}

/** Resolves the real image URL and degrades: SECONDARY → initials, MAIN → fallback head. */
export function EntityAvatar({ type, name, image, size = 36, square = false, id }: { type?: string; name?: string; image?: string; size?: number; square?: boolean; id?: number | string }) {
  const [errored, setErrored] = React.useState(false);
  const url = accountImageUrl(type, name, image);
  React.useEffect(() => setErrored(false), [url]);

  if (errored) {
    if (type === "SECONDARY") {
      return <Avatar initials={initials(name)} color={accountColor(id ?? name ?? "")} size={size} square={square} />;
    }
    return <Avatar src={AVATAR_FALLBACK} name={name} size={size} square={square} />;
  }
  return <Avatar src={url} name={name} size={size} square={square} onError={() => setErrored(true)} />;
}

export function AccountAvatar({ account, size = 36, square = false }: { account?: SBAccount; size?: number; square?: boolean }) {
  if (!account) return null;
  return <EntityAvatar type={account.type} name={account.name} image={account.image} id={account.id} size={size} square={square} />;
}

export function ContactAvatar({ name, type, image, id, size = 36 }: { name?: string; type?: string; image?: string; id?: number | string; size?: number }) {
  return <EntityAvatar type={type} name={name} image={image} id={id} size={size} />;
}
