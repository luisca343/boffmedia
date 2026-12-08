"use client"

import { useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { CabinetFrame, CabinetRules } from "../_components/CabinetFrame"
import { Button, Icon, Modal, Tag } from "../_components/ui"
import { useToast } from "../_hooks/useToast"
import { SudokuGrid } from "./_components/SudokuGrid"
import { TypePad } from "./_components/TypePad"
import { useTypedoku } from "./_hooks/useTypedoku"

export default function TypedokuPage() {
  const t = useTranslations("arcade")
  const game = useTypedoku()
  const toast = useToast()
  const [help, setHelp] = useState(false)

  // A type with no cell to put it in is the one thing the pad can get wrong.
  function handlePad(type: string) {
    if (!game.selectedCell) {
      toast.show(t("toast.selectCell"))
      return
    }
    game.handleTypeSelect(type)
  }

  const bold = (c: ReactNode) => <b>{c}</b>

  return (
    <>
      <CabinetFrame
        title={t("cabinet.titles.typedoku")}
        accent="cyan"
        onHelp={() => setHelp(true)}
        onReset={game.newGame}
        status={{
          tag: game.isComplete
            ? { label: t("cabinet.tag.solved"), tone: "lime" }
            : { label: t("cabinet.tag.playing"), tone: "neutral" },
          body: (
            <div className="flex flex-wrap gap-2">
              <Tag variant={game.isNotesMode ? "magenta" : "neutral"}>
                {game.isNotesMode ? t("typedoku.notesOn") : t("typedoku.notesOff")}
              </Tag>
            </div>
          ),
        }}
        rules={<CabinetRules items={t.raw("cabinet.rulesShort.typedoku") as string[]} />}
        controls={
          <>
            <Button
              variant="neutral"
              size="sm"
              icon={<Icon.Chevron s={12} dir="left" />}
              onClick={game.handleUndo}
              disabled={!game.canUndo}
            >
              {t("typedoku.undo")}
            </Button>
            <Button
              variant="neutral"
              size="sm"
              iconRight={<Icon.Chevron s={12} dir="right" />}
              onClick={game.handleRedo}
              disabled={!game.canRedo}
            >
              {t("typedoku.redo")}
            </Button>
            <Button variant="amber" size="sm" icon={<Icon.Sparkle s={12} />} onClick={game.handleHint}>
              {t("typedoku.hint")}
            </Button>
            <Button variant="ghost" size="sm" icon={<Icon.Info s={12} />} onClick={game.handleNoteHint}>
              {t("typedoku.noteHint")}
            </Button>
            <Button
              variant={game.isNotesMode ? "accent" : "neutral"}
              size="sm"
              icon={<Icon.Grid s={12} />}
              onClick={game.toggleNotesMode}
              aria-pressed={game.isNotesMode}
            >
              {game.isNotesMode ? t("typedoku.notesModeOn") : t("typedoku.notesModeOff")}
            </Button>
          </>
        }
      >
        {/* The pad sits beside the board when the screen has the room and wraps
            under it when not — decided by the layout, not by a breakpoint. */}
        <div className="flex flex-wrap items-start justify-center gap-2">
          <SudokuGrid
            grid={game.grid}
            selectedCell={game.selectedCell}
            onCellClick={game.handleCellClick}
            onKeyAction={(action) => {
              if (!game.handleBoardKey(action)) toast.show(t("toast.selectCell"))
            }}
          />
          <TypePad onSelect={handlePad} isNotesMode={game.isNotesMode} />
        </div>

        {/* Always mounted so the win is announced. */}
        <div role="status" aria-live="polite" aria-atomic="true">
          {game.isComplete && (
            <div className="mt-3 animate-ar-pop rounded-xl border border-ar-lime/50 bg-ar-lime/[.12] p-3 text-center motion-reduce:animate-none">
              <p className="m-0 inline-flex items-center gap-2 font-ar text-[0.9375rem] font-semibold text-ar-lime">
                <Icon.Trophy s={18} />
                {t("typedoku.congratulations")}
              </p>
            </div>
          )}
        </div>
      </CabinetFrame>

      <Modal open={help} onClose={() => setHelp(false)} kicker={t("games.typedoku.title")} title={t("typedoku.howToPlay")}>
        <ul className="m-0 list-disc space-y-2 pl-5">
          <li>{t("typedoku.rules.fillGrid")}</li>
          <li>{t("typedoku.rules.selectTile")}</li>
          <li>{t("typedoku.rules.moveArrows")}</li>
          <li>{t.rich("typedoku.rules.toggleNotes", { boldN: bold, boldH: bold })}</li>
          <li>
            {t.rich("typedoku.rules.clearUndo", {
              boldDel: bold,
              boldSupr: bold,
              boldCtrlZ: bold,
              boldCtrlY: bold,
            })}
          </li>
          <li>{t("typedoku.rules.focusBoard")}</li>
        </ul>
      </Modal>
    </>
  )
}
