"use client"

import { useTranslations } from "next-intl"
import { useFollows, useHistory } from "@/components/smartrotom/behavior/media/libraryQueries"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { ContinueRail } from "../../_components/ContinueRail"
import { Button, SignInPrompt, StatePanel } from "../../_components/ui"
import { useSaved } from "../../_hooks/queries"
import { MEWTUBE_BASE } from "../../_utils/youtube"
import { FollowingSection } from "./FollowingSection"
import { HistorySection } from "./HistorySection"
import { LibraryTabs, type LibraryTab } from "./LibraryTabs"
import { SavedSection } from "./SavedSection"

/** The player's whole library is empty: every list answered and none holds anything. */
function useLibraryEmpty(): boolean {
  const { kind } = useMediaIdentity()
  const history = useHistory("youtube")
  const later = useSaved("later")
  const liked = useSaved("liked")
  const follows = useFollows("youtube")
  if (kind !== "player") return false
  const answered = history.isSuccess && later.isSuccess && liked.isSuccess && follows.isSuccess
  return (
    answered &&
    (history.data.pages[0]?.items.length ?? 0) === 0 &&
    (later.data.pages[0]?.items.length ?? 0) === 0 &&
    (liked.data.pages[0]?.items.length ?? 0) === 0 &&
    (follows.data?.length ?? 0) === 0
  )
}

/**
 * Resumen: two columns from 1024 px (Seguir viendo and Historial | Ver más
 * tarde and Siguiendo), one column below. A player with nothing anywhere gets
 * the single "Biblioteca vacía" box instead. A visitor without a player sees
 * the device history and one sign-in prompt for the two lists that need one.
 */
function Overview() {
  const t = useTranslations("mewtube.library")
  const { kind } = useMediaIdentity()
  const empty = useLibraryEmpty()
  if (empty) {
    return (
      <StatePanel
        kind="empty"
        title={t("emptyAllTitle")}
        body={t("emptyAllBody")}
        actions={
          <Button variant="accent" href={MEWTUBE_BASE}>
            {t("emptyAllAction")}
          </Button>
        }
      />
    )
  }
  return (
    <div className="grid grid-cols-1 items-start gap-10 min-[1024px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-10">
        <ContinueRail library />
        <HistorySection preview />
      </div>
      <div className="flex min-w-0 flex-col gap-10">
        {kind === "player" ? (
          <>
            <SavedSection kind="later" preview />
            <FollowingSection preview />
          </>
        ) : (
          <SignInPrompt kind={kind} compact />
        )}
      </div>
    </div>
  )
}

/**
 * Tube-Library (D-50): Biblioteca with its tabs. The tab arrives from ?tab= as
 * a prop, so every section is a URL. Saved on the player's account, which is
 * why it follows them to the game, the web and the app.
 */
export function LibraryView({ tab }: { tab: LibraryTab }) {
  const t = useTranslations("mewtube.library")
  return (
    <div className="mx-auto box-border flex max-w-mtb-page flex-col gap-7 px-mtb-gutter pb-[72px] pt-10 mtb-short:gap-4 mtb-short:pt-5">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 font-mtb-display text-mtb-h1 text-mtb-ink mtb-short:text-mtb-h2">{t("title")}</h1>
        <p className="m-0 text-mtb-lede text-mtb-ink-2">{t("subtitle")}</p>
      </div>
      <LibraryTabs current={tab} />
      {tab === "overview" && <Overview />}
      {tab === "later" && <div className="max-w-3xl"><SavedSection kind="later" /></div>}
      {tab === "liked" && <div className="max-w-3xl"><SavedSection kind="liked" /></div>}
      {tab === "following" && <div className="max-w-3xl"><FollowingSection /></div>}
      {tab === "history" && <div className="max-w-3xl"><HistorySection /></div>}
    </div>
  )
}
