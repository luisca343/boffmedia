"use client"

import { useFormatter, useTranslations } from "next-intl"
import { CabinetFrame } from "../_components/CabinetFrame"
import { Button, Icon, Skeleton } from "../_components/ui"
import { useToast } from "../_hooks/useToast"
import { dayKeyToDate } from "../_utils/arcadeDay"
import { SudokuGrid } from "./_components/SudokuGrid"
import { TypePad } from "./_components/TypePad"
import { useTypedoku } from "./_hooks/useTypedoku"
import { formatTime } from "./_utils/sudoku"

/**
 * Typedoku on the machine screen: the day's board (the same for every player until 06:00
 * Madrid), a clock, and the type pad with its tools. «Nuevo» deals a Práctica board, and
 * without a session every board is Práctica: neither touches the reto or the mark. The
 * board's rules live in `_utils/sudoku`, its state in `useTypedoku`.
 */
export default function TypedokuPage() {
  const t = useTranslations("arcade")
  const format = useFormatter()
  const game = useTypedoku()
  const toast = useToast()

  // A type with no cell to put it in is the one thing the pad can get wrong.
  function needCell(action: () => void) {
    if (!game.selectedCell) {
      toast.show(t("toast.selectCell"))
      return
    }
    action()
  }

  const time = formatTime(game.elapsedMs)
  const empty = game.grid.reduce((n, row) => n + row.filter((cell) => cell.value === "").length, 0)
  const solvedDaily = !game.practice && (game.isComplete || game.reto === "resuelto")
  const stateTag = game.practice
    ? { label: t("cabinet.state.practice"), tone: "neutral" as const }
    : solvedDaily
      ? { label: t("cabinet.state.solved"), tone: "lime" as const }
      : { label: t("cabinet.state.playing"), tone: "neutral" as const }
  const date = game.day
    ? format.dateTime(dayKeyToDate(game.day), { day: "numeric", month: "long", timeZone: "UTC" })
    : null

  const rules = (
    <>
      <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 font-ar text-[14px] text-ar-ink">
        {(t.raw("typedoku.rules") as string[]).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <Button variant="neutral" size="md" full icon={<Icon.Reset s={14} />} onClick={game.newGame} disabled={!game.started}>
        {t("typedoku.newBoard")}
      </Button>
    </>
  )

  return (
    <CabinetFrame
      title={t("games.typedoku.title")}
      subtitle={t("cabinet.subtitle", { category: t("categories.logica") })}
      stateTag={stateTag}
      retoLine={game.practice ? t("typedoku.practiceNote", { signedOut: game.uuid ? "no" : "yes" }) : date ? t("typedoku.reto", { date }) : undefined}
      mark={game.uuid ? { label: t("typedoku.markLabel"), value: game.markMs ? formatTime(game.markMs) : "--" } : undefined}
      leds={[
        { label: t("typedoku.timeLabel"), value: time },
        { label: t("typedoku.emptyLabel"), value: String(empty).padStart(2, "0") },
      ]}
      rules={rules}
    >
      {game.started ? (
        <div className="flex w-full flex-wrap items-start justify-center gap-6 arq-699:gap-3.5 arw-1800:gap-4">
          <div className="min-w-0 max-w-[470px] flex-[1_1_300px] arw-1800:max-w-[400px]">
            <SudokuGrid
              grid={game.grid}
              selectedCell={game.selectedCell}
              onCellClick={game.handleCellClick}
              onKeyAction={(action) => {
                if (!game.handleBoardKey(action)) toast.show(t("toast.selectCell"))
              }}
            />
          </div>

          <div className="flex min-w-0 max-w-[290px] flex-[1_1_240px] flex-col gap-3 arw-1800:gap-2">
            <TypePad onSelect={(type) => needCell(() => game.handleTypeSelect(type))} isNotesMode={game.isNotesMode} />
            <div className="grid grid-cols-2 gap-1.5">
              <Button
                variant={game.isNotesMode ? "amber" : "neutral"}
                size="md"
                aria-pressed={game.isNotesMode}
                onClick={game.toggleNotesMode}
              >
                {game.isNotesMode ? t("typedoku.notesModeOn") : t("typedoku.notesModeOff")}
              </Button>
              <Button variant="neutral" size="md" onClick={() => needCell(game.clearCell)}>
                {t("typedoku.erase")}
              </Button>
              <Button variant="neutral" size="md" onClick={game.handleUndo} disabled={!game.canUndo}>
                {t("typedoku.undo")}
              </Button>
              <Button variant="neutral" size="md" onClick={game.handleRedo} disabled={!game.canRedo}>
                {t("typedoku.redo")}
              </Button>
              <Button variant="ghost" size="md" onClick={() => needCell(game.handleHint)}>
                {t("typedoku.hint")}
              </Button>
              <Button variant="ghost" size="md" onClick={() => needCell(game.handleNoteHint)}>
                {t("typedoku.noteHint")}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div role="status" aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">{t("common.loading")}</span>
          <Skeleton className="mx-auto aspect-square w-full max-w-[470px] rounded-md" />
        </div>
      )}

      {/* Always mounted so the win is announced. */}
      <div role="status" aria-live="polite" aria-atomic="true">
        {game.isComplete && (
          <p className="m-0 mt-3 inline-flex w-full items-center justify-center gap-2 text-center font-ar text-[15px] font-bold text-ar-ok">
            <Icon.Trophy s={18} />
            {game.practice ? t("typedoku.solvedPractice", { time }) : t("typedoku.solved", { time })}
          </p>
        )}
      </div>
    </CabinetFrame>
  )
}
