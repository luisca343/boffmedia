"use client"

import { useFormatter, useTranslations } from "next-intl"
import { CabinetFrame } from "../_components/CabinetFrame"
import { Button, Icon, Panel, Skeleton } from "../_components/ui"
import { dayKeyToDate } from "../_utils/arcadeDay"
import { AttemptList } from "./_components/AttemptList"
import { GuessInput } from "./_components/GuessInput"
import { Legend } from "./_components/Legend"
import { ResultPanel } from "./_components/ResultPanel"
import { TypeTracker } from "./_components/TypeTracker"
import { useSquirdleGame } from "./_hooks/useSquirdleGame"
import { MAX_GUESSES } from "./_utils/compare"

const SIGN_IN_HREF = "/entrar"

/**
 * Squirdle on the machine screen: one daily round (the same creature for every player
 * until 06:00 Madrid, seven attempts, saved in this browser so a reload cannot restart
 * it), then as many Práctica rounds as you like. The rules live in `_utils/game.ts`, the
 * state in `useSquirdleGame`; this page only lays the screen out.
 */
export default function SquirdlePage() {
  const t = useTranslations("arcade")
  const format = useFormatter()
  const game = useSquirdleGame()

  const over = game.fin !== null
  const won = game.fin === "won"
  const last = game.guesses[game.guesses.length - 1]
  const used = Math.min(game.guesses.length, MAX_GUESSES)

  // The LED line: the verdict when there is one, otherwise how the round stands.
  let message: string
  let sub: string
  if (game.fin && game.target) {
    const name = game.nameOf(game.target.name).toUpperCase()
    const practice = game.practice ? "yes" : "no"
    message = won ? t("squirdle.msg.won", { name }) : t("squirdle.msg.lost", { name })
    sub = won ? t("squirdle.sub.won", { count: used, practice }) : t("squirdle.sub.lost", { practice })
  } else if (game.message === "invalid") {
    message = t("squirdle.msg.invalid")
    sub = t("squirdle.sub.invalid")
  } else if (game.message === "repeated") {
    message = t("squirdle.msg.repeated")
    sub = t("squirdle.sub.repeated")
  } else if (game.guesses.length === 0) {
    message = t("squirdle.msg.start")
    sub = t("squirdle.sub.start", { max: MAX_GUESSES })
  } else {
    message = t("squirdle.msg.turn", { n: used + 1, max: MAX_GUESSES })
    sub = t("squirdle.sub.turn", { left: game.remaining })
  }
  const spoken = last && !over ? t("squirdle.announce.guess", { name: game.nameOf(last.name), count: used }) : undefined

  const stateTag = game.practice
    ? { label: t("cabinet.state.practice"), tone: "neutral" as const }
    : won
      ? { label: t("cabinet.state.solved"), tone: "lime" as const }
      : over
        ? { label: t("cabinet.state.lost"), tone: "magenta" as const }
        : { label: t("cabinet.state.playing"), tone: "neutral" as const }

  const date = game.day
    ? format.dateTime(dayKeyToDate(game.day), { day: "numeric", month: "long", timeZone: "UTC" })
    : null
  const signedOut = game.status === "signedOut"

  let screen
  if (signedOut) {
    screen = (
      <Panel tone="deep">
        <h2 className="font-ar-display text-[18px] font-normal text-ar-ink">{t("squirdle.gate.title")}</h2>
        <p role="status" className="mt-2 font-ar text-[15px] text-ar-dim">
          {t("squirdle.gate.body")}
        </p>
        <Button variant="accent" size="md" href={SIGN_IN_HREF} className="mt-4">
          {t("claim.signIn")}
        </Button>
      </Panel>
    )
  } else if (game.status === "error") {
    screen = (
      <Panel tone="deep">
        <p role="alert" className="font-ar text-[15px] text-ar-bad">
          {t("squirdle.loadError")}
        </p>
        <Button variant="neutral" size="md" className="mt-3" icon={<Icon.Reset s={14} />} onClick={game.retry}>
          {t("common.retry")}
        </Button>
      </Panel>
    )
  } else if (game.status === "loading" || !game.target) {
    screen = (
      <div role="status" aria-busy="true" className="flex flex-col gap-2">
        <span className="sr-only">{t("common.loading")}</span>
        {Array.from({ length: MAX_GUESSES }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full rounded-lg" />
        ))}
      </div>
    )
  } else {
    screen = (
      <div className="flex w-full flex-wrap items-start gap-[22px] arq-699:gap-3.5">
        <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-3 arw-1800:gap-2.5">
          <div className="flex flex-wrap items-stretch gap-3">
            <ResultPanel
              message={message}
              sub={sub}
              spoken={spoken}
              over={over}
              onPractice={game.playPractice}
            />
            {!over && (
              <GuessInput
                value={game.query}
                onChange={game.onQueryChange}
                onSubmit={game.submit}
                suggestions={game.suggestions}
                highlight={game.highlight}
                onMove={game.moveHighlight}
                onPick={game.pick}
                onClear={game.clear}
                nameOf={game.nameOf}
                tried={new Set(game.guesses.map((g) => g.name))}
              />
            )}
          </div>
          <AttemptList guesses={game.guesses} target={game.target} over={over} won={won} nameOf={game.nameOf} />
        </div>
        <div className="flex min-w-0 flex-[0_1_270px] flex-col gap-2.5 arq-1099:flex-[1_1_100%] arw-1800:gap-2">
          <TypeTracker types={game.allTypes} statuses={game.typeStatuses} count={game.typeCount} />
          <Legend />
        </div>
      </div>
    )
  }

  return (
    <CabinetFrame
      title={t("games.squirdle.title")}
      subtitle={t("cabinet.subtitle", { category: t("categories.palabras") })}
      stateTag={signedOut ? undefined : stateTag}
      retoLine={date ? t("squirdle.reto", { date }) : undefined}
      mark={signedOut ? undefined : { label: t("squirdle.markLabel"), value: game.markAttempts ?? "--" }}
      leds={signedOut ? undefined : [{ label: t("squirdle.attemptsLabel"), value: `${used}/${MAX_GUESSES}` }]}
      rules={t.raw("squirdle.rulesList") as string[]}
    >
      {screen}
    </CabinetFrame>
  )
}
