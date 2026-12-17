"use client"

import { useCallback, useMemo, useState, type ReactNode } from "react"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { useBoffSession } from "@/services/useBoffSession"
import { useGobOnline } from "../../_hooks/useGobOnline"
import { Button, Flash, OfflineBanner, Skeleton, Stamp } from "../boletin"
import { Masthead } from "./Masthead"
import { Palette, usePaletteHotkey } from "./Palette"
import { ShellProvider, type ShellApi } from "./ShellContext"
import { Sumario } from "./Sumario"

/**
 * The `.gb-app` root. It owns the box (full height, size container for the `gbq-*` variants) and
 * decides what goes inside: nothing is queried until the session says someone is signed in, so a
 * signed-out visitor sees the sign-in state and no request fires.
 */
export function BoletinShell({ children }: { children: ReactNode }) {
  const { status } = useBoffSession()
  return (
    <div className="gb-app gb-canvas gb-screen h-[100dvh]">
      {status === "authenticated" ? (
        <Shell>{children}</Shell>
      ) : status === "loading" ? (
        <main className="view">
          <Skeleton />
        </main>
      ) : (
        <SignedOut />
      )}
    </div>
  )
}

function SignedOut() {
  const t = useTranslations("boletin.states")
  return (
    <main className="view">
      <div className="page scroll">
        <div className="in" style={{ maxWidth: 560, paddingTop: 24 }}>
          <Stamp tone="neu" className="mb-[18px]">
            {t("signedOutKicker")}
          </Stamp>
          <h1 className="h1">{t("signedOutTitle")}</h1>
          <p className="lead mt-3">{t("signedOutBody")}</p>
          <Button tone="pri" className="mt-[18px]" onClick={() => void signIn("boffmedia", { callbackUrl: window.location.href })}>
            {t("signedOutCta")}
          </Button>
        </div>
      </div>
    </main>
  )
}

/** Masthead, Sumario, the page, the search palette, and the two hosts every screen shares: result flash and dialog. */
function Shell({ children }: { children: ReactNode }) {
  const t = useTranslations("boletin.shell")
  const { offline, retry } = useGobOnline()
  const [flash, setFlash] = useState<string | null>(null)
  const [dialog, setDialog] = useState<((close: () => void) => ReactNode) | null>(null)

  const [searching, setSearching] = useState(false)

  const closeDialog = useCallback(() => setDialog(null), [])
  const closeSearch = useCallback(() => setSearching(false), [])
  usePaletteHotkey(useCallback(() => setSearching((open) => !open), []))
  const api = useMemo<ShellApi>(
    () => ({
      flash: setFlash,
      // A function as state needs the wrapper, or React would call it as an updater.
      openDialog: (render) => setDialog(() => render),
      offline,
    }),
    [offline],
  )

  return (
    <ShellProvider value={api}>
      <a
        href="#gb-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:border focus:border-[var(--i)] focus:bg-[var(--p)] focus:px-3 focus:py-2"
      >
        {t("skipToContent")}
      </a>
      <Masthead onSearch={() => setSearching(true)} />
      <div className="rule2" />
      {offline && <OfflineBanner onRetry={retry} />}
      <div className="body">
        <Sumario />
        <main id="gb-main" tabIndex={-1} className="view">
          {children}
        </main>
      </div>
      {dialog?.(closeDialog)}
      <Palette open={searching} onClose={closeSearch} />
      {flash && <Flash message={flash} onClose={() => setFlash(null)} />}
    </ShellProvider>
  )
}
