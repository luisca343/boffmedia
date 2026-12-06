"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import type { ChangelogAdminItemEntity, ChangelogTranslationInputDto, CreateChangelogDto, UpdateChangelogDto } from "@boffmedia/shared"
import { Button, CAPTION, ChangelogFeed, Field, Icon, Input, LoadingState, Seg, Select, Textarea, type Tone } from "@boffmedia/ui"
import { cn } from "@/lib/utils"

import {
  ChangelogAdminService,
  type AdminChangelogPlatform,
  type AdminChangelogProduct,
} from "@/services/api/boffmedia/changelogAdminService"
import { AvAlert, AvPanel, AvPill, AvSectionHead } from "../_components/ui/av-kit"

type Locale = "es" | "en"
type TranslationStatus = "draft" | "translated" | "reviewed"
type CtaProduct = AdminChangelogProduct
type CtaPlatform = AdminChangelogPlatform

type TranslationDraft = {
  locale: Locale
  title: string
  summary: string
  body: string
  ctaLabel: string
  status: TranslationStatus
}

type CtaDraft = {
  product: CtaProduct
  platform: CtaPlatform
  url: string
}

type Draft = {
  product: AdminChangelogProduct
  platform: AdminChangelogPlatform
  version: string
  translations: Record<Locale, TranslationDraft>
  ctas: CtaDraft[]
}

const PRODUCTS: AdminChangelogProduct[] = ["boffmedia", "smartrotom", "all"]
const PLATFORMS: AdminChangelogPlatform[] = ["all", "web", "desktop"]
const LOCALES: Locale[] = ["es", "en"]
const TRANSLATION_STATUSES: TranslationStatus[] = ["draft", "translated", "reviewed"]

function emptyTranslation(locale: Locale): TranslationDraft {
  return { locale, title: "", summary: "", body: "", ctaLabel: "", status: "draft" }
}

function emptyDraft(): Draft {
  return {
    product: "boffmedia",
    platform: "web",
    version: "",
    translations: { es: emptyTranslation("es"), en: emptyTranslation("en") },
    ctas: [],
  }
}

function draftFromRow(row: ChangelogAdminItemEntity): Draft {
  const translations = { es: emptyTranslation("es"), en: emptyTranslation("en") }
  for (const translation of row.translations) {
    if (translation.locale !== "es" && translation.locale !== "en") continue
    translations[translation.locale] = {
      locale: translation.locale,
      title: translation.title,
      summary: translation.summary ?? "",
      body: translation.body,
      ctaLabel: translation.ctaLabel ?? "",
      status: translation.status as TranslationStatus,
    }
  }
  return {
    product: row.product as AdminChangelogProduct,
    platform: row.platform as AdminChangelogPlatform,
    version: row.version ?? "",
    translations,
    ctas: row.ctas.map((cta) => ({
      product: cta.product as CtaProduct,
      platform: cta.platform as CtaPlatform,
      url: cta.url,
    })),
  }
}

function toInput(draft: Draft): CreateChangelogDto {
  const translations: ChangelogTranslationInputDto[] = LOCALES.map((locale) => {
    const value = draft.translations[locale]
    return {
      locale: value.locale,
      title: value.title,
      summary: value.summary || undefined,
      body: value.body,
      ctaLabel: value.ctaLabel || undefined,
      status: value.status,
    } as ChangelogTranslationInputDto
  }).filter((translation) => translation.title.trim() || translation.body.trim())
  return {
    product: draft.product as CreateChangelogDto["product"],
    platform: draft.platform as CreateChangelogDto["platform"],
    version: draft.version.trim() || undefined,
    translations,
    ctas: draft.ctas.map((cta) => ({
      product: cta.product as "boffmedia" | "smartrotom" | "all",
      platform: cta.platform as "all" | "web" | "desktop",
      url: cta.url,
    })) as CreateChangelogDto["ctas"],
  }
}

function statusTone(status: string): Tone {
  if (status === "published") return "ok"
  if (status === "unpublished") return "warn"
  return "neutral"
}

