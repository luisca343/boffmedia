"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"

/** A loading block. Pulses, and honours the OS reduced-motion preference. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-rk-elevated motion-reduce:animate-none", className)} />
}

/**
 * The timeline's loading state — shaped like the posts it is standing in for, so the
 * layout does not jump when the real trinos land.
 */
export function PostSkeleton() {
  return (
    <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 border-b border-rk-line px-rk-x py-rk-y">
      <Skeleton className="h-11 w-11 flex-none rounded-rk-head" />
      <div className="flex flex-col gap-2 pt-0.5">
        <Skeleton className="h-3.5 w-[38%]" />
        <Skeleton className="h-3 w-[92%]" />
        <Skeleton className="h-3 w-[64%]" />
      </div>
    </div>
  )
}

export function FeedSkeleton({ rows = 5 }: { rows?: number }) {
  const t = useTranslations("rooker")
  return (
    <div aria-busy="true" aria-label={t("common.loadingPosts")}>
      {Array.from({ length: rows }).map((_, i) => (
        <PostSkeleton key={i} />
      ))}
    </div>
  )
}
