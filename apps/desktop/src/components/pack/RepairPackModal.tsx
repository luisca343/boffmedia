import { Button, Modal } from "@boffmedia/ui"

import { useT } from "../../i18n"

/** Confirmation before repairing a MINECRAFT pack. Repair deletes every mod and
 *  config file, including the ones the player added, so the copy says so, says a
 *  copy is saved first (Backups tab) and what is not touched. `onConfirm` is the
 *  only path to the repair; close, Esc and an outside click call `onClose` and
 *  nothing else. Emulator packs never open this: their repair keeps the player's
 *  files and takes no copy. */
export function RepairPackModal({
  open,
  name,
  onClose,
  onConfirm,
}: {
  open: boolean
  name: string
  onClose: () => void
  onConfirm: () => void
}) {
  const t = useT("packs")

  return (
    <Modal open={open} onClose={onClose} title={t("repairTitle", { name })}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-txt-muted">{t("repairWarning")}</p>
        <p className="text-xs text-txt-dim">{t("repairBackup")}</p>
        <p className="text-xs text-txt-dim">{t("repairKeeps")}</p>
        <div className="flex justify-end gap-2">
          <Button size="sm" onClick={onClose}>
            {t("cancelButton")}
          </Button>
          <Button size="sm" variant="danger" icon="refresh" onClick={onConfirm}>
            {t("repairConfirmButton")}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