export function ChangelogAdmin() {
  const t = useTranslations("admin.changelog")
  const [rows, setRows] = useState<ChangelogAdminItemEntity[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [locale, setLocale] = useState<Locale>("es")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const selected = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? null,
    [rows, selectedId],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await ChangelogAdminService.list()
      if (!response.success || !response.data) {
        setError(response.userMessage ?? t("loadFailed"))
        return
      }
      setRows(response.data)
      setSelectedId((current) => current && response.data?.some((row) => row.id === current) ? current : null)
    } catch {
      setError(t("loadFailed"))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const choose = (row: ChangelogAdminItemEntity) => {
    setSelectedId(row.id)
    setDraft(draftFromRow(row))
    setLocale("es")
    setNotice(null)
  }

  const createNew = () => {
    setSelectedId(null)
    setDraft(emptyDraft())
    setLocale("es")
    setNotice(null)
    setError(null)
  }

  const updateTranslation = (key: keyof TranslationDraft, value: string) => {
    setDraft((current) => ({
      ...current,
      translations: {
        ...current.translations,
        [locale]: { ...current.translations[locale], [key]: value },
      },
    }))
  }

  const save = async () => {
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const input = toInput(draft)
      const response = selectedId
        ? await ChangelogAdminService.update(selectedId, input as UpdateChangelogDto)
        : await ChangelogAdminService.create(input)
      if (!response.success || !response.data) {
        setError(response.userMessage ?? t("saveFailed"))
        return
      }
      setRows((current) => {
        const next = current.filter((row) => row.id !== response.data?.id)
        return [response.data!, ...next]
      })
      setSelectedId(response.data.id)
      setDraft(draftFromRow(response.data))
      setNotice(t("saved"))
    } catch {
      setError(t("saveFailed"))
    } finally {
      setSaving(false)
    }
  }

  const runAction = async (action: "publish" | "unpublish" | "delete") => {
    if (!selectedId) return
    if (action === "delete" && !window.confirm(t("confirmDelete"))) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      if (action === "delete") {
        const response = await ChangelogAdminService.remove(selectedId)
        if (!response.success) {
          setError(response.userMessage ?? t("actionFailed"))
          return
        }
        setRows((current) => current.filter((row) => row.id !== selectedId))
        createNew()
        setNotice(t("deleted"))
        return
      }
      const response = action === "publish"
        ? await ChangelogAdminService.publish(selectedId)
        : await ChangelogAdminService.unpublish(selectedId)
      if (!response.success || !response.data) {
        setError(response.userMessage ?? t("actionFailed"))
        return
      }
      setRows((current) => [response.data!, ...current.filter((row) => row.id !== selectedId)])
      setDraft(draftFromRow(response.data))
      setNotice(t(action === "publish" ? "published" : "unpublished"))
    } catch {
      setError(t("actionFailed"))
    } finally {
      setSaving(false)
    }
  }

  const addCta = () => {
    setDraft((current) => ({
      ...current,
      ctas: [...current.ctas, { product: "all", platform: "all", url: "" }],
    }))
  }

  const updateCta = (index: number, key: keyof CtaDraft, value: string) => {
    setDraft((current) => ({
      ...current,
      ctas: current.ctas.map((cta, i) => i === index ? { ...cta, [key]: value } as CtaDraft : cta),
    }))
  }

  return (
    <div className="space-y-6">
      <AvSectionHead
        title={t("title")}
        description={t("description")}
        actions={<Button type="button" onClick={createNew} icon="plus" variant="pri" size="sm">{t("newEntry")}</Button>}
      />

      {error && <AvAlert tone="bad">{error}</AvAlert>}
      {notice && <AvAlert tone="ok">{notice}</AvAlert>}

      <div className="grid gap-5 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <AvPanel
          title={t("title")}
          icon="list"
          aside={<AvPill tone="neutral">{rows.length}</AvPill>}
          bodyClassName="p-0"
        >
      <div className="max-h-[42rem] overflow-y-auto bg-base-2 p-2.5 bm-scroll">
            {loading && (
              <LoadingState size="panel" title={t("loading")} />
            )}
            {!loading && rows.length === 0 && <p className="p-4 text-14 text-txt-muted">{t("selectEntry")}</p>}
            {rows.map((row) => {
              const spanish = row.translations.find((translation) => translation.locale === "es")
              const selectedRow = selectedId === row.id
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => choose(row)}
                  aria-current={selectedRow ? "true" : undefined}
                  className={cn(
                    "group relative mb-2 flex min-h-[4.75rem] w-full items-center gap-3 overflow-hidden border border-solid p-3 text-left transition-[border-color,background,transform] last:mb-0 focus-inset",
                    selectedRow
                      ? "border-accent bg-accent-soft shadow-[inset_3px_0_0_var(--accent)]"
                      : "border-line bg-panel hover:-translate-y-px hover:border-accent-line hover:bg-panel-2",
                  )}
                >
                  <span className={cn(
                    "grid h-10 w-10 shrink-0 place-items-center border border-solid bg-base-2",
                    selectedRow ? "border-accent text-accent" : "border-line-2 text-txt-dim",
                  )}>
                    <Icon name="book" size={17} />
                  </span>
                  <span className="min-w-0 flex-1 py-0.5">
                    <span className="flex min-w-0 items-start gap-2">
                      <span className="min-w-0 flex-1 truncate font-display text-13 font-bold uppercase text-txt">{spanish?.title || `#${row.id}`}</span>
                      <AvPill tone={statusTone(row.status)}>{t(row.status === "published" ? "publishedStatus" : row.status === "unpublished" ? "unpublishedStatus" : "draft")}</AvPill>
                    </span>
                    <span className={cn(CAPTION, "mt-1 block truncate text-txt-dim")}>{t(row.product)} · {t(row.platform)}</span>
                  </span>
                  <Icon name="arrow" size={14} className="shrink-0 text-txt-dim transition-transform duration-med group-hover:translate-x-0.5 group-hover:text-accent" />
                </button>
              )
            })}
          </div>
        </AvPanel>

        <AvPanel className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <p className={cn(CAPTION, "text-accent")}>{selected ? t("editEntry") : t("newEntry")}</p>
              <h2 className="mt-1 font-display text-20/7 font-bold uppercase text-txt">{selected ? `#${selected.id}` : t("newEntry")}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {selected?.status === "draft" && <Button type="button" size="sm" variant="danger" disabled={saving} onClick={() => void runAction("delete")}>{t("delete")}</Button>}
              {selected && selected.status === "published" && <Button type="button" size="sm" disabled={saving} onClick={() => void runAction("unpublish")}>{t("unpublish")}</Button>}
              {selected && selected.status !== "published" && <Button type="button" size="sm" variant="pri" disabled={saving} onClick={() => void runAction("publish")}>{t("publish")}</Button>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Select label={t("product")} value={draft.product} onChange={(value) => setDraft((current) => ({ ...current, product: value as AdminChangelogProduct }))} options={PRODUCTS.map((value) => ({ value, label: t(value) }))} />
            <Select label={t("platform")} value={draft.platform} onChange={(value) => setDraft((current) => ({ ...current, platform: value as AdminChangelogPlatform }))} options={PLATFORMS.map((value) => ({ value, label: t(value) }))} />
            <Field label={t("version")}><Input value={draft.version} onChange={(event) => setDraft((current) => ({ ...current, version: event.target.value }))} maxLength={32} /></Field>
          </div>

          <div className="mt-7 flex items-center gap-2 border-b border-line pb-2">
            <span className={cn(CAPTION, "mr-2 text-txt-dim")}>{t("translations")}</span>
            <Seg
              aria-label={t("translations")}
              value={locale}
              onChange={(value) => setLocale(value as Locale)}
              options={LOCALES.map((value) => ({ value, label: value === "es" ? t("spanish") : t("english") }))}
            />
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <Field label={t("titleLabel")}><Input value={draft.translations[locale].title} onChange={(event) => updateTranslation("title", event.target.value)} maxLength={255} /></Field>
              <Field label={t("summaryLabel")}><Input value={draft.translations[locale].summary} onChange={(event) => updateTranslation("summary", event.target.value)} /></Field>
              <Field label={t("ctaLabel")}><Input value={draft.translations[locale].ctaLabel} onChange={(event) => updateTranslation("ctaLabel", event.target.value)} maxLength={255} /></Field>
              <Field label={t("bodyLabel")}><Textarea value={draft.translations[locale].body} onChange={(event) => updateTranslation("body", event.target.value)} rows={15} className="font-mono text-14/6" /></Field>
              <Select label={`${t("translations")} - ${t("status")}`} value={draft.translations[locale].status} onChange={(value) => updateTranslation("status", value)} options={TRANSLATION_STATUSES.map((value) => ({ value, label: value === "reviewed" ? t("reviewed") : value === "translated" ? t("translated") : t("draft") }))} />
            </div>
            <div className="min-w-0">
              <p className={cn(CAPTION, "mb-3 text-txt-dim")}>{t("preview")}</p>
              <ChangelogFeed
                compact
                items={[{
                  id: "preview",
                  title: draft.translations[locale].title || "...",
                  version: draft.version.trim() ? `${t("version")} ${draft.version.trim()}` : undefined,
                  platform: t(draft.platform),
                  summary: draft.translations[locale].summary || undefined,
                  body: draft.translations[locale].body || "...",
                }]}
              />
            </div>
          </div>

          <div className="mt-7 border-t border-line pt-5">
            <div className="mb-3 flex items-center justify-between gap-3"><h3 className="font-display text-14/5 font-bold uppercase text-txt">{t("ctas")}</h3><Button type="button" size="sm" onClick={addCta}>{t("addCta")}</Button></div>
            <div className="space-y-3">
              {draft.ctas.map((cta, index) => (
                <div key={`${index}-${cta.product}-${cta.platform}`} className="grid gap-2 border border-line bg-base-2 p-3 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
                  <Select size="sm" label={t("ctaProduct")} value={cta.product} onChange={(value) => updateCta(index, "product", value)} options={PRODUCTS.map((value) => ({ value, label: t(value) }))} />
                  <Select size="sm" label={t("ctaPlatform")} value={cta.platform} onChange={(value) => updateCta(index, "platform", value)} options={PLATFORMS.map((value) => ({ value, label: t(value) }))} />
                  <Field label={t("ctaUrl")}><Input size="sm" value={cta.url} onChange={(event) => updateCta(index, "url", event.target.value)} maxLength={512} /></Field>
                  <Button type="button" size="sm" variant="danger" onClick={() => setDraft((current) => ({ ...current, ctas: current.ctas.filter((_, i) => i !== index) }))}>{t("removeCta")}</Button>
                </div>
              ))}
              {draft.ctas.length === 0 && <p className="text-14 text-txt-muted">{t("selectEntry")}</p>}
            </div>
          </div>

          <div className="mt-7 flex justify-end border-t border-line pt-5"><Button type="button" variant="pri" disabled={saving} onClick={() => void save()}>{saving ? t("saving") : selected ? t("save") : t("create")}</Button></div>
        </AvPanel>
      </div>
    </div>
  )
}
