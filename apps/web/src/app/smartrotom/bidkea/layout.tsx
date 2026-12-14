"use client"

import { Suspense, type ReactNode } from "react"
import { signIn } from "next-auth/react"
import { useTranslations } from "next-intl"
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme"
import { AppQueryProvider } from "@/components/smartrotom/behavior/QueryProvider"
import { useToasts } from "@/components/smartrotom/behavior/toast"
import { BkIcon } from "./_components/BkIcon"
import { BottomBar } from "./_components/BottomBar"
import { CestaSheet } from "./_components/CestaSheet"
import { BTN, SM } from "./_components/classes"
import { PiecePanel } from "./_components/PiecePanel"
import { TopBar } from "./_components/TopBar"
import { useBidkeaAccount, useCatalogue } from "./_hooks/queries"
import { CestaProvider, useCesta } from "./_hooks/useCesta"
import { usePieceParam } from "./_hooks/usePieceParam"

/** The one toast on screen, off the platform bus every SmartRotom app shares. */
function ToastHost() {
  const items = useToasts()
  const last = items[items.length - 1]
  if (!last) return null
  return (
    <div
      key={last.id}
      role="status"
      className="absolute bottom-5 left-1/2 z-40 flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2 bg-bk-ink px-3.5 py-2.5 font-bold text-bk-paper bkq-narrow:bottom-[72px]"
    >
      {last.msg}
    </div>
  )
}

/** Signed out or unlinked: browsing works, buying needs a linked player. Offline is the shell's banner. */
function AccountBanner() {
  const t = useTranslations("bidkea.shell.banner")
  const { state } = useBidkeaAccount()
  if (state !== "signedOut" && state !== "unlinked") return null
  return (
    <div role="status" className="flex flex-none items-center gap-2.5 bg-bk-ink px-5 py-2 text-[13px] text-bk-paper bkq-short:px-3 bkq-short:py-1">
      <BkIcon name="warn" />
      <span className="flex-1">{state === "signedOut" ? t("signedOut") : t("unlinked")}</span>
      {state === "signedOut" ? (
        <button
          type="button"
          className={`${BTN} ${SM} !border-bk-paper !text-bk-paper hover:!bg-transparent hover:underline`}
          onClick={() => void signIn("boffmedia", { callbackUrl: window.location.href })}
        >
          {t("signIn")}
        </button>
      ) : null}
    </div>
  )
}

/**
 * Everything around a section: top bar, plywood stripe, account banner, the section's scroll area
 * with the piece panel beside it (full screen under 760, where the scroll area and the bottom bar
 * step aside), the bottom bar, the cesta sheet and the toast.
 */
function Shell({ children }: { children: ReactNode }) {
  const catalogue = useCatalogue()
  const cesta = useCesta()
  const { slug, piece, close } = usePieceParam(catalogue.data, { guard: true })
  const panelOpen = Boolean(slug && piece)

  return (
    <>
      <TopBar />
      <div className="bk-ply bkq-short:!h-1" />
      <AccountBanner />
      <div className="flex min-h-0 flex-1">
        <main
          className={`min-w-0 flex-1 overflow-y-auto px-6 pb-8 pt-5 bkq-narrow:px-3.5 bkq-narrow:pb-6 bkq-narrow:pt-3.5 bkq-short:px-3.5 bkq-short:pb-5 bkq-short:pt-3 ${
            panelOpen ? "bkq-narrow:hidden" : ""
          }`}
        >
          {children}
        </main>
        {piece ? <PiecePanel key={piece.slug} piece={piece} onClose={close} /> : null}
      </div>
      <BottomBar hidden={panelOpen} />
      {cesta.open ? <CestaSheet /> : null}
      <ToastHost />
    </>
  )
}

/**
 * Bidkea's scope root. Every `bk-*` token resolves off `.bk-app`, which is also the `bk` size
 * container the bkq-* variants read, so the browser and the Minecraft window lay out by the same
 * rules. `data-theme` comes from the platform picker. The height is pinned (viewport minus the
 * Rotom nav), not `h-full`: a size container needs a definite height (plan D14).
 */
export default function BidkeaLayout({ children }: { children: ReactNode }) {
  const mode = useRotomMode()
  return (
    <AppQueryProvider>
      <CestaProvider>
        <div
          className="bk-app flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-bk-bg font-bk text-[14px] font-medium leading-[1.35] text-bk-ink antialiased"
          data-theme={mode}
        >
          {/* useSearchParams (search, open piece) needs a boundary or `next build` fails. */}
          <Suspense fallback={null}>
            <Shell>{children}</Shell>
          </Suspense>
        </div>
      </CestaProvider>
    </AppQueryProvider>
  )
}
