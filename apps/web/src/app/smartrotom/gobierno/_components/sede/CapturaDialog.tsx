"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useRegisterCaptura } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Especie, Evento } from "../../_types"
import type { Captura } from "../../_utils/eventos"
import { Dialog, SegField, SelectField, TextField } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"

type Errors = Partial<Record<"species" | "level" | "ivs" | "size", string>>

/** A decimal typed with a comma or a dot; null when it is not a non-negative number. */
const sizeOf = (text: string): number | null => {
  const n = Number(text.trim().replace(",", "."))
  return Number.isFinite(n) && n >= 0 ? n : null
}

/**
 * Register a capture in a live hunt. A player has ONE capture per hunt and the server keeps the BEST:
 * a new one replaces it only when it scores higher, and the dialog says so. The score is the
 * server's, from the event's weights; the form never computes it. Errors sit beside their field.
 */
export function CapturaDialog({
  evento,
  especies,
  current,
  onClose,
  onDone,
}: {
  evento: Evento
  especies: Especie[]
  current: Captura | null
  onClose: () => void
  onDone: (capture: Captura) => void
}) {
  const t = useTranslations("boletin.sede.eventos.capture")
  const tl = useTranslations("boletin.locks")
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const register = useRegisterCaptura()
  const [species, setSpecies] = useState(current?.species ?? especies[0]?.name ?? "")
  const [level, setLevel] = useState(current ? String(current.level) : "")
  const [ivs, setIvs] = useState(current ? String(current.ivsTotal) : "")
  const [size, setSize] = useState(current?.size != null ? String(current.size) : "")
  const [shiny, setShiny] = useState(current?.shiny ? "yes" : "no")
  const [errors, setErrors] = useState<Errors>({})
  const [blockError, setBlockError] = useState<string | null>(null)
  const lock = citizenLock(me, { state: shell.offline ? tl("offlineCapture") : null })

  const submit = async () => {
    setBlockError(null)
    const next: Errors = {}
    const lv = /^\d{1,3}$/.test(level.trim()) ? Number(level.trim()) : null
    const iv = /^\d{1,4}$/.test(ivs.trim()) ? Number(ivs.trim()) : null
    const sz = size.trim() === "" ? undefined : sizeOf(size)
    if (!species.trim()) next.species = t("speciesRequired")
    if (lv === null || lv < 1 || lv > 100) next.level = t("levelRange")
    if (iv === null) next.ivs = t("ivsWhole")
    if (sz === null) next.size = t("sizeNumber")
    setErrors(next)
    if (Object.keys(next).length > 0 || lv === null || iv === null || sz === null) return
    try {
      const saved = await register.mutateAsync({ eventoId: evento.id, species: species.trim(), level: lv, ivsTotal: iv, shiny: shiny === "yes", ...(sz !== undefined ? { size: sz } : {}) })
      onDone(saved)
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { title: evento.title })}
      title={t("title")}
      intro={current ? t("keepsBest", { species: current.species, score: current.score }) : t("intro")}
      okLabel={t("ok")}
      okDisabled={lock.off}
      okNote={lockText(lock)}
      busy={register.isPending}
      blockError={blockError}
      onOk={() => void submit()}
      onClose={onClose}
    >
      {especies.length > 0 ? (
        <SelectField label={t("species")} value={species} onChange={setSpecies} options={especies.map((s) => ({ value: s.name, label: s.name }))} error={errors.species} />
      ) : (
        <TextField label={t("species")} value={species} onChange={setSpecies} maxLength={64} hint={t("speciesFree")} error={errors.species} />
      )}
      <TextField label={t("level")} value={level} onChange={setLevel} placeholder="42" error={errors.level} />
      <TextField label={t("ivs")} value={ivs} onChange={setIvs} placeholder="155" hint={t("ivsHint")} error={errors.ivs} />
      <TextField label={t("size")} value={size} onChange={setSize} placeholder="1,8" hint={t("sizeHint")} error={errors.size} />
      <SegField
        label={t("shiny")}
        value={shiny}
        onChange={setShiny}
        options={[
          { value: "no", label: t("no") },
          { value: "yes", label: t("yes") },
        ]}
      />
    </Dialog>
  )
}
