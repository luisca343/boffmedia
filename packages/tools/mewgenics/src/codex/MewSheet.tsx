"use client"

import * as React from "react"
import { useToolT, MEWGENICS_NS } from "../i18n"
import { MewButton, MewIconButton } from "../mew-kit"
import { useMewNav } from "../nav"
import { mewCollarName, mewCollarOf, MEW_COLLAR } from "../record-face"
import type { MewRec } from "../mew-util"
import type { MewSel } from "./codex-config"
import type { MewCodexModel } from "./useMewCodex"
import { MEW_DETAIL } from "./views"

/** One second and a half of "done" on a copy button. */
function useCopied(): [string | null, (key: string, text: string) => void] {
  const [done, setDone] = React.useState<string | null>(null)
  const timer = React.useRef(0)
  React.useEffect(() => () => clearTimeout(timer.current), [])
  const copy = React.useCallback((key: string, text: string) => {
    // Missing outside secure contexts, refused in some webviews.
    navigator.clipboard?.writeText(text).then(() => {
      setDone(key)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setDone(null), 1500)
    }).catch(() => { /* refused: the button simply does not say "copied" */ })
  }, [])
  return [done, copy]
}

/** The open entry: its head, what the category's view says, and its actions. */
export function MewSheet({ codex, sel }: { codex: MewCodexModel; sel: MewSel & { rec: MewRec } }) {
  const t = useToolT(MEWGENICS_NS)
  const nav = useMewNav()
  const [done, copy] = useCopied()
  const { cat, rec } = sel
  const Detail = MEW_DETAIL[cat]
  const fav = codex.isFav(cat, rec)
  const collar = mewCollarOf(cat, rec)

  return (
    <article className="mp-card" data-record-id={rec.id}>
      <div className="mp-ctop">
        <MewIconButton icon="chevronLeft" label={t("fiche.goBack")} onClick={codex.back} />
        {codex.canStep && (
          <>
            <MewIconButton icon="chevronUp" label={t("fiche.prev")} onClick={() => codex.step(-1)} />
            <MewIconButton icon="chevronDown" label={t("fiche.next")} onClick={() => codex.step(1)} />
          </>
        )}
        <span className="mp-sp8" />
        <MewIconButton icon="heart" label={fav ? t("fiche.favRemove") : t("fiche.favAdd")} selected={fav} onClick={() => codex.toggleFav(cat, rec)} />
        <MewIconButton icon="x" label={t("fiche.close")} onClick={codex.close} />
      </div>
      {Detail && <Detail rec={rec} onNav={codex.open} />}
      {collar && MEW_COLLAR[collar] && (
        <MewButton variant="ink" onClick={() => codex.open("classes", collar)}>{t("fiche.openClass", { name: mewCollarName(collar) })}</MewButton>
      )}
      <div className="mp-cfoot">
        {/* Built against the public site, not `window.location`: in the
            launcher that is the shell's own `index.html`. */}
        <MewButton size="sm" icon={done === "link" ? "check" : "link"} onClick={() => copy("link", nav.shareUrl("codex", nav.hash))}>{done === "link" ? t("fiche.shareCopied") : t("fiche.share")}</MewButton>
        <MewButton size="sm" icon={done === "id" ? "check" : "copy"} title={rec.id} onClick={() => copy("id", rec.id)}>{done === "id" ? t("common.copied") : t("fiche.copyId")}</MewButton>
      </div>
    </article>
  )
}

/** What the sheet's place says before anything is open. */
export function MewSheetHint() {
  const t = useToolT(MEWGENICS_NS)
  return (
    <div className="mp-hint">
      <h3>{t("fiche.pickOne")}</h3>
      <p>{t("fiche.pickLead")}</p>
      <ul>
        <li><kbd className="mp-kbd">/</kbd> {t("roster.kbdSearch")}</li>
        <li><kbd className="mp-kbd">↑</kbd> <kbd className="mp-kbd">↓</kbd> {t("roster.kbdStep")}</li>
        <li><kbd className="mp-kbd">←</kbd> <kbd className="mp-kbd">→</kbd> {t("roster.kbdCategory")}</li>
        <li><kbd className="mp-kbd">Esc</kbd> {t("roster.kbdClose")}</li>
      </ul>
    </div>
  )
}
