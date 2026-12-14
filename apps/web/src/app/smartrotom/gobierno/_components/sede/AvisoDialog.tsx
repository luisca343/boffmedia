"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useCreateAviso } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Buscado } from "../../_types"
import { AreaField, Dialog, TextField } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"

/** The shortest place and sighting the server accepts. Mirrors CreateAvisoDto. */
export const PLACE_MIN = 4
export const TEXT_MIN = 10

/**
 * Report a sighting of a wanted person: where, and what was seen. The sender is the session. The
 * dialog opens with the warning first (do not approach, only an officer may detain: Art. 4.3) and
 * promises that the wanted person never learns who reported. Errors sit beside their field.
 */
export function AvisoDialog({ buscado, onClose, onDone }: { buscado: Buscado; onClose: () => void; onDone: (code: string) => void }) {
  const t = useTranslations("boletin.sede.sebusca.aviso")
  const tl = useTranslations("boletin.locks")
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const create = useCreateAviso()
  const [place, setPlace] = useState("")
  const [text, setText] = useState("")
  const [errors, setErrors] = useState<{ place?: string; text?: string }>({})
  const [blockError, setBlockError] = useState<string | null>(null)
  const lock = citizenLock(me, { state: shell.offline ? tl("offlineAviso") : null })
  const lockNote = lockText(lock)

  const submit = async () => {
    setBlockError(null)
    const next: { place?: string; text?: string } = {}
    if (place.trim().length < PLACE_MIN) next.place = t("placeShort", { min: PLACE_MIN })
    if (text.trim().length < TEXT_MIN) next.text = t("textShort", { min: TEXT_MIN })
    setErrors(next)
    if (next.place || next.text) return
    try {
      const created = await create.mutateAsync({ id: buscado.id, place: place.trim(), text: text.trim() })
      onDone(created.code)
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: buscado.code })}
      title={t("title", { name: buscado.player.username })}
      okLabel={t("ok")}
      okDisabled={lock.off}
      okNote={lockNote}
      busy={create.isPending}
      blockError={blockError}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <div className="border border-[var(--i)] bg-[var(--g)] px-3.5 py-3">
        <div className="kick mb-1">{t("warnKicker")}</div>
        <p>{t("warn")}</p>
      </div>
      <TextField
        label={t("placeLabel")}
        value={place}
        onChange={(v) => {
          setPlace(v)
          if (errors.place && v.trim().length >= PLACE_MIN) setErrors((e) => ({ ...e, place: undefined }))
        }}
        placeholder={t("placePlaceholder")}
        maxLength={128}
        error={errors.place}
      />
      <AreaField
        label={t("textLabel")}
        value={text}
        onChange={(v) => {
          setText(v)
          if (errors.text && v.trim().length >= TEXT_MIN) setErrors((e) => ({ ...e, text: undefined }))
        }}
        placeholder={t("textPlaceholder")}
        maxLength={1000}
        hint={t("privacy")}
        error={errors.text}
      />
    </Dialog>
  )
}
