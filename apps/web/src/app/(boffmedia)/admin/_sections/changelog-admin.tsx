"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import type { ChangelogAdminItemEntity, ChangelogTranslationInputDto, CreateChangelogDto, UpdateChangelogDto } from "@boffmedia/shared"
import {
  Banner,
  Button,
  ChangelogFeed,
  ConfirmDialog,
  Empty,
  Field,
  Icon,
  IconButton,
  type IconName,
  Input,
  LoadingState,
  PackListItem,
  SearchInput,
  Select,
  StatusTag,
  Tabs,
  Textarea,
  toast,
} from "@boffmedia/ui"
import { cn } from "@/lib/utils"

import {
  ChangelogAdminService,
  type AdminChangelogPlatform,
  type AdminChangelogProduct,
} from "@/services/api/boffmedia/changelogAdminService"
import { AvFrame } from "../_components/ui/av-frame"
import { AvAction, AvStateIcon } from "../_components/ui/av-kit"
import { CHANGELOG_TAG, UNKNOWN_TAG } from "../_components/ui/av-status"
import { useTwoPane } from "../_components/hooks/useTwoPane"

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

const PLATFORM_ICON: Record<AdminChangelogPlatform, IconName> = {
  all: "layers",
  web: "globe",
  desktop: "monitor",
}

const HEADING = "font-display font-bold not-italic normal-case leading-tight text-txt"

/** What the detail pane holds: nothing, a blank entry, or an entry by id. */
type Opened = number | "new" | null

