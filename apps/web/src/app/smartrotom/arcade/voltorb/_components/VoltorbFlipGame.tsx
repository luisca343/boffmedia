"use client"

import { useEffect, useRef } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { Button, Icon } from "../../_components/ui"
import { CabinetFrame } from "../../_components/CabinetFrame"
import { dayKeyToDate } from "../../_utils/arcadeDay"
import { useVoltorbGame, type VoltorbConfirm } from "../_hooks/useVoltorbGame"
import { FLIPS_FOR_MAX, MAX_LEVEL, TOP_NORMAL_LEVEL, WIN_STREAK_FOR_MAX, nextBoardLevel } from "../_utils/scoring"
import GameGrid from "./GameGrid"
import MemoPanel from "./MemoPanel"
import Messages from "./Messages"
import Scoreboard from "./Scoreboard"

const two = (n: number) => String(n).padStart(2, "0")

/**
 * The inline two-step confirm of Cobrar and Nueva partida: it opens next to the button that
 * asked, takes the focus on Cancelar (the safe answer) and leaves when answered.
 */
function ConfirmBar({
  title,
  text,
  yes,
  onYes,
  onNo,
}: {
  title: string
  text: string
  yes: string
  onYes: () => void
  onNo: () => void
}) {
  const t = useTranslations("arcade")
  const cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => cancel.current?.focus(), [])
  return (
    <div
      role="alertdialog"
      aria-label={title}
      className="grid grid-cols-2 gap-2 rounded-[10px] border-[3px] border-[#0c0504] bg-[#f6e7c8] p-3 text-[#2a1512]"
    >
      <p className="col-span-full m-0 font-ar text-[15px] font-bold leading-snug">{title}</p>
      <p className="col-span-full m-0 font-ar text-[14px] leading-snug">{text}</p>
      <Button variant="accent" size="md" onClick={onYes}>
        {yes}
      </Button>
      <button
        ref={cancel}
        type="button"
        onClick={onNo}
        className="h-11 rounded-lg border-2 border-[#2a1512]/40 bg-white/40 px-4 font-ar text-[15px] font-bold text-[#2a1512] hover:bg-white/70"
      >
        {t("voltorb.cancel")}
      </button>
    </div>
  )
}

/**
 * Gira Voltorb on the machine screen: the board with its row and column markers, the three
 * counters, the memo, and Cobrar / Nueva partida with their confirms inline. The rules of
 * play live in `_utils/scoring`, the saved run in `useVoltorbGame`; this lays the screen out.
 */
