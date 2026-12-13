"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { PartialSaveError, useCreateObra, useSaveEspecies } from "../../_hooks/queries"
import type { Especie, Evento } from "../../_types"
import { RARITY_PTS, RARITY_TIERS, wholeNumber } from "../../_utils/eventos"
import { townName } from "../../_utils/format"
import { AreaField, Button, Dialog, SelectField, TextField } from "../boletin"
import { useShell } from "../shell/ShellContext"

/** Register an obra in a build challenge: which town built what. The Alcalde's; the server refuses anyone else and a closed event. */
export function ObraDialog({ evento, onClose }: { evento: Evento; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.publicar.eventos.obraForm")
  const shell = useShell()
  const create = useCreateObra()
  const [town, setTown] = useState("")
  const [buildName, setBuildName] = useState("")
  const [description, setDescription] = useState("")
  const [errors, setErrors] = useState<Partial<Record<"town" | "buildName", string>>>({})
  const [blockError, setBlockError] = useState<string | null>(null)

  const submit = async () => {
    setBlockError(null)
    const next: typeof errors = {}
    if (!town.trim()) next.town = t("townRequired")
    if (!buildName.trim()) next.buildName = t("nameRequired")
    setErrors(next)
    if (Object.keys(next).length > 0) return
    try {
      const saved = await create.mutateAsync({
        eventoId: evento.id,
        town: town.trim(),
        buildName: buildName.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
      })
      shell.flash(t("saved", { name: saved.buildName, town: townName(saved.town) }))
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker", { code: evento.code })} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={create.isPending} blockError={blockError} onOk={() => void submit()} onClose={onClose}>
      <TextField label={t("town")} value={town} onChange={setTown} maxLength={64} placeholder={t("townPlaceholder")} hint={t("townHint")} error={errors.town} />
      <TextField label={t("name")} value={buildName} onChange={setBuildName} maxLength={255} placeholder={t("namePlaceholder")} error={errors.buildName} />
      <AreaField label={t("description")} value={description} onChange={setDescription} placeholder={t("descriptionPlaceholder")} />
    </Dialog>
  )
}

type NewRow = { key: number; name: string; rarity: string; pts: string }

/**
 * A hunt's species table. The saved rows can only be removed (the server keeps them as they were
 * entered); new rows carry a name, a rarity and its points. Nothing is sent until «Guardar»: the
 * removals first, then the additions.
 */
export function EspeciesDialog({ evento, especies, onClose }: { evento: Evento; especies: Especie[]; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.publicar.eventos.especiesForm")
  const shell = useShell()
  const save = useSaveEspecies()
  const [removed, setRemoved] = useState<number[]>([])
  const [rows, setRows] = useState<NewRow[]>([])
  const [nextKey, setNextKey] = useState(1)
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [blockError, setBlockError] = useState<string | null>(null)

  const kept = especies.filter((s) => !removed.includes(s.id))
  const addRow = () => {
    setRows((r) => [...r, { key: nextKey, name: "", rarity: RARITY_TIERS[0], pts: String(RARITY_PTS[RARITY_TIERS[0]]) }])
    setNextKey((k) => k + 1)
  }
  const patch = (key: number, change: Partial<NewRow>) => {
    setRows((r) => r.map((x) => (x.key === key ? { ...x, ...change } : x)))
    setErrors({})
  }

  const submit = async () => {
    setBlockError(null)
    const next: Record<number, string> = {}
    const names = new Set(kept.map((s) => s.name.trim().toLowerCase()))
    for (const r of rows) {
      const name = r.name.trim()
      if (!name) next[r.key] = t("nameRequired")
      else if (names.has(name.toLowerCase())) next[r.key] = t("duplicate")
      else if (wholeNumber(r.pts) === null) next[r.key] = t("ptsWhole")
      names.add(name.toLowerCase())
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return
    if (removed.length === 0 && rows.length === 0) {
      setBlockError(t("nothing"))
      return
    }
    try {
      await save.mutateAsync({ eventoId: evento.id, remove: removed, add: rows.map((r) => ({ name: r.name.trim(), rarity: r.rarity, rarityPts: wholeNumber(r.pts) as number })) })
      shell.flash(t("saved", { code: evento.code }))
      onClose()
    } catch (e) {
      if (e instanceof PartialSaveError) {
        shell.flash(t("partial", { code: evento.code }))
        onClose()
        return
      }
      setBlockError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog wide kicker={t("kicker", { code: evento.code })} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={save.isPending} blockError={blockError} onOk={() => void submit()} onClose={onClose}>
      {kept.length === 0 && rows.length === 0 && <p className="mut">{t("none")}</p>}
      {kept.map((s) => (
        <div key={s.id} className="line" style={{ gridTemplateColumns: "minmax(0, 1fr) 140px 70px auto", padding: "7px 0", alignItems: "center" }}>
          <span className="gb-b">{s.name}</span>
          <span className="mut">{s.rarity}</span>
          <span className="num" style={{ textAlign: "right" }}>
            {s.rarityPts}
          </span>
          <Button size="sm" aria-label={t("removeNamed", { name: s.name })} onClick={() => setRemoved((r) => [...r, s.id])}>
            {t("remove")}
          </Button>
        </div>
      ))}
      {rows.map((r, i) => (
        <div key={r.key} style={{ display: "grid", gap: 8, padding: "10px 0", borderTop: "1px solid var(--line, rgba(0,0,0,.12))" }}>
          <TextField label={t("name", { n: i + 1 })} value={r.name} onChange={(v) => patch(r.key, { name: v })} maxLength={64} placeholder={t("namePlaceholder")} error={errors[r.key]} />
          <SelectField
            label={t("rarity")}
            value={r.rarity}
            onChange={(v) => patch(r.key, { rarity: v, pts: String(RARITY_PTS[v] ?? r.pts) })}
            options={RARITY_TIERS.map((x) => ({ value: x, label: x }))}
          />
          <TextField label={t("pts")} value={r.pts} onChange={(v) => patch(r.key, { pts: v })} hint={t("ptsHint")} />
          <div>
            <Button size="sm" onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}>
              {t("discard")}
            </Button>
          </div>
        </div>
      ))}
      <div>
        <Button size="sm" icon="plus" onClick={addRow}>
          {t("add")}
        </Button>
      </div>
    </Dialog>
  )
}
