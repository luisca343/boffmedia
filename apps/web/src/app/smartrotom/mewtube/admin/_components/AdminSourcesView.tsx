"use client"

import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react"
import { useLocale, useTranslations } from "next-intl"
import { CreateMediaSourceDto, type MediaSourceDto } from "@boffmedia/shared"
import { intlLocale } from "@boffmedia/ui/locale"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useApiError } from "@/hooks/useApiError"
import { useBoffSession } from "@/services/useBoffSession"
import { RegionPanel } from "../../_components/RegionPanel"
import { Button, ConfirmDialog, Skeleton, StatePanel, TextLink, cx } from "../../_components/ui"
import { useAddSource, useAdminSources, useRemoveSource } from "../../_hooks/queries"
import { MEWTUBE_BASE } from "../../_utils/youtube"

type Provider = "youtube" | "twitch"
type SourceType = "channel" | "playlist"
type Kind = "replays" | "guides" | "creator"

const PROVIDERS: Record<Provider, CreateMediaSourceDto.provider> = {
  youtube: CreateMediaSourceDto.provider.YOUTUBE,
  twitch: CreateMediaSourceDto.provider.TWITCH,
}
const TYPES: Record<SourceType, CreateMediaSourceDto.sourceType> = {
  channel: CreateMediaSourceDto.sourceType.CHANNEL,
  playlist: CreateMediaSourceDto.sourceType.PLAYLIST,
}
const KINDS: Record<Kind, CreateMediaSourceDto.kind> = {
  replays: CreateMediaSourceDto.kind.REPLAYS,
  guides: CreateMediaSourceDto.kind.GUIDES,
  creator: CreateMediaSourceDto.kind.CREATOR,
}

const FRAME = "mx-auto box-border flex max-w-mtb-page flex-col gap-8 px-mtb-gutter pb-[72px] pt-10"
const CONTROL =
  "box-border flex h-10 items-center rounded-mtb-lg border border-mtb-line-2 bg-mtb-surface px-3 text-mtb-ink focus-within:shadow-mtb-focus"
const INNER =
  "min-w-0 flex-1 border-0 bg-transparent font-mtb text-mtb-body text-mtb-ink placeholder:text-mtb-ink-3 focus-visible:outline-none disabled:cursor-not-allowed"

/** A labelled control: the wrapper draws the focus ring, the input inside draws none (D-30). */
function Field({
  label,
  className,
  describedBy,
  children,
  below,
}: {
  label: string
  className?: string
  describedBy?: string
  children: (props: { id: string; "aria-describedby"?: string }) => ReactNode
  below?: ReactNode
}) {
  const id = useId()
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-mtb-meta font-semibold text-mtb-ink-2">
        {label}
      </label>
      <div className={CONTROL}>{children({ id, "aria-describedby": describedBy })}</div>
      {below}
    </div>
  )
}

/**
 * Curation of the server's sources (D-46), composed from the Tube-Kit pieces.
 * Staff only: anyone else gets the staff-only state and the admin routes are
 * never called (useAdminSources is enabled only for WINGULL2_ADMIN; the API 403s
 * anyway). One table for both providers, because they live in one table.
 */
export function AdminSourcesView() {
  const t = useTranslations("mewtube.admin")
  const ts = useTranslations("mewtube.states")
  const { status } = useBoffSession()
  const { isRotomAdmin } = useMediaIdentity()

  if (status === "loading") {
    return (
      <div className={FRAME}>
        <div role="status" aria-busy="true" aria-label={t("loading")} className="flex flex-col gap-4">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-4 w-96 max-w-full" />
          <Skeleton className="h-40 w-full rounded-mtb-2xl" />
        </div>
      </div>
    )
  }
  if (!isRotomAdmin) {
    return (
      <div className={FRAME}>
        <StatePanel
          kind="unavailable"
          title={t("staffTitle")}
          body={t("staffBody")}
          actions={
            <Button variant="accent" href={MEWTUBE_BASE}>
              {ts("backHome")}
            </Button>
          }
        />
      </div>
    )
  }
  return <SourcesPanel />
}

