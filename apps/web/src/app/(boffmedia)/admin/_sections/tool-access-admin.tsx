"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import {
  Banner,
  Button,
  ConfirmDialog,
  Empty,
  ErrorState,
  Icon,
  type IconName,
  LoadingState,
  SearchInput,
  Seg,
  StatusTag,
  Table,
  toast,
} from "@boffmedia/ui"
import {
  TOOL_ACCESS_STATES,
  type ToolAccessEntry,
  type ToolAccessState,
  type ToolId,
} from "@boffmedia/tool-access"
import { findToolEntryById, getGameEntry } from "@/data/games"
import { cn } from "@/lib/utils"
import { useApiError } from "@/hooks/useApiError"
import { listToolAccessFresh, updateToolAccess } from "@/services/api/boffmedia/toolAccessService"
import { AvFrame, AvToolbar } from "../_components/ui/av-frame"
import { AvAction } from "../_components/ui/av-kit"
import { TOOL_ACCESS_TAG } from "../_components/ui/av-status"
import { revalidateToolAccess } from "../_actions/tool-access"
import { toolAccessQueryKey } from "@/lib/query/toolAccess"

/** Tool-id prefix -> registry slug (the registry calls "misc" `otros`). */
const GAME_SLUG: Record<string, string> = { misc: "otros" }

const GAME_ICON: Record<string, IconName> = {
  pokemon: "gamepad",
  mhwilds: "crosshair",
  minecraft: "cube",
  hytale: "map",
}

/**
 * Catalog ids with no web registry entry (they are intentionally not listed in
 * the public registry). Their names are the ones the tool-kit manifests declare;
 * the package catalogs are merged into the web messages, so the keys resolve.
 */
const UNLISTED_TOOL_NAME_KEY: Partial<Record<string, string>> = {
  "misc.biblioteca": "tools.misc.manifest.biblioteca.name",
  "misc.myrient": "tools.misc.manifest.myrient.name",
  "misc.mewgenics-builder": "tools.mewgenics.manifest.builder.name",
}

function groupOf(id: string): string {
  return id.split(".")[0]
}

