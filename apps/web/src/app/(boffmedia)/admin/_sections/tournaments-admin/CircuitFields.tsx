"use client"
import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { USER_ROLES } from "@boffmedia/shared/roles"
import { useBoffSession } from "@/services/useBoffSession"
import { Field, Input, Select } from "@boffmedia/ui"
import {
  TournamentsService,
  type TournamentDetailApi,
  type TnPhaseInput,
} from "@/services/api/boffmedia/tournamentsService"

export function useCircuitAssignment(detail?: TournamentDetailApi) {
  const { session } = useBoffSession()
  const admin = session?.user.roles.includes(USER_ROLES.BOFF_ADMIN) ?? false
  const [form, setForm] = useState({
    vgcCircuit: detail?.vgcCircuit ?? "",
    vgcTier: detail?.vgcTier ?? "regional",
    vgcDivision: detail?.vgcDivision ?? "masters",
    vgcSeason: detail?.vgcSeason ?? 2027,
  })
  const [dirty, mark] = useState(false)
  const t = useTranslations("tournaments")
  const label = useTranslations("torneos.listing")
  const change = (patch: Partial<typeof form>) => {
    setForm((v) => ({ ...v, ...patch }))
    mark(true)
  }
  const assigned = !!form.vgcCircuit.trim()
  const fields = admin ? (
    <div className="grid gap-3">
      <Field label={t("circuitName")} hint={t("circuitHelp")}>
        <Input
          maxLength={100}
          value={form.vgcCircuit}
          onChange={(e) => change({ vgcCircuit: e.target.value })}
        />
      </Field>
      {assigned && (
        <>
          <Field label={label("season")}>
            <Input
              type="number"
              min={2027}
              max={9999}
              value={form.vgcSeason || ""}
              onChange={(e) => change({ vgcSeason: Number(e.target.value) })}
            />
          </Field>
          <Field label={label("division")}>
            <Select
              value={form.vgcDivision}
              options={["junior", "senior", "masters"].map((value) => ({ value, label: label(value) }))}
              onChange={(vgcDivision) => change({ vgcDivision })}
            />
          </Field>
          <Field label={label("tier")}>
            <Select
              value={form.vgcTier}
              options={["challenge", "cup", "regional", "special", "international"].map((value) => ({
                value,
                label: label(value),
              }))}
              onChange={(vgcTier) => change({ vgcTier })}
            />
          </Field>
        </>
      )}
    </div>
  ) : assigned ? (
    <p>
      {form.vgcCircuit} · {form.vgcSeason} · {label(form.vgcDivision)} · {label(form.vgcTier)}
    </p>
  ) : null
  return {
    fields,
    assigned,
    body:
      admin && dirty
        ? assigned
          ? { ...form, vgcCircuit: form.vgcCircuit.trim() }
          : detail?.vgcCircuit
            ? { vgcCircuit: null, vgcSeason: null, vgcDivision: null, vgcTier: null }
            : {}
        : {},
  }
}

export function VgcPlan({ days, n }: { days: number; n: number }) {
  const t = useTranslations("tournaments")
  const [plan, set] = useState<TnPhaseInput[]>()
  useEffect(() => {
    let active = true
    set(undefined)
    if (n < 4) return
    const timer = setTimeout(() => {
      TournamentsService.template(days, n)
        .then((r) => {
          if (active) set(r.data ?? [])
        })
        .catch(() => {
          if (active) set([])
        })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [days, n])
  return (
    <div className="grid gap-2 border-l-2 border-accent pl-3 text-14" aria-live="polite">
      <b>{t("vgcPreset")}</b>
      {plan?.map((p) => (
        <div key={p.name}>
          {p.name}
          {p.rounds && " · " + t("roundsN", { count: p.rounds })}
          {p.advanceType &&
            " · " +
              (p.advanceType === "min_points"
                ? t("advanceText.minPoints", { count: p.advanceCount ?? 0 })
                : p.advanceType === "asymmetric"
                  ? t("advanceText.asymmetric", { count: p.advanceCount ?? 0 })
                  : t("advanceText.topN", { count: p.advanceCount ?? 0 }))}
        </div>
      ))}
      {plan?.length === 0 && <span>{t("planUnavailable")}</span>}
      <p className="text-txt-muted">{t("planAttendance")}</p>
    </div>
  )
}