function SourcesPanel() {
  const t = useTranslations("mewtube.admin")
  const locale = useLocale()
  const online = useOnline()
  const apiError = useApiError()
  const sources = useAdminSources()
  const add = useAddSource()
  const remove = useRemoveSource()

  const [provider, setProvider] = useState<Provider>("youtube")
  const [sourceType, setSourceType] = useState<SourceType>("channel")
  const [kind, setKind] = useState<Kind>("replays")
  const [externalId, setExternalId] = useState("")
  const [addError, setAddError] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  const [focusId, setFocusId] = useState<number | null>(null)
  const [pendingRemove, setPendingRemove] = useState<MediaSourceDto | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)
  const errorId = useId()
  const hintId = useId()

  // Twitch sources are always channels of kind creator.
  const twitch = provider === "twitch"
  const effectiveType: SourceType = twitch ? "channel" : sourceType
  const effectiveKind: Kind = twitch ? "creator" : kind

  const rows = sources.data ?? []
  const state = toRegionState(sources, rows.length === 0, online)
  const date = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale(locale), {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [locale],
  )

  // Success moves focus to the new row, once the refreshed list has it.
  useEffect(() => {
    if (focusId === null) return
    const row = document.getElementById(`mtb-source-${focusId}`)
    if (row) {
      row.focus()
      setFocusId(null)
    }
  }, [focusId, rows])

  const hint = twitch
    ? t("hintTwitch")
    : effectiveType === "playlist"
      ? t("hintYoutubePlaylist")
      : t("hintYoutubeChannel")
  const label = (key: string) => t(key)

  function submit(e: FormEvent) {
    e.preventDefault()
    const id = externalId.trim()
    if (!id || add.isPending) return
    setAddError(null)
    setAdded(false)
    add.mutate(
      {
        provider: PROVIDERS[provider],
        sourceType: TYPES[effectiveType],
        externalId: id,
        kind: KINDS[effectiveKind],
      },
      {
        onSuccess: (created) => {
          setExternalId("")
          setAdded(true)
          setFocusId(created.id)
        },
        onError: (error) => setAddError(apiError(error, t("addError"))),
      },
    )
  }

  function confirmRemove() {
    if (!pendingRemove) return
    setRemoveError(null)
    remove.mutate(pendingRemove.id, {
      onSuccess: () => setPendingRemove(null),
      onError: (error) => {
        setPendingRemove(null)
        setRemoveError(apiError(error, t("removeError")))
      },
    })
  }

  return (
    <div className={FRAME}>
      <div className="flex flex-col gap-3">
        <TextLink href={MEWTUBE_BASE} className="self-start text-mtb-meta">
          {t("back")}
        </TextLink>
        <h1 className="m-0 font-mtb-display text-mtb-h1 text-mtb-ink">{t("title")}</h1>
        <p className="m-0 max-w-[620px] text-mtb-lede text-mtb-ink-2">{t("lede")}</p>
      </div>

      <section aria-label={t("tableLabel")} className="flex flex-col gap-4">
        {removeError && (
          <p role="alert" className="m-0 text-mtb-meta text-mtb-bad">
            {removeError}
          </p>
        )}
        {state.kind === "loading" && (
          <div role="status" aria-busy="true" aria-label={t("loading")} className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-mtb-lg" />
            ))}
          </div>
        )}
        {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
        {state.kind === "empty" && (
          <StatePanel kind="empty" title={t("emptyTitle")} body={t("emptyBody")} className="min-h-0" />
        )}
        {state.kind === "ready" && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <caption className="sr-only">{t("tableLabel")}</caption>
              <thead>
                <tr className="border-b border-mtb-line text-mtb-meta text-mtb-ink-3">
                  <th scope="col" className="py-2 pr-4 font-normal">
                    {t("colProvider")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-normal">
                    {t("colType")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-normal">
                    {t("colKind")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-normal">
                    {t("colId")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-normal">
                    {t("colAdded")}
                  </th>
                  <th scope="col" className="py-2 text-right font-normal">
                    <span className="sr-only">{t("colActions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr
                    key={s.id}
                    id={`mtb-source-${s.id}`}
                    tabIndex={-1}
                    className="h-14 border-b border-mtb-line text-mtb-body text-mtb-ink focus-visible:bg-mtb-raised focus-visible:outline-none"
                  >
                    <td className="pr-4 font-semibold">{t(`providers.${s.provider}`)}</td>
                    <td className="pr-4 text-mtb-ink-2">{t(`types.${s.sourceType}`)}</td>
                    <td className="pr-4 text-mtb-ink-2">{t(`kinds.${s.kind}`)}</td>
                    <td className="max-w-[260px] select-all truncate pr-4 font-mono text-mtb-meta text-mtb-ink-2">
                      {s.externalId}
                    </td>
                    <td className="pr-4 tabular-nums text-mtb-ink-3">{date.format(new Date(s.createdAt))}</td>
                    <td className="text-right">
                      <Button
                        variant="quiet"
                        aria-label={t("removeAria", { id: s.externalId })}
                        onClick={() => {
                          setRemoveError(null)
                          setPendingRemove(s)
                        }}
                      >
                        {t("remove")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="mtb-add-source" className="flex flex-col gap-5 border-t border-mtb-line pt-8">
        <h2 id="mtb-add-source" className="m-0 font-mtb-display text-mtb-h2 text-mtb-ink">
          {t("addTitle")}
        </h2>
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <div className="grid gap-x-5 gap-y-4 [grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))]">
            <Field label={label("fProvider")}>
              {(p) => (
                <select
                  {...p}
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as Provider)}
                  className={INNER}
                >
                  <option value="youtube">{t("providers.youtube")}</option>
                  <option value="twitch">{t("providers.twitch")}</option>
                </select>
              )}
            </Field>
            <Field label={label("fType")}>
              {(p) => (
                <select
                  {...p}
                  value={effectiveType}
                  disabled={twitch}
                  onChange={(e) => setSourceType(e.target.value as SourceType)}
                  className={INNER}
                >
                  <option value="channel">{t("types.channel")}</option>
                  <option value="playlist">{t("types.playlist")}</option>
                </select>
              )}
            </Field>
            <Field label={label("fKind")}>
              {(p) => (
                <select
                  {...p}
                  value={effectiveKind}
                  disabled={twitch}
                  onChange={(e) => setKind(e.target.value as Kind)}
                  className={INNER}
                >
                  <option value="replays">{t("kinds.replays")}</option>
                  <option value="guides">{t("kinds.guides")}</option>
                  <option value="creator">{t("kinds.creator")}</option>
                </select>
              )}
            </Field>
          </div>
          <Field
            label={label("fId")}
            className="max-w-[560px]"
            describedBy={addError ? `${hintId} ${errorId}` : hintId}
            below={
              <>
                <p id={hintId} className="m-0 text-mtb-meta text-mtb-ink-3">
                  {hint}
                </p>
                {addError && (
                  <p id={errorId} role="alert" className="m-0 text-mtb-meta text-mtb-bad">
                    {addError}
                  </p>
                )}
              </>
            }
          >
            {(p) => (
              <input
                {...p}
                type="text"
                value={externalId}
                aria-invalid={addError ? true : undefined}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => {
                  setExternalId(e.target.value)
                  setAddError(null)
                  setAdded(false)
                }}
                className={cx(INNER, "font-mono")}
              />
            )}
          </Field>
          <div className="flex flex-wrap items-center gap-4">
            <Button
              type="submit"
              variant="accent"
              disabled={!externalId.trim() || add.isPending}
              aria-busy={add.isPending}
            >
              {add.isPending ? t("adding") : t("add")}
            </Button>
            <span role="status" className="text-mtb-meta text-mtb-ink-2">
              {added ? t("added") : ""}
            </span>
          </div>
        </form>
      </section>

      <ConfirmDialog
        open={pendingRemove !== null}
        title={t("confirmTitle")}
        message={t("confirmMessage")}
        cancelLabel={t("cancel")}
        confirmLabel={t("confirmRemove")}
        onConfirm={confirmRemove}
        onCancel={() => setPendingRemove(null)}
        pending={remove.isPending}
      />
    </div>
  )
}