export function ToolAccessAdmin() {
  const t = useTranslations("admin.toolAccess")
  const tRoot = useTranslations()
  const apiError = useApiError()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [entries, setEntries] = React.useState<ToolAccessEntry[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [purgePending, setPurgePending] = React.useState(false)
  const [busy, setBusy] = React.useState<string | null>(null)
  const [attempt, setAttempt] = React.useState(0)
  const [query, setQuery] = React.useState("")
  const [scope, setScope] = React.useState<"all" | "changed">("all")
  const [confirmReset, setConfirmReset] = React.useState(false)

  React.useEffect(() => {
    let alive = true
    listToolAccessFresh()
      .then((list) => alive && setEntries(list))
      .catch((e) => alive && setError(apiError(e, t("loadError"))))
    return () => {
      alive = false
    }
  }, [apiError, t, attempt])

  /** Purges the site cache; true on success. Refreshes this admin's own views. */
  const purge = async (): Promise<boolean> => {
    let ok = false
    try {
      ok = (await revalidateToolAccess()).ok
    } catch {
      ok = false
    }
    setPurgePending(!ok)
    if (ok) {
      await queryClient.invalidateQueries({ queryKey: toolAccessQueryKey })
      router.refresh()
    }
    return ok
  }

  const change = async (toolId: ToolId, state: ToolAccessState) => {
    setBusy(toolId)
    setError(null)
    try {
      const updated = await updateToolAccess(toolId, state)
      const purged = await purge()
      // The parent's change shifts its children's effective state: refetch the list.
      const fresh = await listToolAccessFresh().catch(() => null)
      setEntries((prev) =>
        fresh ?? prev?.map((e) => (e.toolId === updated.toolId ? updated : e)) ?? prev,
      )
      if (purged) toast({ tone: "ok", title: t("saved") })
    } catch (e) {
      setError(apiError(e, t("error")))
    } finally {
      setBusy(null)
    }
  }

  /** One request per tool, as the API has none for all; one purge at the end. */
  const resetAll = async () => {
    setBusy("all")
    setError(null)
    try {
      let failure: string | null = null
      try {
        for (const entry of changed) await updateToolAccess(entry.toolId, entry.defaultState)
      } catch (e) {
        failure = apiError(e, t("error"))
      }
      // Some may have changed before the failure, so both run either way.
      const purged = await purge()
      const fresh = await listToolAccessFresh().catch(() => null)
      if (fresh) setEntries(fresh)
      if (failure) setError(failure)
      else if (purged) toast({ tone: "ok", title: t("saved") })
    } finally {
      setConfirmReset(false)
      setBusy(null)
    }
  }

  const retryPurge = async () => {
    setBusy("retry")
    setError(null)
    if (await purge()) toast({ tone: "ok", title: t("saved") })
    setBusy(null)
  }

  const toolName = (id: ToolId) => {
    const entry = findToolEntryById(id)
    if (entry) return tRoot(entry.nameKey)
    const key = UNLISTED_TOOL_NAME_KEY[id]
    return key ? tRoot(key) : id
  }

  const changed = (entries ?? []).filter((entry) => entry.overridden)
  const needle = query.trim().toLowerCase()
  const groups = new Map<string, ToolAccessEntry[]>()
  for (const entry of entries ?? []) {
    if (scope === "changed" && !entry.overridden) continue
    if (needle && !`${toolName(entry.toolId)} ${entry.toolId}`.toLowerCase().includes(needle)) continue
    const key = groupOf(entry.toolId)
    groups.set(key, [...(groups.get(key) ?? []), entry])
  }

  const result = (row: ToolAccessEntry) => {
    const limited = row.parentId !== null && row.effectiveState !== row.state
    if (!limited && row.effectiveState === "enabled") {
      return <span className="font-body text-13 text-txt-muted">{t("result.enabled")}</span>
    }
    const { icon, tone } = TOOL_ACCESS_TAG[row.effectiveState]
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <StatusTag icon={limited ? "lock" : icon} tone={tone}>
          {t(`result.${row.effectiveState}`)}
        </StatusTag>
        {limited && row.parentId && (
          <span className="font-body text-13 leading-tight text-txt-muted">
            {t("limitedBy", { name: toolName(row.parentId) })}
          </span>
        )}
      </span>
    )
  }

  return (
    <AvFrame
      title={t("title")}
      meta={
        entries && (
          <>
            <span>{t("count", { count: entries.length })}</span>
            {changed.length > 0 && (
              <span className="inline-flex items-center gap-1.5 text-txt-soft">
                <Icon name="edit" size={14} aria-hidden />
                {t("changedCount", { count: changed.length })}
              </span>
            )}
          </>
        )
      }
      actions={
        changed.length > 0 && (
          <Button icon="undo" disabled={busy !== null} onClick={() => setConfirmReset(true)}>
            {t("resetAll")}
          </Button>
        )
      }
    >
      {entries && error && <Banner tone="bad" className="mb-4">{error}</Banner>}
      {purgePending && !error && (
        <Banner
          tone="warn"
          className="mb-4"
          actions={
            <Button size="sm" icon="refresh" disabled={busy !== null} onClick={() => void retryPurge()}>
              {t("purgeRetry")}
            </Button>
          }
        >
          {t("purgeFailed")}
        </Banner>
      )}
      {!entries ? (
        error ? (
          <ErrorState
            size="panel"
            title={t("loadError")}
            description={error === t("loadError") ? undefined : error}
            onRetry={() => {
              setError(null)
              setAttempt((n) => n + 1)
            }}
          />
        ) : (
          <LoadingState size="panel" />
        )
      ) : (
        <>
          <AvToolbar>
            <SearchInput value={query} onChange={setQuery} placeholder={t("search")} className="w-[23.75rem] max-w-full max-md:w-full" />
            <Seg
              voice="quiet"
              size="md"
              aria-label={t("show")}
              value={scope}
              onChange={(value) => setScope(value as "all" | "changed")}
              options={[
                { value: "all", label: t("showAll") },
                { value: "changed", label: t("showChanged") },
              ]}
            />
          </AvToolbar>
          {groups.size === 0 && <Empty size="panel" icon="search" title={t(needle ? "noMatches" : "noneChanged")} />}
          {[...groups].map(([group, rows]) => {
            const game = getGameEntry(GAME_SLUG[group] ?? group)
            return (
              <section key={group} className="mb-7 mt-5">
                <h3 className="mb-3 flex items-center gap-2.5 font-display text-22 font-bold not-italic normal-case leading-tight text-txt">
                  <Icon name={GAME_ICON[group] ?? "layers"} size={20} aria-hidden className="shrink-0 text-txt-muted" />
                  {game ? tRoot(game.nameKey) : group}
                  <span className="font-body text-13 font-normal text-txt-muted">{t("count", { count: rows.length })}</span>
                </h3>
                <Table
                  dense
                  foldBelow="lg"
                  rowKey={(_, index) => rows[index].toolId}
                  columns={[
                    { key: "tool", label: t("colTool"), width: "42%", fold: "title" },
                    { key: "state", label: <span className="max-md:sr-only">{t("colState")}</span>, width: "18rem", fold: "meta" },
                    { key: "result", label: t("colEffective"), fold: "meta" },
                    { key: "reset", label: t("reset"), width: "4rem", align: "right", srOnly: true, fold: "value" },
                  ]}
                  rows={rows.map((row) => {
                    const name = toolName(row.toolId)
                    return {
                      tool: (
                        <span className={cn("block py-1.5", row.parentId !== null && "pl-[1.625rem]")}>
                          <span className="block break-words font-body text-14 font-semibold leading-snug text-txt">{name}</span>
                          <span className="block break-all font-body text-13 font-normal leading-snug text-txt-muted">
                            {row.parentId !== null
                              ? t("inside", { name: toolName(row.parentId) })
                              : (findToolEntryById(row.toolId)?.href ?? row.toolId)}
                          </span>
                        </span>
                      ),
                      state: (
                        <Seg
                          voice="quiet"
                          className="max-md:relative max-md:-left-1.5"
                          aria-label={t("stateOf", { name })}
                          value={row.state}
                          onChange={(state) => state !== row.state && void change(row.toolId, state as ToolAccessState)}
                          options={TOOL_ACCESS_STATES.map((state) => ({
                            value: state,
                            disabled: busy === row.toolId || busy === "all",
                            label: (
                              <>
                                <Icon name={TOOL_ACCESS_TAG[state].icon} size={14} aria-hidden />
                                {t(`states.${state}`)}
                              </>
                            ),
                          }))}
                        />
                      ),
                      result: result(row),
                      reset: row.overridden && (
                        <AvAction
                          name="undo"
                          aria-label={t("resetTo", { name, state: t(`states.${row.defaultState}`) })}
                          disabled={busy === row.toolId || busy === "all"}
                          onClick={() => void change(row.toolId, row.defaultState)}
                        />
                      ),
                    }
                  })}
                />
              </section>
            )
          })}
        </>
      )}
      <ConfirmDialog
        open={confirmReset}
        title={t("confirmReset", { count: changed.length })}
        body={t("confirmResetLead", { names: changed.map((entry) => toolName(entry.toolId)).join(", ") })}
        confirmLabel={t("resetAll")}
        busy={busy === "all"}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => void resetAll()}
      />
    </AvFrame>
  )
}
