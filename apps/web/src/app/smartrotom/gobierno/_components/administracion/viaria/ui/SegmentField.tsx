"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { SelectField } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { byCode } from "@/app/smartrotom/gobierno/_utils/viaria/names"
import type { Names } from "./names"

/** Chooses one stretch of road by its code and its two ends. */
export function SegmentField({ net, names, value, onChange, error }: { net: Network; names: Names; value: string; onChange: (id: string) => void; error?: string }) {
  const t = useTranslations("boletin.viaria.segmentField")
  const options = React.useMemo(
    () =>
      net.segments
        .map((s) => ({ value: s.id, code: names.code(s), text: names.segment(s.id) }))
        .sort((a, b) => byCode(a.code, b.code) || a.text.localeCompare(b.text, "es"))
        .map(({ value, code, text }) => ({ value, label: code ? `${code} · ${text}` : text })),
    [net, names],
  )
  return <SelectField label={t("label")} value={value} onChange={onChange} error={error} options={[{ value: "", label: t("choose") }, ...options]} />
}
