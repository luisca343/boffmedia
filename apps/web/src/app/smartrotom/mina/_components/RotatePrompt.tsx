"use client"

import { useTranslations } from "next-intl"

/** Shown instead of the dig layout on a portrait phone. Nothing is spent while it is up. */
export function RotatePrompt({ onBack }: { onBack: () => void }) {
  const t = useTranslations("mina.play.rotate")
  return (
    <div className="mn-rot">
      <span className="mn-rot-phone" aria-hidden="true" />
      <b>{t("title")}</b>
      <p>{t("text")}</p>
      <button type="button" className="mn-btn" onClick={onBack}>
        {t("back")}
      </button>
    </div>
  )
}
