"use client"

import { useTranslations } from "next-intl"
import { Icon } from "./Icon"

/**
 * The official-account seal: shown only on an institution's house account (Gobierno, Liga
 * Boff). The server sets `isVerified` from the profile's `institution`, never from a role, so
 * no player carries it. The tooltip says what it means.
 */
export function Verified({ size = 15 }: { size?: number }) {
  const t = useTranslations("rooker")
  return (
    <span
      title={t("common.officialAccount")}
      className="relative inline-grid flex-none place-items-center text-rk-verified"
      style={{ width: size, height: size }}
    >
      <Icon name="verified" size={size} fill />
      {/* The tick is a second glyph laid over the seal, in the canvas colour — the
          seal is a solid fill, so a knocked-out tick has to be drawn, not cut. */}
      <Icon
        name="check"
        size={size * 0.5}
        stroke={3}
        className="absolute text-rk-bg"
      />
    </span>
  )
}
