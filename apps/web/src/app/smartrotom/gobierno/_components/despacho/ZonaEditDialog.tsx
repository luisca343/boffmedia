"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useCreateZona, useUpdateZona } from "../../_hooks/queries"
import type { Zona } from "../../_types"
import { ZONA_KINDS } from "../../_utils/catastro"
import { townName } from "../../_utils/format"
import { AreaField, Dialog, SelectField, TextField } from "../boletin"

/**
 * Create (`zona` null) or edit a zone's name, town, kind and rule. A zone groups plots for the
 * register; it has no boundary to draw. The rule is what citizens read on the Mapa. A blank name is refused
 * beside its field; any failure from the server shows once, inside the dialog.
 */
export function ZonaEditDialog({ zona, towns, onClose, onDone }: { zona: Zona | null; towns: readonly string[]; onClose: () => void; onDone: (name: string) => void }) {
  const t = useTranslations("boletin.despacho.catastro.dialogs.zona")
  const tk = useTranslations("boletin.catastro.kinds")
  const update = useUpdateZona()
  const create = useCreateZona()
  const pending = update.isPending || create.isPending
  const [name, setName] = useState(zona?.name ?? "")
  const [town, setTown] = useState(zona?.town ?? towns[0] ?? "")
  const [kind, setKind] = useState<string>(zona?.kind ?? ZONA_KINDS[0])
  const [rule, setRule] = useState(zona?.description ?? "")
  const [nameError, setNameError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // A town or kind the server holds that the lists do not know stays selectable, so saving never rewrites it by accident.
  const townList = [...new Set([...towns, ...(zona ? [zona.town] : [])])].sort()
  const kindList = [...new Set<string>([...ZONA_KINDS, ...(zona ? [zona.kind] : [])])]

  const submit = async () => {
    setError(null)
    if (name.trim() === "") {
      setNameError(t("nameRequired"))
      return
    }
    setNameError(null)
    try {
      if (zona) await update.mutateAsync({ id: zona.id, name: name.trim(), town, kind, description: rule.trim() })
      else await create.mutateAsync({ name: name.trim(), town, kind, ...(rule.trim() && { description: rule.trim() }) })
      onDone(name.trim())
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t(zona ? "failed" : "createFailed")))
    }
  }

  return (
    <Dialog kicker={t("kicker")} title={zona ? t("title") : t("createTitle")} intro={zona ? t("intro") : t("createIntro")} okLabel={zona ? t("ok") : t("createOk")} busy={pending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <TextField label={t("name")} value={name} onChange={setName} maxLength={128} error={nameError} />
      <SelectField label={t("town")} value={town} onChange={setTown} options={townList.map((v) => ({ value: v, label: townName(v) }))} />
      <SelectField label={t("kind")} value={kind} onChange={setKind} options={kindList.map((v) => ({ value: v, label: tk.has(v) ? tk(v) : v }))} />
      <AreaField label={t("rule")} value={rule} onChange={setRule} placeholder={t("rulePlaceholder")} hint={t("ruleHint")} />
    </Dialog>
  )
}
