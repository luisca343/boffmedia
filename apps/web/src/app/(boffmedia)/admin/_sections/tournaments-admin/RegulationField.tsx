"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Field, Select, Button } from "@boffmedia/ui"
import { TournamentsService } from "@/services/api/boffmedia/tournamentsService"

export function RegulationField({
  value,
  onChange,
  locked,
}: {
  value: string
  onChange: (v: string) => void
  locked?: boolean
}) {
  const t = useTranslations("tournaments")
  const [formats, setFormats] = useState<{ id: string; label: string }[]>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let current = true
    TournamentsService.regulations()
      .then((r) => {
        if (current) setFormats(r.data ?? [])
      })
      .catch(() => {
        if (current) setFormats([])
      })
    return () => {
      current = false
    }
  }, [attempt])
  return (
    <Field label={t("vgcFormat")} hint={t(locked ? "lockedFormat" : "formatAdvice")}>
      {locked ? (
        <span>{formats?.find((f) => f.id === value)?.label ?? (value || t("noFormat"))}</span>
      ) : formats?.length === 0 ? (
        <Button onClick={() => retry((i) => i + 1)}>{t("retryFormats")}</Button>
      ) : (
        <Select
          value={value}
          onChange={onChange}
          options={[
            { value: "", label: t("noFormat") },
            ...(formats ?? []).map((f) => ({ value: f.id, label: f.label })),
          ]}
        />
      )}
    </Field>
  )
}
