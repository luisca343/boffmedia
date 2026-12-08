"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { CabinetFrame, CabinetRules } from "../_components/CabinetFrame"
import { Button, Icon, Modal, Skeleton, StatCard } from "../_components/ui"
import { PuzzleBoard } from "./_components/PuzzleBoard"
import { useSlidingPuzzle } from "./_hooks/useSlidingPuzzle"

export default function PuzlePage() {
  const t = useTranslations("arcade")
  const game = useSlidingPuzzle()
  const [help, setHelp] = useState(false)

  return (
    <>
      <CabinetFrame
        title={t("cabinet.titles.puzle")}
        accent="lime"
        onHelp={() => setHelp(true)}
        onReset={game.shuffle}
        status={{
          tag: game.isComplete
            ? { label: t("puzle.solved"), tone: "lime" }
            : { label: t("puzle.inProgress"), tone: "neutral" },
          body: (
            <div className="grid gap-2">
              <StatCard
                kicker={t("puzle.moves")}
                value={String(game.moves)}
                icon={<Icon.Joystick s={16} />}
                tone="lime"
              />
              <StatCard
                kicker={t("puzle.pieces")}
                value={`${game.pieces.filter((p) => p.id === p.position).length}/${game.pieces.length}`}
                sub={t("puzle.inPlace")}
                icon={<Icon.Grid s={16} />}
                tone="cyan"
              />
            </div>
          ),
        }}
        rules={<CabinetRules items={t.raw("cabinet.rulesShort.puzle") as string[]} />}
        controls={
          <Button
            variant="accent"
            size="md"
            icon={<Icon.Reset s={14} />}
            onClick={game.shuffle}
            disabled={!game.imageLoaded}
          >
            {t("puzle.shuffle")}
          </Button>
        }
      >
        {game.imageLoaded ? (
          <PuzzleBoard
            pieces={game.pieces}
            columns={game.columns}
            isComplete={game.isComplete}
            onMove={game.movePiece}
          />
        ) : (
          <Skeleton className="mx-auto h-[19.25rem] w-[19.25rem] max-w-full rounded-[14px]" />
        )}

        {/* Always mounted so the win is announced. */}
        <div role="status" aria-live="polite" aria-atomic="true">
          {game.isComplete && (
            <div className="mt-3 animate-ar-pop rounded-xl border border-ar-lime/50 bg-ar-lime/[.12] p-3 text-center motion-reduce:animate-none">
              <p className="m-0 inline-flex items-center gap-2 font-ar text-[0.9375rem] font-semibold text-ar-lime">
                <Icon.Trophy s={18} />
                {t("puzle.completed", { moves: game.moves })}
              </p>
            </div>
          )}
        </div>
      </CabinetFrame>

      <Modal open={help} onClose={() => setHelp(false)} kicker={t("games.puzle.title")} title={t("puzle.howToPlay")}>
        <ul className="m-0 list-disc space-y-2 pl-5">
          {t.raw("puzle.rules").map((rule: string) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </Modal>
    </>
  )
}