export default function VoltorbFlipGame() {
  const t = useTranslations("arcade")
  const format = useFormatter()
  const game = useVoltorbGame()
  const { run } = game

  const playing = run.status === "playing"
  const nextLevel = nextBoardLevel(run)
  const date = game.day ? format.dateTime(dayKeyToDate(game.day), { day: "numeric", month: "long", timeZone: "UTC" }) : null

  const stateTag = game.practice
    ? { label: t("cabinet.state.practice"), tone: "neutral" as const }
    : run.status === "lost"
      ? { label: t("voltorb.tag.lost"), tone: "magenta" as const }
      : run.status === "cleared"
        ? { label: t("voltorb.tag.cleared"), tone: "lime" as const }
        : game.reto === "resuelto"
          ? { label: t("cabinet.state.solved"), tone: "lime" as const }
          : { label: t("cabinet.state.playing"), tone: "neutral" as const }

  const confirmCopy: Record<Exclude<VoltorbConfirm, null>, { title: string; text: string; yes: string }> = {
    cobrar: {
      title: t("voltorb.confirm.cobrarTitle", { count: run.round }),
      text: t("voltorb.confirm.cobrarText", { level: nextLevel, lower: nextLevel < run.level ? "yes" : "no" }),
      yes: t("voltorb.confirm.cobrarYes"),
    },
    nueva: {
      title: t("voltorb.confirm.nuevaTitle"),
      text: t("voltorb.confirm.nuevaText"),
      yes: t("voltorb.confirm.nuevaYes"),
    },
  }

  const rules = (
    <>
      <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 font-ar text-[14px] text-ar-ink">
        {(t.raw("voltorb.rulesList") as string[]).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <details className="rounded-lg border-2 border-ar-line bg-[#1f0e08] px-3 py-2 font-ar text-[14px] text-ar-ink">
        <summary className="cursor-pointer font-bold">{t("voltorb.levels.title")}</summary>
        <ul className="m-0 mt-2 flex list-disc flex-col gap-2 pl-5">
          <li>{t("voltorb.levels.climb", { max: MAX_LEVEL, top: TOP_NORMAL_LEVEL })}</li>
          <li>{t("voltorb.levels.drop")}</li>
          <li>{t("voltorb.levels.top", { max: MAX_LEVEL, streak: WIN_STREAK_FOR_MAX, flips: FLIPS_FOR_MAX })}</li>
        </ul>
      </details>
    </>
  )

  return (
    <CabinetFrame
      title={t("games.voltorb.title")}
      subtitle={t("cabinet.subtitle", { category: t("categories.riesgo") })}
      stateTag={stateTag}
      retoLine={game.practice ? t("voltorb.practiceNote") : date ? t("voltorb.reto", { date }) : undefined}
      mark={game.practice ? undefined : { label: t("voltorb.markLabel"), value: game.mark?.bank ?? "--" }}
      leds={[
        { label: t("voltorb.cardsLabel"), value: two(run.flips) },
        { label: t("voltorb.bombsLabel"), value: two(game.voltorbCount) },
      ]}
      rules={rules}
    >
      <div className="flex w-full flex-wrap items-start justify-center gap-[26px] arq-699:gap-3.5">
        <div className="flex min-w-0 flex-[0_1_452px] flex-col gap-3 arq-1099:flex-[0_1_400px] arq-699:flex-[1_1_100%] arw-1800:flex-[0_1_376px] arw-1800:gap-2">
          <Messages run={run} memoMode={game.memoMode} last={game.last} />
          <GameGrid
            grid={game.grid}
            rowInfo={game.rowInfo}
            colInfo={game.colInfo}
            hit={game.hit}
            over={!playing}
            memo={game.memoMode}
            onCellClick={game.flip}
            onToggleMemo={game.toggleMemoMode}
            onMarkKey={game.markCell}
          />
        </div>

        <div className="flex min-w-0 flex-[0_1_280px] flex-col gap-3 arq-1099:flex-[0_1_280px] arq-699:flex-[1_1_100%] arw-1800:gap-2">
          <Scoreboard round={run.round} banked={run.banked} level={run.level} />
          <MemoPanel
            memoMode={game.memoMode}
            selectedMark={game.selectedMark}
            disabled={!playing}
            onToggleMemoMode={game.toggleMemoMode}
            onSelectMark={game.selectMark}
          />

          <div className="flex flex-col items-stretch gap-2.5 arw-1800:gap-1">
            {playing && !game.confirm && (
              <Button
                variant="amber"
                size="md"
                full
                disabled={run.round === 0 || game.grid.length === 0}
                icon={<Icon.Coin s={16} />}
                onClick={() => game.ask("cobrar")}
              >
                {run.round === 0 ? t("voltorb.nothingToCollect") : t("voltorb.cobrar", { count: run.round })}
              </Button>
            )}
            {game.confirm && (
              <ConfirmBar
                key={game.confirm}
                {...confirmCopy[game.confirm]}
                onYes={game.acceptConfirm}
                onNo={game.cancelConfirm}
              />
            )}
            {!playing && (
              <Button variant="accent" size="md" full onClick={game.next}>
                {run.status === "cleared"
                  ? t("voltorb.nextBoard", { level: nextLevel })
                  : t("voltorb.again", { level: nextLevel })}
              </Button>
            )}
            {!game.confirm && (run.banked > 0 || run.round > 0) && (
              <button
                type="button"
                onClick={() => game.ask("nueva")}
                className="mx-auto inline-flex min-h-[44px] items-center font-ar text-[14px] font-bold text-[#f0dcc0] underline underline-offset-2 hover:text-ar-ink"
              >
                {t("voltorb.newGame")}
              </button>
            )}
          </div>
        </div>
      </div>
    </CabinetFrame>
  )
}
