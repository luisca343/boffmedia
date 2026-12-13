"use client"

// DESK. The sheet is chrome — it is the officer's screen, not a page of the book.

import dynamic from "next/dynamic"
import { useTranslations } from "next-intl"
import { Component, useState, type ErrorInfo, type ReactNode } from "react"
import { useReplay } from "../_hooks/queries"
import { replayFromRow, type ReplayData } from "../_utils/replay"
import { Button, Icon, Modal } from "./ui"

/**
 * Loaded on demand, and that is the whole point (audit S11).
 *
 * MEASURED: a static `import { Game } from "@boffmedia/tools-battlesim"` put
 * the battle engine and the full `@pkmn` dex — a 7.4 MB chunk plus a 1.8 MB
 * one — into this route's INITIAL client bundle. /smartrotom/pasaporte came to
 * ~11.9 MB of client JS against a ~1.15 MB median across the 125 SmartRotom
 * routes, roughly ten times its neighbours, and it was one of only two routes
 * anywhere near that size.
 *
 * Rendering the modal conditionally (`{replay && <ReplayModal/>}`) did nothing
 * about it: a conditional RENDER still requires a static IMPORT, so every
 * visitor to the passport downloaded a battle simulator whether or not they
 * ever opened a replay — and most never do, since it is behind a click on a
 * single badge.
 *
 * `ssr: false` because the player is a client-only surface (it owns a worker
 * and canvas state); there is nothing meaningful to render on the server.
 */
function ReplayLoading() {
  const t = useTranslations("pasaporte")
  return (
    <div
      className="grid h-[min(80dvh,44rem)] place-items-center"
      role="status"
      aria-live="polite"
      aria-label={t("replayModal.loading")}
    >
      <span
        aria-hidden="true"
        className="h-8 w-8 animate-spin rounded-full border-2 border-current border-t-transparent opacity-60"
      />
    </div>
  )
}

const Game = dynamic(() => import("@boffmedia/tools-battlesim").then((m) => m.Game), {
  ssr: false,
  loading: () => <ReplayLoading />,
})

/** What the dialog says when there is no replay to play, or the player fell over. */
function ReplayError({ onRetry, missing = false }: { onRetry?: () => void; missing?: boolean }) {
  const t = useTranslations("pasaporte")
  const copy = missing ? "replayModal.notFound" : "replayModal.error"
  return (
    <div role="alert" className="grid h-[min(50dvh,20rem)] place-items-center p-6 text-center">
      <div className="grid max-w-sm justify-items-center gap-2">
        <Icon name="alert" className="h-8 w-8 text-ps-gild-hi" />
        <h3 className="font-ps-ceremony text-[1.25rem] text-ps-chrome-fg">{t(`${copy}.title`)}</h3>
        <p className="text-[0.8125rem] text-ps-chrome-muted">{t(`${copy}.body`)}</p>
        {onRetry && (
          <Button variant="accent" className="mt-2" onClick={onRetry}>
            {t("states.retry")}
          </Button>
        )}
      </div>
    </div>
  )
}

/** A throw inside the player becomes the error state above, never a blank dialog. */
class PlayerBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Pasaporte replay failed", error, info.componentStack)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** The player itself, behind its own boundary so a throw becomes the error state, never a blank. */
function Player({ replayData, onRetry }: { replayData: ReplayData; onRetry: () => void }) {
  return (
    <PlayerBoundary fallback={<ReplayError onRetry={onRetry} />}>
      {/* `--tool-vh` is the box a tool is given, and the player is that box
          exactly (bar · field · transport · log rail). Inside a tool page the
          host sets it; here there is no host, so the sheet states it — without
          this the shell would fall back to a full `100dvh` inside the modal. */}
      <div className="bg-ps-desk-lo p-3" style={{ ["--tool-vh" as string]: "min(80dvh, 44rem)" }}>
        <Game replayData={replayData} />
      </div>
    </PlayerBoundary>
  )
}

/**
 * A season battle: the replay is read by id (only now that the dialog is open), then handed to
 * the same player. Loading, a missing replay and a failed read all render INSIDE the dialog.
 */
function BattleReplay({ uuid, replayId }: { uuid: string; replayId: number }) {
  const query = useReplay(uuid, replayId)
  const [attempt, setAttempt] = useState(0)

  if (query.isPending) return <ReplayLoading />
  if (query.isError) {
    const status = (query.error as { statusCode?: unknown } | null)?.statusCode
    return status === 404 ? <ReplayError missing /> : <ReplayError onRetry={() => void query.refetch()} />
  }
  const replayData = replayFromRow(query.data ?? {})
  if (!replayData) return <ReplayError missing />
  return <Player key={attempt} replayData={replayData} onRetry={() => setAttempt((n) => n + 1)} />
}

/**
 * The battle a ficha was won with.
 *
 * `Game` is the real Showdown replay player the Battlesim already ships. It is handed the
 * replay itself (`replayData`, built by `replayFromAchievement` from the achievement's own
 * transcript and team) — NOT a battle name: a name sends the player to its paste-a-replay
 * loader, which is what this dialog used to open. The dialog is titled with the ficha's name.
 */
export function ReplayModal({
  replayData,
  battle,
  title,
  onClose,
  closeOnEscape = true,
}: {
  /** `null` = there is no replay to play (the dialog says so instead of opening empty). */
  replayData: ReplayData | null
  /** Instead of `replayData`: one of the trainer's battles, fetched by id once the dialog is open. */
  battle?: { uuid: string; replayId: number }
  /** The ficha's name (or «Repetición · rival»). */
  title: string
  onClose: () => void
  closeOnEscape?: boolean
}) {
  const t = useTranslations("pasaporte")
  // Bumping the attempt remounts the player: «Volver a intentar» after it fell over.
  const [attempt, setAttempt] = useState(0)

  return (
    <Modal title={title} eyebrow={t("replayModal.eyebrow")} onClose={onClose} closeOnEscape={closeOnEscape}>
      {battle ? (
        <BattleReplay uuid={battle.uuid} replayId={battle.replayId} />
      ) : replayData ? (
        <Player key={attempt} replayData={replayData} onRetry={() => setAttempt((n) => n + 1)} />
      ) : (
        <ReplayError />
      )}
    </Modal>
  )
}
