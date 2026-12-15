import { useTranslations } from "next-intl"
import { Button, Icon } from "../../_components/ui"

export interface ResultPanelProps {
  /** The LED line, already in capitals ("INTENTO 4 DE 7", "¡ERA GARCHOMP!"). */
  message: string
  sub: string
  /** Screen-reader only: the guess just made, which the LED line does not name. */
  spoken?: string
  /** The round is over: the field gives way to «Jugar otra de práctica». */
  over: boolean
  onPractice: () => void
}

/**
 * The machine's message line and, when the round is over, the way to a Práctica round.
 * It renders two blocks side by side in the top row of the screen: the LED line (a live
 * region, so the verdict is announced) and either the guess field's slot or the practice
 * button with its note. The field itself is the page's.
 */
export function ResultPanel({ message, sub, spoken, over, onPractice }: ResultPanelProps) {
  const t = useTranslations("arcade")

  return (
    <>
      <div role="status" className="ar-ledline min-w-0 flex-[1_1_250px]">
        <b className="ar-led-n break-words font-ar-mono text-[20px] leading-[1.15] !whitespace-normal">{message}</b>
        <small className="font-ar text-[13.5px] text-[#f3d5ae]">{sub}</small>
        {spoken && <span className="sr-only">{spoken}</span>}
      </div>
      {over && (
        <div className="flex min-w-0 flex-[1.2_1_300px] flex-wrap items-center gap-3">
          <Button variant="amber" size="md" icon={<Icon.Reset s={14} />} onClick={onPractice}>
            {t("squirdle.practice.play")}
          </Button>
          <small className="min-w-[150px] flex-1 font-ar text-[13px] text-[#e2c9a0]">{t("squirdle.practice.note")}</small>
        </div>
      )}
    </>
  )
}
