import { Banner, Button, Icon, Modal, type IconName } from "@boffmedia/ui"
import type { ReactNode } from "react"

import { useT } from "../../i18n"
import type { PlayerChoices, PlayerProfileView } from "../../runtime"
import { groupChanges } from "./profileSummary"

type Label = (key: string, value: string) => string

/** Before → after, so a player confirms the change they are looking at. */
export function ReviewDialog({
  mode,
  view,
  before,
  after,
  label,
  warning,
  busy,
  onConfirm,
  onClose,
}: {
  mode: "apply" | "undo"
  view: PlayerProfileView
  before: PlayerChoices
  /** Changed keys only. */
  after: PlayerChoices
  label: Label
  warning?: string
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const t = useT("playerProfiles")
  const row = "grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_0.875rem_minmax(0,1fr)] items-center gap-2.5"
  const values = (key: string) => (
    <>
      <span className="break-words text-txt-muted">{label(key, before[key] ?? "")}</span>
      <Icon name="arrowRight" size={14} className="text-txt-dim" aria-hidden />
      <span className="break-words font-semibold text-txt">{label(key, after[key]!)}</span>
    </>
  )
  return (
    <Modal
      open
      onClose={onClose}
      title={t(mode === "undo" ? "undo" : "reviewTitle")}
      footer={
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t(mode === "undo" ? "cancel" : "keepEditing")}
          </Button>
          <Button size="sm" variant="pri" loading={busy} disabled={busy} onClick={onConfirm}>
            {t(mode === "undo" ? "undoAction" : "save")}
          </Button>
        </div>
      }
    >
      <p className="mb-3 text-14 text-txt-muted">{t(mode === "undo" ? "confirmUndo" : "confirm")}</p>
      {warning && (
        <Banner tone="warn" className="mb-3">
          {warning}
        </Banner>
      )}
      <ul className="text-14">
        {groupChanges(after, view).map((group) => (
          <li key={group.key} className="border-t border-line py-2.5">
            <div className={group.changed ? row : ""}>
              <span className="font-semibold text-txt">{t(group.key)}</span>
              {group.changed && values(group.key)}
            </div>
            {group.fine.map((key) => (
              <div key={key} className={row + " mt-1.5 text-13"}>
                <span className="pl-3 text-txt-muted">{t(key)}</span>
                {values(key)}
              </div>
            ))}
          </li>
        ))}
      </ul>
    </Modal>
  )
}

export function ShareDialog({
  busy,
  shareable,
  attached,
  onExport,
  onAttach,
  onDetach,
  onImport,
  onClose,
}: {
  busy: boolean
  shareable: boolean
  attached: boolean
  onExport: () => void
  onAttach: () => void
  onDetach: () => void
  onImport: () => void
  onClose: () => void
}) {
  const t = useT("playerProfiles")
  const row = (icon: IconName, title: string, text: string, actions: ReactNode) => (
    <li className="flex gap-3 border-t border-line py-4 first:border-t-0 first:pt-0 last:pb-0">
      <Icon name={icon} size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
      <div className="min-w-0 flex-1">
        <h4 className="text-15 font-semibold text-txt">{title}</h4>
        <p className="mb-3 mt-0.5 text-14 text-txt-muted">{text}</p>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
    </li>
  )
  return (
    <Modal open onClose={onClose} title={t("share")}>
      <ul>
        {row(
          "download",
          t("shareFile"),
          t("explain"),
          <Button size="sm" disabled={busy || !shareable} onClick={onExport}>
            {t("fileOut")}
          </Button>,
        )}
        {row(
          "package",
          t("sharePack"),
          t(attached ? "packAttached" : "packHint"),
          <>
            <Button size="sm" disabled={busy || !shareable} onClick={onAttach}>
              {t(attached ? "attachReplace" : "attach")}
            </Button>
            {attached && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={onDetach}>
                {t("detach")}
              </Button>
            )}
          </>,
        )}
        {row(
          "upload",
          t("shareIn"),
          t("importHint"),
          <Button size="sm" disabled={busy} onClick={onImport}>
            {t("fileIn")}
          </Button>,
        )}
      </ul>
    </Modal>
  )
}
