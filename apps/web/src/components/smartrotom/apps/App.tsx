"use client"
import Image from "next/image"
import { useState, type ReactNode } from "react"
import { ASSET, staticAsset } from '@/lib/assets'
import { InternalLink } from "../../ui/navigation/Link"
import { RotomApp as SmartRotomApp } from "@boffmedia/shared"

/**
 * What a plate is doing in the grid. Every state of the drag has its own look so the
 * player can always tell what they are holding, where it came from and where it lands:
 * - `idle`: resting app. Black frame, orange on hover (the chrome's icon hover).
 * - `lifted`: the app under the pointer (DragOverlay). Orange frame, high drop.
 * - `origin`: the cell the lifted app came from. Dashed, art faded.
 * - `target`: an app the pointer is over, which a drop would swap. Orange, filled.
 * - `socket`: an empty cell, shown only while dragging. Dashed white.
 * - `socketOver`: the empty cell a drop would move the app into. Orange, filled.
 * - `ghost`: a placeholder while the dock loads. Faint, no shadow.
 */
export type PlateTone = "idle" | "lifted" | "origin" | "target" | "socket" | "socketOver" | "ghost"

// The SmartRotom slanted cut (top-left and bottom-right corners), in a 0–100 box.
const CUT = "16,0 100,0 100,84 84,100 0,100 0,16"

const TONE: Record<PlateTone, { shape: string; shadow: string; dash?: boolean }> = {
  idle: {
    shape: "fill-white/40 stroke-black/80 [stroke-width:2.5] group-hover:stroke-sr-accent group-focus-visible:stroke-sr-accent",
    shadow: "drop-shadow-[0_3px_0_rgba(0,0,0,0.35)]",
  },
  lifted: { shape: "fill-white/60 stroke-sr-accent [stroke-width:3]", shadow: "drop-shadow-[0_14px_0_rgba(0,0,0,0.22)]" },
  origin: { shape: "fill-white/10 stroke-white [stroke-width:2]", shadow: "", dash: true },
  target: { shape: "fill-sr-accent-soft stroke-sr-accent [stroke-width:3]", shadow: "drop-shadow-[0_3px_0_rgba(0,0,0,0.35)]" },
  socket: { shape: "fill-white/10 stroke-white/70 [stroke-width:2]", shadow: "", dash: true },
  socketOver: { shape: "fill-sr-accent-soft stroke-sr-accent [stroke-width:3]", shadow: "" },
  ghost: { shape: "fill-white/25 stroke-black/30 [stroke-width:2]", shadow: "" },
}

/**
 * The shared footing for every app icon. The art comes in three shapes (tiles, badges,
 * free-standing characters); one plate is what lines them up as a grid. Drawn as an SVG
 * so the cut corners keep a real (and dashable) outline, which clip-path would cut off.
 * No backdrop blur: 48 of them over a fixed wallpaper is expensive in the in-game webview.
 */
export function AppPlate({ tone = "idle", className = "", children }: { tone?: PlateTone; className?: string; children?: ReactNode }) {
  const t = TONE[tone]
  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className={`absolute inset-0 h-full w-full overflow-visible transition-[filter] duration-150 ${t.shadow}`}
      >
        <polygon
          points={CUT}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeDasharray={t.dash ? "7 5" : undefined}
          className={`transition-[fill,stroke] duration-150 ${t.shape}`}
        />
      </svg>
      {children}
    </div>
  )
}

interface AppIconProps {
  app: SmartRotomApp
  size?: "small" | "normal"
  withLink?: boolean
  /** Plate state while reordering; see {@link PlateTone}. */
  tone?: PlateTone
  /** Ref for the app link (AppSlot uses it as the dnd-kit keyboard activator). */
  linkRef?: React.Ref<HTMLAnchorElement>
  /** Extra aria wiring for the link (e.g. dnd-kit's instructions id). */
  linkAriaDescribedBy?: string
}

const LINK_FOCUS = "group flex flex-col items-center focus-visible:outline-none"

function AppIcon({ app, size, withLink = true, tone = "idle", linkRef, linkAriaDescribedBy }: AppIconProps) {
  const estilos = size === "small" ? "w-16 h-16 sm:w-20 sm:h-20" : "w-[var(--app-icon,9rem)] h-[var(--app-icon,9rem)]"
  const textSize = size === "small" ? "text-xs sm:text-sm" : "text-[length:var(--app-label,1.125rem)]"
  // A missing icon file degrades to a letter instead of a broken image.
  const [failed, setFailed] = useState(false)
  // The plate is there at once; the art fades in when it has loaded instead of popping.
  const [loaded, setLoaded] = useState(false)
  const faded = tone === "origin" ? "opacity-30 grayscale" : ""

  const icon = (
    <>
      <AppPlate tone={tone} className={estilos}>
        {failed ? (
          <span className={`relative text-[calc(var(--app-icon,9rem)*0.4)] font-bold leading-none text-ink text-shadow-border2 ${faded}`}>
            {app.name.charAt(0).toUpperCase()}
          </span>
        ) : (
          <Image
            src={app.url === "trabajos" || app.url === "alquileres"
              ? `/smartrotom/img/movilidad/${app.url}.svg`
              : staticAsset(ASSET.smartrotom.img, 'apps', `${app.url}.webp`)}
            alt={app.name}
            width={150}
            height={150}
            className={`relative h-[78%] w-[78%] object-contain transition-opacity duration-300 ease-out ${loaded ? "" : "opacity-0"} ${faded}`}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        )}
      </AppPlate>
      {/* The lifted copy carries no label: it would sit on top of the target's own. */}
      {tone !== "lifted" && <p
        className={`text-center ${textSize} mt-2 text-shadow-border2 ${
          tone === "origin" ? "text-ink/50" : "text-ink group-focus-visible:underline group-focus-visible:decoration-sr-accent group-focus-visible:decoration-[3px] group-focus-visible:underline-offset-4"
        }`}
      >
        {app.name}
      </p>}
    </>
  )

  return withLink && app.url ? (
    <InternalLink href={app.url} className={LINK_FOCUS} ref={linkRef} aria-describedby={linkAriaDescribedBy}>
      {icon}
    </InternalLink>
  ) : (
    <div className="group flex flex-col items-center">
      {icon}
    </div>
  )
}

export function App({ app, size = "normal", tone, linkRef, linkAriaDescribedBy }: AppIconProps) {
  return (
    <li className="flex flex-col items-center justify-center m-auto hover:cursor-pointer mb-2">
      <div key={app.id} className="flex flex-col items-center">
        <AppIcon app={app} size={size} tone={tone} withLink={true} linkRef={linkRef} linkAriaDescribedBy={linkAriaDescribedBy} />
      </div>
    </li>
  )
}
