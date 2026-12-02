"use client"
import Image from "next/image"
import { useState } from "react"
import { ASSET, staticAsset } from '@/lib/assets'
import { InternalLink } from "../../ui/navigation/Link"
import { RotomApp as SmartRotomApp } from "@boffmedia/shared"

interface AppIconProps {
  app: SmartRotomApp
  size?: "small" | "normal"
  withLink?: boolean
  /** Ref for the app link (AppSlot uses it as the dnd-kit keyboard activator). */
  linkRef?: React.Ref<HTMLAnchorElement>
  /** Extra aria wiring for the link (e.g. dnd-kit's instructions id). */
  linkAriaDescribedBy?: string
}

const LINK_FOCUS =
  "flex flex-col items-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"

function AppIcon({ app, size, withLink = true, linkRef, linkAriaDescribedBy }: AppIconProps) {
  const estilos = size === "small" ? "w-16 h-16 sm:w-20 sm:h-20" : "w-[var(--app-icon,9rem)] h-[var(--app-icon,9rem)]"
  const textSize = size === "small" ? "text-xs sm:text-sm" : "text-[length:var(--app-label,1.125rem)]"
  // A missing icon file degrades to a letter tile instead of a broken image.
  const [failed, setFailed] = useState(false)

  const icon = (
    <>
      <div className={estilos}>
        {failed ? (
          <div className="flex h-full w-full items-center justify-center rounded-3xl bg-white/25 text-4xl font-bold text-ink text-shadow-border2">
            {app.name.charAt(0).toUpperCase()}
          </div>
        ) : (
          <Image
            src={staticAsset(ASSET.smartrotom.img, 'apps', `${app.url}.webp`)}
            alt={app.name}
            width={150}
            height={150}
            className="w-full h-full"
            onError={() => setFailed(true)}
          />
        )}
      </div>
      <p className={`text-ink text-center ${textSize} mt-2 text-shadow-border2`}>
        {app.name}
      </p>
    </>
  )

  return withLink && app.url ? (
    <InternalLink href={app.url} className={LINK_FOCUS} ref={linkRef} aria-describedby={linkAriaDescribedBy}>
      {icon}
    </InternalLink>
  ) : (
    <div className="flex flex-col items-center">
      {icon}
    </div>
  )
}

export function App({ app, size = "normal", linkRef, linkAriaDescribedBy }: AppIconProps) {

  return (
    <li
      className={`flex flex-col items-center justify-center m-auto hover:cursor-pointer mb-2`}
    >
      <div key={app.id} className="flex flex-col items-center">
        <AppIcon app={app} size={size} withLink={true} linkRef={linkRef} linkAriaDescribedBy={linkAriaDescribedBy} />
      </div>
    </li>
  )
}