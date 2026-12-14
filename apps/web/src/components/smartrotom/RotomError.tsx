"use client"
import { AlertTriangle, HelpCircle } from "@boffmedia/ui"
import { motion, useReducedMotion } from "framer-motion"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { SmartRotomButton } from "@/components/smartrotom/ui"
import { SR_FOCUS_RING } from "@/components/smartrotom/ui/focus"

export interface RotomErrorHelp {
  possibleCauses: string[];
  solutions: string[];
}

export interface RotomErrorProps {
  error?: string;
  /** Raw text of an unexpected crash: shown only inside a closed «Detalles», never as the message. */
  details?: string;
  title?: string;
  help?: RotomErrorHelp;
  onAction?: () => void;
  actionText?: string;
  showHelp?: boolean;
}

export function RotomErrorPage(props: RotomErrorProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full bg-sr-bg text-sr-txt p-4">
      <RotomError {...props} />
    </div>
  )
}

export function RotomError({
  error,
  details,
  title,
  help,
  onAction,
  actionText,
  showHelp: initialShowHelp = false,
}: RotomErrorProps) {
  const t = useTranslations("smartrotom.error")
  const [showHelp, setShowHelp] = useState(initialShowHelp);
  const reduceMotion = useReducedMotion()

  const crash = details !== undefined && !error
  const resolvedTitle = title ?? t(crash ? "crashed" : "detected")
  const resolvedActionText = actionText ?? t("retry")

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="bg-sr-panel border border-sr-line cut-corner cut-corner-edge [--cut-line:var(--sr-line)] p-6 max-w-md w-full"
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle size={20} className="text-sr-bad shrink-0" />
          <h1 className="font-display text-xl font-semibold">{resolvedTitle}</h1>
        </div>
        {help && (
          <button
            type="button"
            onClick={() => setShowHelp(!showHelp)}
            aria-expanded={showHelp}
            aria-label={t("showHelp")}
            title={t("showHelp")}
            className={`text-sr-txt-muted hover:text-sr-txt ${SR_FOCUS_RING}`}
          >
            <HelpCircle size={20} />
          </button>
        )}
      </div>

      <p className="text-sm text-sr-txt-muted mb-4">
        {error || t(crash ? "crashBody" : "unknown")}
      </p>

      {details && (
        <details className="mb-4 text-sm text-sr-txt-muted">
          <summary className={`cursor-pointer w-fit ${SR_FOCUS_RING}`}>{t("details")}</summary>
          <p className="mt-2 break-words font-mono text-xs">{details}</p>
        </details>
      )}

      {showHelp && help && (
        <div className="mb-4">
          <h3 className="text-sm font-semibold mb-1">{t("possibleCauses")}</h3>
          <ul className="list-disc pl-5 text-sm text-sr-txt-muted mb-3">
            {help.possibleCauses.map((cause, i) => (
              <li key={i}>{cause}</li>
            ))}
          </ul>

          <h3 className="text-sm font-semibold mb-1">{t("solutions")}</h3>
          <ul className="list-disc pl-5 text-sm text-sr-txt-muted">
            {help.solutions.map((solution, i) => (
              <li key={i}>{solution}</li>
            ))}
          </ul>
        </div>
      )}

      {onAction && (
        <div className="mt-4 text-center">
          <SmartRotomButton onClick={onAction}>{resolvedActionText}</SmartRotomButton>
        </div>
      )}
    </motion.div>
  )
}