export function ChangelogAdmin() {
  const t = useTranslations("admin.changelog")
  const format = useFormatter()
  const twoPane = useTwoPane()
  const [rows, setRows] = useState<ChangelogAdminItemEntity[]>([])
  const [opened, setOpened] = useState<Opened>(null)
  const selectedId = typeof opened === "number" ? opened : null
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [locale, setLocale] = useState<Locale>("es")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)

  const selected = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? null,
    [rows, selectedId],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const response = await ChangelogAdminService.list()
      if (!response.success || !response.data) {
        setLoadError(response.userMessage ?? t("loadFailed"))
        return
      }
      setRows(response.data)
      setOpened((current) =>
        current === "new" || response.data?.some((row) => row.id === current) ? current : null,
      )
    } catch {
      setLoadError(t("loadFailed"))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const choose = (row: ChangelogAdminItemEntity) => {
    setOpened(row.id)
    setDraft(draftFromRow(row))
    setLocale("es")
    setError(null)
  }

  const createNew = () => {
    setOpened("new")
    setDraft(emptyDraft())
    setLocale("es")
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
      setOpened(response.data.id)
      setDraft(draftFromRow(response.data))
      toast({ tone: "ok", title: t("saved") })
    } catch {
      setError(t("saveFailed"))
    } finally {
      setSaving(false)
    }
  }

  const runAction = async (action: "publish" | "unpublish" | "delete") => {
    if (!selectedId) return
    setSaving(true)
    setError(null)
    try {
      if (action === "delete") {
        const response = await ChangelogAdminService.remove(selectedId)
        if (!response.success) {
          setError(response.userMessage ?? t("actionFailed"))
          return
        }
        setRows((current) => current.filter((row) => row.id !== selectedId))
        setOpened(null)
        toast({ tone: "ok", title: t("deleted") })
        return
      }
      const dirty = selected !== null &&
        JSON.stringify(toInput(draft)) !== JSON.stringify(toInput(draftFromRow(selected)))
      // Publishing sends out what is on screen, so pending edits are saved first.
      if (action === "publish" && dirty) {
        const saved = await ChangelogAdminService.update(selectedId, toInput(draft) as UpdateChangelogDto)
        if (!saved.success || !saved.data) {
          setError(saved.userMessage ?? t("saveFailed"))
          return
        }
        const row = saved.data
        setRows((current) => current.map((item) => (item.id === row.id ? row : item)))
      }
      const response = action === "publish"
        ? await ChangelogAdminService.publish(selectedId)
        : await ChangelogAdminService.unpublish(selectedId)
      if (!response.success || !response.data) {
        setError(response.userMessage ?? t("actionFailed"))
        return
      }
      setRows((current) => [response.data!, ...current.filter((row) => row.id !== selectedId)])
      // Withdrawing saves nothing: edits still pending stay on screen.
      if (action === "publish" || !dirty) setDraft(draftFromRow(response.data))
      toast({ tone: "ok", title: t(action === "publish" ? "published" : "unpublished") })
    } catch {
      setError(t("actionFailed"))
    } finally {
      setSaving(false)
      setConfirmDelete(false)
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

  const day = (iso: string) => {
    const date = new Date(iso)
    const year = date.getFullYear() === new Date().getFullYear() ? undefined : "numeric"
    return format.dateTime(date, { day: "numeric", month: "short", year })
  }
  const nameOf = (row: ChangelogAdminItemEntity) =>
    row.translations.find((translation) => translation.locale === "es")?.title ||
    row.translations.find((translation) => translation.title)?.title ||
    `#${row.id}`
  const statusName = (status: string) =>
    t(status === "published" ? "publishedStatus" : status === "unpublished" ? "unpublishedStatus" : "draft")

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) =>
      [row.version ?? "", ...row.translations.map((translation) => translation.title)].some((text) =>
        text.toLowerCase().includes(needle),
      ),
    )
  }, [rows, query])
  const tally = (status: string) => rows.filter((row) => row.status === status).length

  const isEmpty = (value: TranslationDraft) => !value.title.trim() && !value.body.trim()
  const productOptions = PRODUCTS.map((value) => ({ value, label: t(value) }))
  const platformOptions = PLATFORMS.map((value) => ({ value, label: t(`platformName.${value}`) }))

  const title = selected ? nameOf(selected) : t("newEntry")
  const facts = selected && (
    <>
      <StatusTag {...(CHANGELOG_TAG[selected.status] ?? UNKNOWN_TAG)}>{statusName(selected.status)}</StatusTag>
      <span>{t("savedAgo", { time: format.relativeTime(new Date(selected.updatedAt), new Date()) })}</span>
    </>
  )

  const remove = selected?.status === "draft" && (
    <AvAction name="trash" aria-label={t("delete")} disabled={saving} onClick={() => setConfirmDelete(true)} />
  )
  // One main action: publishing what is not out yet, saving what already is.
  const publishable = selected !== null && selected.status !== "published"
  const buttons = (
    <>
      {selected?.status === "published" && (
        <Button disabled={saving} onClick={() => void runAction("unpublish")}>{t("unpublish")}</Button>
      )}
      <Button variant={publishable ? "default" : "pri"} disabled={saving} onClick={() => void save()}>
        {saving ? t("saving") : !selected ? t("create") : publishable ? t("save") : t("saveChanges")}
      </Button>
      {publishable && (
        <Button variant="pri" icon="megaphone" disabled={saving} onClick={() => void runAction("publish")}>
          {t("publish")}
        </Button>
      )}
    </>
  )

  const tabs = (
    <Tabs
      aria-label={t("translations")}
      className={cn(twoPane && "px-7")}
      value={locale}
      onChange={(value) => setLocale(value as Locale)}
      tabs={LOCALES.map((value) => ({
        value,
        label: (
          <>
            {t(value === "es" ? "spanish" : "english")}
            {isEmpty(draft.translations[value]) && LOCALES.some((other) => !isEmpty(draft.translations[other])) && (
              <StatusTag tone="warn" className="ml-2 normal-case tracking-normal">{t("untranslated")}</StatusTag>
            )}
          </>
        ),
      }))}
    />
  )

  const list = (
    <section
      aria-label={t("title")}
      className={cn(
        "flex min-h-0 min-w-0 flex-col",
        twoPane ? "w-[18.75rem] shrink-0 border-r border-solid border-line" : "flex-1",
      )}
    >
      <div className="flex shrink-0 items-center gap-1.5 border-b border-solid border-line px-4 py-3.5">
        <SearchInput value={query} onChange={setQuery} placeholder={t("search")} className="flex-1" />
        <IconButton
          name="plus"
          variant="ghost"
          voice="quiet"
          aria-label={t("newEntry")}
          disabled={opened === "new"}
          onClick={createNew}
        />
      </div>
      <div className="bm-scroll min-h-0 flex-1 overflow-y-auto">
        {loadError ? (
          <Banner tone="bad" className="m-4" title={loadError}>
            <Button size="sm" icon="refresh" className="mt-2" onClick={() => void load()}>
              {t("retry")}
            </Button>
          </Banner>
        ) : loading ? (
          <LoadingState size="panel" title={t("loading")} />
        ) : rows.length === 0 ? (
          <Empty size="panel" icon="megaphone" title={t("emptyTitle")} description={t("emptyLead")} />
        ) : filtered.length === 0 ? (
          <Empty size="panel" icon="search" title={t("noMatches")} />
        ) : (
          filtered.map((row) => (
            <PackListItem
              key={row.id}
              selected={selectedId === row.id}
              onClick={() => choose(row)}
              media={<Icon name={PLATFORM_ICON[row.platform] ?? "layers"} size={18} />}
              name={nameOf(row)}
              meta={[
                [t(`platformShort.${row.platform}`), row.version].filter(Boolean).join(" "),
                row.status === "published" && row.publishedAt
                  ? day(row.publishedAt)
                  : t(row.status === "unpublished" ? "withdrawnNote" : "draftNote"),
                t(row.product === "all" ? "allProducts" : row.product),
              ].join(" · ")}
              trailing={
                row.status !== "published" && (
                  <AvStateIcon {...(CHANGELOG_TAG[row.status] ?? UNKNOWN_TAG)} label={statusName(row.status)} />
                )
              }
            />
          ))
        )}
      </div>
    </section>
  )

  const current = draft.translations[locale]
  const form = (
    <div className="bm-scroll min-h-0 flex-1 overflow-y-auto px-7 py-5 max-md:px-4 max-md:py-4">
      {error && <Banner tone="bad" className="mb-4">{error}</Banner>}
      <div className="grid items-start gap-x-7 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22.5rem)]">
        <div className="grid min-w-0 gap-4">
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_6.5rem]">
            <Select label={t("product")} value={draft.product} onChange={(value) => setDraft((prev) => ({ ...prev, product: value as AdminChangelogProduct }))} options={productOptions} />
            <Select label={t("platform")} value={draft.platform} onChange={(value) => setDraft((prev) => ({ ...prev, platform: value as AdminChangelogPlatform }))} options={platformOptions} />
            <Field label={t("version")}><Input value={draft.version} onChange={(event) => setDraft((prev) => ({ ...prev, version: event.target.value }))} maxLength={32} /></Field>
          </div>

          <Field label={t("titleLabel")}><Input value={current.title} onChange={(event) => updateTranslation("title", event.target.value)} maxLength={255} /></Field>
          <Field label={t("summaryLabel")}><Input value={current.summary} onChange={(event) => updateTranslation("summary", event.target.value)} /></Field>
          <Field label={t("bodyLabel")} hint={t("bodyHint")}><Textarea value={current.body} onChange={(event) => updateTranslation("body", event.target.value)} rows={11} className="font-mono text-14/6" /></Field>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label={t("ctaLabel")}><Input value={current.ctaLabel} onChange={(event) => updateTranslation("ctaLabel", event.target.value)} maxLength={255} /></Field>
            <Select label={t("translationStatus")} value={current.status} onChange={(value) => updateTranslation("status", value)} options={TRANSLATION_STATUSES.map((value) => ({ value, label: t(value) }))} />
          </div>

          <div className="mt-2">
            <div className="flex items-center justify-between gap-3 border-b border-solid border-line pb-2">
              <h4 className={cn(HEADING, "text-18")}>{t("ctas")}</h4>
              <Button size="sm" icon="plus" onClick={addCta}>{t("addCta")}</Button>
            </div>
            {draft.ctas.length === 0 && <p className="pt-3 font-body text-14 text-txt-muted">{t("noCtas")}</p>}
            {draft.ctas.map((cta, index) => (
              <div key={index} className="grid items-end gap-2.5 border-b border-solid border-line py-3 [grid-template-columns:minmax(0,1fr)_minmax(0,1fr)_auto]">
                <Select size="sm" label={t("product")} value={cta.product} onChange={(value) => updateCta(index, "product", value)} options={productOptions} />
                <Select size="sm" label={t("platform")} value={cta.platform} onChange={(value) => updateCta(index, "platform", value)} options={platformOptions} />
                <AvAction
                  name="trash"
                  aria-label={t("removeCta")}
                  onClick={() => setDraft((prev) => ({ ...prev, ctas: prev.ctas.filter((_, i) => i !== index) }))}
                />
                <Field label={t("ctaUrl")} className="col-span-2"><Input size="sm" value={cta.url} onChange={(event) => updateCta(index, "url", event.target.value)} maxLength={512} /></Field>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <h4 className={cn(HEADING, "mb-3 text-18")}>{t("preview")}</h4>
          <ChangelogFeed
            compact
            items={[{
              id: "preview",
              title: current.title || "...",
              version: draft.version.trim() ? `${t("version")} ${draft.version.trim()}` : undefined,
              platform: t(`platformName.${draft.platform}`),
              summary: current.summary || undefined,
              body: current.body || "...",
            }]}
          />
        </div>
      </div>
    </div>
  )

  const alone = !twoPane && opened !== null

  return (
    <AvFrame
      flush
      title={alone ? <span className="normal-case">{title}</span> : t("title")}
      back={alone ? { label: t("title"), onClick: () => setOpened(null) } : undefined}
      meta={
        alone ? (
          facts
        ) : rows.length > 0 ? (
          <>
            <span>{t("countPublished", { count: tally("published") })}</span>
            {tally("draft") > 0 && <span>{t("countDraft", { count: tally("draft") })}</span>}
            {tally("unpublished") > 0 && <span>{t("countWithdrawn", { count: tally("unpublished") })}</span>}
          </>
        ) : undefined
      }
      actions={alone ? remove || undefined : undefined}
      tabs={alone ? tabs : undefined}
      footer={alone ? <div className="flex flex-1 justify-end gap-2 max-md:[&>*]:flex-1">{buttons}</div> : undefined}
    >
      {!alone && list}

      {opened !== null ? (
        <section aria-label={title} className="flex min-h-0 min-w-0 flex-1 flex-col">
          {twoPane && (
            <>
              <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 px-7 pb-2 pt-4">
                <div className="min-w-0">
                  <h3 className={cn(HEADING, "break-words text-22")}>{title}</h3>
                  {facts && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 font-body text-13 text-txt-muted">
                      {facts}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {remove}
                  {buttons}
                </div>
              </header>
              {tabs}
            </>
          )}
          {form}
        </section>
      ) : (
        twoPane && (
          <div className="grid min-h-0 flex-1 place-items-center">
            <Empty size="panel" icon="megaphone" title={t("selectTitle")} description={t("selectEntry")} />
          </div>
        )
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={t("confirmDelete", { name: title })}
        body={t("confirmDeleteLead")}
        confirmLabel={t("delete")}
        tone="bad"
        busy={saving}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void runAction("delete")}
      />
    </AvFrame>
  )
}
