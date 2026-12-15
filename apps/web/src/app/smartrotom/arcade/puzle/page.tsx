"use client"

import { useFormatter, useTranslations } from "next-intl"
import { CabinetFrame } from "../_components/CabinetFrame"
import { Button, Icon, Skeleton } from "../_components/ui"
import { dayKeyToDate } from "../_utils/arcadeDay"
import { PuzzleBoard } from "./_components/PuzzleBoard"
import { SOURCE_IMAGE, useSlidingPuzzle } from "./_hooks/useSlidingPuzzle"

/**
 * Puzle on the machine screen: the day's layout (solvable, the same for every player until
 * 06:00 Madrid), the moves counted, and the finished picture beside it. «Barajar» deals a
 * Práctica layout, and without a session every layout is Práctica: neither touches the reto
 * or the mark. The layout lives in `_utils/board`, its state in `useSlidingPuzzle`.
 */
export default function PuzlePage() {
  const t = useTranslations("arcade")
  const format = useFormatter()
  const game = useSlidingPuzzle()

  const inPlace = game.pieces.filter((p) => p.id === p.position).length
  const solvedDaily = !game.practice && (game.isComplete || game.reto === "resuelto")
  const stateTag = game.practice
    ? { label: t("cabinet.state.practice"), tone: "neutral" as const }
    : solvedDaily
      ? { label: t("cabinet.state.solved"), tone: "lime" as const }
      : { label: t("cabinet.state.playing"), tone: "neutral" as const }
  const date = game.day
    ? format.dateTime(dayKeyToDate(game.day), { day: "numeric", month: "long", timeZone: "UTC" })
    : null

  return (
    <CabinetFrame
      title={t("games.puzle.title")}
      subtitle={t("cabinet.subtitle", { category: t("categories.logica") })}
      stateTag={stateTag}
      retoLine={game.practice ? t("puzle.practiceNote", { signedOut: game.uuid ? "no" : "yes" }) : date ? t("puzle.reto", { date }) : undefined}
      mark={game.uuid ? { label: t("puzle.markLabel"), value: game.markMoves ?? "--" } : undefined}
      leds={[
        { label: t("puzle.moves"), value: String(game.moves).padStart(2, "0") },
        { label: t("puzle.pieces"), value: `${inPlace}/${game.pieces.length || 8}` },
      ]}
      rules={t.raw("puzle.rules") as string[]}
    >
      {game.imageLoaded ? (
        <div className="flex w-full flex-wrap items-start justify-center gap-7 arq-699:gap-3.5 arw-1800:gap-4">
          <div className="min-w-0 max-w-[420px] flex-[1_1_260px] arw-1800:max-w-[360px]">
            <PuzzleBoard
              pieces={game.pieces}
              columns={game.columns}
              isComplete={game.isComplete}
              onMove={game.movePiece}
            />
          </div>
          <div className="flex min-w-0 flex-[0_1_180px] flex-col items-start gap-2.5 arq-699:w-full arq-699:flex-[1_1_100%]">
            <img
              src={SOURCE_IMAGE}
              alt=""
              aria-hidden
              className="h-[132px] w-[132px] rounded-lg border-[3px] border-[#f1d9a8] object-cover"
            />
            <p className="m-0 font-ar text-[14px] text-ar-dim">{t("puzle.reference")}</p>
            <Button variant="neutral" size="md" icon={<Icon.Reset s={14} />} onClick={game.shuffle}>
              {t("puzle.shuffle")}
            </Button>
          </div>
        </div>
      ) : (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t("common.loading")}</span>
          <Skeleton className="mx-auto aspect-square w-full max-w-[420px] rounded-[10px]" />
        </div>
      )}

      {/* Always mounted so the win is announced. */}
      <div role="status" aria-live="polite" aria-atomic="true">
        {game.isComplete && (
          <p className="m-0 mt-3 inline-flex w-full items-center justify-center gap-2 text-center font-ar text-[15px] font-bold text-ar-ok">
            <Icon.Trophy s={18} />
            {game.practice
              ? t("puzle.completedPractice", { moves: game.moves })
              : t("puzle.completed", { moves: game.moves })}
          </p>
        )}
      </div>
    </CabinetFrame>
  )
}
