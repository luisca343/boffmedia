"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { Button, Spinner } from "@boffmedia/ui"
import {
  TOOL_ACCESS_STATES,
  type ToolAccessEntry,
  type ToolAccessState,
  type ToolId,
} from "@boffmedia/tool-access"
import { findToolEntryById, getGameEntry } from "@/data/games"
import { useApiError } from "@/hooks/useApiError"
import { listToolAccessFresh, updateToolAccess } from "@/services/api/boffmedia/toolAccessService"
import { AvAlert, AvPanel, AvPill, AvSectionHead } from "../_components/ui/av-kit"
import { revalidateToolAccess } from "../_actions/tool-access"
import { toolAccessQueryKey } from "@/lib/query/toolAccess"

/** Tool-id prefix -> registry slug (the registry calls "misc" `otros`). */
const GAME_SLUG: Record<string, string> = { misc: "otros" }

const STATE_TONE: Record<ToolAccessState, "green" | "amber" | "rose"> = {
  enabled: "green",
  staff: "amber",
  disabled: "rose",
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
  const [notice, setNotice] = React.useState<string | null>(null)
  const [purgePending, setPurgePending] = React.useState(false)
  const [busy, setBusy] = React.useState<string | null>(null)

  React.useEffect(() => {
    let alive = true
    listToolAccessFresh()
      .then((list) => alive && setEntries(list))
      .catch((e) => alive && setError(apiError(e, t("loadError"))))
    return () => {
      alive = false
    }
  }, [apiError, t])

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
    setNotice(null)
    try {
      const updated = await updateToolAccess(toolId, state)
      const purged = await purge()
      // The parent's change shifts its children's effective state: refetch the list.
      const fresh = await listToolAccessFresh().catch(() => null)
      setEntries((prev) =>
        fresh ?? prev?.map((e) => (e.toolId === updated.toolId ? updated : e)) ?? prev,
      )
      if (purged) setNotice(t("saved"))
    } catch (e) {
      setError(apiError(e, t("error")))
    } finally {
      setBusy(null)
    }
  }

  const retryPurge = async () => {
    setBusy("retry")
    setError(null)
    setNotice(null)
    if (await purge()) setNotice(t("saved"))
    setBusy(null)
  }

  const toolName = (id: ToolId) => {
    const entry = findToolEntryById(id)
    if (entry) return tRoot(entry.nameKey)
    const key = UNLISTED_TOOL_NAME_KEY[id]
    return key ? tRoot(key) : id
  }

  const groups = React.useMemo(() => {
    const map = new Map<string, ToolAccessEntry[]>()
    for (const entry of entries ?? []) {
      const key = groupOf(entry.toolId)
      map.set(key, [...(map.get(key) ?? []), entry])
    }
    return [...map.entries()]
  }, [entries])

  return (
    <>
      <AvSectionHead title={t("title")} desc={t("desc")} />
      {error && <AvAlert tone="error">{error}</AvAlert>}
      {purgePending && !error && (
        <AvAlert tone="error">
          <span>{t("purgeFailed")}</span>{" "}
          <Button size="sm" variant="ghost" disabled={busy !== null} onClick={retryPurge}>
            {t("purgeRetry")}
          </Button>
        </AvAlert>
      )}
      {notice && !error && !purgePending && <AvAlert tone="success">{notice}</AvAlert>}
      {!entries && !error && (
        <div className="grid min-h-[30vh] place-items-center">
          <Spinner />
        </div>
      )}
      {groups.map(([group, rows]) => {
        const game = getGameEntry(GAME_SLUG[group] ?? group)
        return (
          <AvPanel key={group} title={game ? tRoot(game.nameKey) : group} className="mb-4">
            <ul className="m-0 list-none p-0">
              {rows.map((row) => {
                const isChild = row.parentId !== null
                const inherited = row.effectiveState !== row.state
                return (
                  <li
                    key={row.toolId}
                    className="flex flex-wrap items-center gap-3 border-b border-dashed border-line py-3 last:border-b-0"
                  >
                    <div className={isChild ? "min-w-0 flex-1 pl-6" : "min-w-0 flex-1"}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[0.78125rem] font-semibold uppercase tracking-[0.06em] text-txt">
                          {toolName(row.toolId)}
                        </span>
                        {row.overridden && <AvPill tone="accent">{t("overridden")}</AvPill>}
                      </div>
                      <p className="m-0 mt-1 font-mono text-[0.65625rem] uppercase tracking-[0.08em] text-txt-dim">
                        {t("colDefault")}: {t(`states.${row.defaultState}`)} · {t("colEffective")}:{" "}
                        <AvPill tone={STATE_TONE[row.effectiveState]}>{t(`states.${row.effectiveState}`)}</AvPill>
                      </p>
                      {inherited && (
                        <p className="m-0 mt-1 font-body text-[0.71875rem] text-warn">{t("inherited")}</p>
                      )}
                    </div>
                    <div role="group" aria-label={t("colState")} className="flex flex-wrap items-center gap-1">
                      {TOOL_ACCESS_STATES.map((state) => (
                        <Button
                          key={state}
                          size="sm"
                          variant={row.state === state ? "pri" : "ghost"}
                          disabled={busy === row.toolId}
                          aria-pressed={row.state === state}
                          onClick={() => row.state !== state && change(row.toolId, state)}
                        >
                          {t(`states.${state}`)}
                        </Button>
                      ))}
                      {row.overridden && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy === row.toolId}
                          onClick={() => change(row.toolId, row.defaultState)}
                        >
                          {t("reset")}
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </AvPanel>
        )
      })}
    </>
  )
}
