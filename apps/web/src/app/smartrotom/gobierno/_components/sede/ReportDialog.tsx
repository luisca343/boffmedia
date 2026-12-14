"use client"

import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { GobiernoService } from "@/services/api/smartrotom/gobiernoService"
import { userMessageFrom } from "@/services/boffAPI"
import { useCreateDenuncia, useZonas, gobKeys } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Ciudadano, Paged } from "../../_types"
import { townName } from "../../_utils/format"
import { AreaField, Dialog, PersonField, SegField, SelectField, TextField } from "../boletin"

/** The shortest story the server's reviewers can act on. */
export const STORY_MIN = 20
const CATEGORIES = ["griefing", "theft", "dispute", "harassment", "other"] as const
/** Select value for «fuera de los pueblos»: sent as no town at all. */
const ROUTES = "__routes"

/** Census search for the accused: waits for two letters and for the typing to pause. */
export function useCensusSearch(text: string) {
  const [term, setTerm] = useState("")
  useEffect(() => {
    const id = setTimeout(() => setTerm(text.trim()), 250)
    return () => clearTimeout(id)
  }, [text])
  const q = { search: term, pageSize: 6 }
  return useQuery({
    queryKey: gobKeys.censo(q),
    enabled: term.length >= 2,
    queryFn: () => GobiernoService.censo(q) as Promise<Paged<Ciudadano>>,
  })
}

/**
 * Present a report in three steps (what, where, who). The reporter is the session: the dialog never
 * asks for it, and it promises the accused will not see it. Errors sit beside their field.
 */
export function ReportDialog({
  onClose,
  onDone,
  initialTown,
  initialPlot,
}: {
  onClose: () => void
  onDone: (code: string) => void
  /** Prefill from a plot on the Mapa: its town and number. */
  initialTown?: string
  initialPlot?: number
}) {
  const t = useTranslations("boletin.sede.report")
  const { uuid } = useGobMe()
  const create = useCreateDenuncia()
  const zonas = useZonas()

  const [step, setStep] = useState(1)
  const [category, setCategory] = useState<string>("griefing")
  const [story, setStory] = useState("")
  const [town, setTown] = useState<string | null>(initialTown ?? null)
  const [plot, setPlot] = useState(initialPlot ? String(initialPlot) : "")
  const [accused, setAccused] = useState<{ uuid: string; name: string } | null>(null)
  const [query, setQuery] = useState("")
  const [errors, setErrors] = useState<{ story?: string; plot?: string }>({})
  const [blockError, setBlockError] = useState<string | null>(null)

  const census = useCensusSearch(query)
  const results = (census.data?.items ?? []).filter((c) => c.uuid !== uuid)

  const towns = useMemo(() => {
    const seen = new Set<string>()
    for (const z of zonas.data ?? []) if (z.town) seen.add(z.town)
    return [...seen].sort()
  }, [zonas.data])
  const townValue = town ?? towns[0] ?? ROUTES
  const townOptions = [...towns.map((raw) => ({ value: raw, label: townName(raw) })), { value: ROUTES, label: t("townRoutes") }]

  const digits = plot.trim()

  const next = () => {
    if (step === 1) {
      if (story.trim().length < STORY_MIN) {
        setErrors({ story: t("storyShort", { min: STORY_MIN }) })
        return
      }
      setErrors({})
      setStep(2)
      return
    }
    if (digits && !/^\d+$/.test(digits)) {
      setErrors({ plot: t("plotDigits") })
      return
    }
    setErrors({})
    setStep(3)
  }

  const submit = async () => {
    setErrors({})
    setBlockError(null)
    try {
      const created = await create.mutateAsync({
        category,
        description: story.trim(),
        ...(townValue !== ROUTES && { town: townValue }),
        ...(digits && { plotNumber: Number(digits) }),
        ...(accused && { accusedUuid: accused.uuid }),
      })
      onDone(created.code)
      onClose()
    } catch (e) {
      setBlockError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      wide
      kicker={t("kicker")}
      title={t("title")}
      step={{ current: step, total: 3 }}
      okLabel={step < 3 ? t("next") : t("ok")}
      busy={create.isPending}
      blockError={blockError}
      onBack={step > 1 ? () => setStep(step - 1) : undefined}
      onOk={step < 3 ? next : () => void submit()}
      onClose={onClose}
    >
      {step === 1 ? (
        <>
          <SegField
            label={t("categoryLabel")}
            value={category}
            onChange={setCategory}
            options={CATEGORIES.map((c) => ({ value: c, label: t(`categories.${c}`) }))}
          />
          <AreaField
            label={t("storyLabel")}
            value={story}
            onChange={(v) => {
              setStory(v)
              if (errors.story && v.trim().length >= STORY_MIN) setErrors({})
            }}
            placeholder={t("storyPlaceholder")}
            error={errors.story}
          />
        </>
      ) : step === 2 ? (
        <>
          <SelectField label={t("townLabel")} value={townValue} onChange={setTown} options={townOptions} />
          <TextField
            label={t("plotLabel")}
            value={plot}
            onChange={setPlot}
            placeholder={t("plotPlaceholder")}
            error={errors.plot}
          />
        </>
      ) : (
        <>
          <PersonField
            label={t("accusedLabel")}
            hint={t("accusedHint")}
            placeholder={t("accusedPlaceholder")}
            selected={accused?.name ?? null}
            query={query}
            onQueryChange={setQuery}
            results={results.map((c) => ({ name: c.username }))}
            onPick={(name) => {
              const hit = results.find((c) => c.username === name)
              if (hit) setAccused({ uuid: hit.uuid, name: hit.username })
            }}
            onClear={() => setAccused(null)}
          />
        </>
      )}
    </Dialog>
  )
}
