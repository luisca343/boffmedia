"use client"

import { useEffect, type ReactNode } from "react"
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme"
import { useSpriteManifestStore } from "@/stores/spriteManifestStore"
import { WigglypopQueryProvider } from "./_components/WigglypopQueryProvider"
import { WigglypopShell } from "./_components/WigglypopShell"
import { ToastHost } from "./_components/ui"

/**
 * Wigglypop's scope root. Every `wp-*` token is a CSS var
 * declared on `.wp-app`, so nothing inside the app resolves without it — and
 * anything portaled OUT of it (modals, toasts) has to re-apply it via `ThemedLayer`.
 *
 * Light and dark: `data-theme` follows the platform theme picker (`useRotomMode`), and
 * the dark token set lives on `.wp-app[data-theme="dark"]`. The same attribute is what
 * `ThemedLayer` re-applies on portaled dialogs.
 *
 * The height is pinned explicitly (viewport minus the 3rem Rotom nav) rather than
 * chained up through AppWrapper's flex tree — the feed is a `min-h-0` flex child,
 * and an unresolved height would collapse the grid. Same rooting as the PC and Taxi.
 */
export default function WigglypopLayout({ children }: { children: ReactNode }) {
  const fetchManifest = useSpriteManifestStore((s) => s.fetchManifest)
  const manifest = useSpriteManifestStore((s) => s.manifest)
  const mode = useRotomMode()

  // Every sprite on every card resolves through the manifest. Fetched once here
  // rather than by each of the sixty cards in the feed.
  useEffect(() => {
    if (!manifest) void fetchManifest()
  }, [manifest, fetchManifest])

  return (
    <WigglypopQueryProvider>
      <div data-theme={mode} className="wp-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden font-wp text-wp-ink">
        <WigglypopShell>{children}</WigglypopShell>
        <ToastHost />
      </div>
    </WigglypopQueryProvider>
  )
}
