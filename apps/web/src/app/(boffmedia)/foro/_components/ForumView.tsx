"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Empty, ErrorState, LoadingState, ToolHeader } from "@boffmedia/ui"
import { CategoryTile, ForumStats, OnlineList } from "@/components/boffmedia/ui/community"
import { useForumCategories } from "@/hooks/forum/useForumCategories"
import { useForumOnline } from "@/hooks/forum/useForumOnline"
import { useForumStats } from "@/hooks/forum/useForumStats"
import { toCategoryLike, toMemberLike } from "../_lib/adapters"
import { PageFrame } from "@/components/boffmedia/ui/layout/PageFrame"

export function ForumView() {
  const t = useTranslations("foro")
  const tc = useTranslations("common.forum")
  const router = useRouter()
  const [now] = React.useState(() => new Date())
  const { categories, isLoading, error, refetch } = useForumCategories()
  const { stats, error: statsError, refetch: refetchStats } = useForumStats()
  const { online, error: onlineError, refetch: refetchOnline } = useForumOnline()

  const go = (href: string) => router.push(href)

  return (
    <PageFrame>
      <ToolHeader className="mb-6" title={t("view.title")} description={t("view.lead")} />

      <div className="grid items-start gap-5 [grid-template-columns:1fr_20rem] max-[900px]:grid-cols-1">
        <div className="min-w-0">
          {isLoading ? (
            <LoadingState size="page" />
          ) : error ? (
            <ErrorState title={t("view.loadError")} onRetry={() => refetch()} />
          ) : categories.length === 0 ? (
            <Empty icon="list" title={t("view.emptyTitle")} description={t("view.emptyLead")} />
          ) : (
            <div className="grid gap-3">
              {(categories as any[]).map((c: any) => (
                <CategoryTile key={c.id} cat={toCategoryLike(c)} onOpen={go} now={now} />
              ))}
            </div>
          )}
        </div>

        <aside className="grid gap-5 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
          {onlineError ? (
            <ErrorState size="panel" titleAs="h3" title={tc("onlineError")} onRetry={() => refetchOnline()} />
          ) : (
            <OnlineList members={(online as any[]).map(toMemberLike)} onOpen={go} now={now} />
          )}
          {statsError ? (
            <ErrorState size="panel" titleAs="h3" title={tc("statsError")} onRetry={() => refetchStats()} />
          ) : (
            stats && <ForumStats stats={stats} />
          )}
        </aside>
      </div>
    </PageFrame>
  )
}
