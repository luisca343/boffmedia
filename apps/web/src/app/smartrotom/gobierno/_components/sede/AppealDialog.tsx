"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useCreateApelacion } from "../../_hooks/queries"
import type { TramiteMulta } from "../../_types"
import { AreaField, Dialog } from "../boletin"

/** The shortest appeal the server accepts as an explanation. */
export const GROUNDS_MIN = 20

/**
 * Appeal one fine. It is only opened for a fine the server says is appealable (`canAppeal`); when
 * it is not, the screen prints the server's reason instead of offering this. The grounds need
 * {GROUNDS_MIN} characters, and the error says so beside the field.
 */
export function AppealDialog({ multa, onClose, onDone }: { multa: TramiteMulta; onClose: () => void; onDone: (code: string) => void }) {
  const t = useTranslations("boletin.sede.appeal")
  const appeal = useCreateApelacion()
  const [grounds, setGrounds] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (grounds.trim().length < GROUNDS_MIN) {
      setFieldError(t("groundsShort", { min: GROUNDS_MIN }))
      return
    }
    setFieldError(null)
    try {
      const created = await appeal.mutateAsync({ multaId: multa.id, grounds: grounds.trim() })
      onDone(created.code)
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: multa.code })}
      title={t("title")}
      intro={t("intro")}
      okLabel={t("ok")}
      busy={appeal.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <AreaField
        label={t("groundsLabel")}
        value={grounds}
        onChange={(v) => {
          setGrounds(v)
          if (fieldError && v.trim().length >= GROUNDS_MIN) setFieldError(null)
        }}
        placeholder={t("groundsPlaceholder")}
        error={fieldError}
      />
    </Dialog>
  )
}
