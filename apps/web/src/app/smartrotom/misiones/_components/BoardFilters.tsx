"use client"

import { useTranslations } from "next-intl"
import type { SealStatus } from "../_types"
import { SearchField } from "./SearchField"

/** The six tags, in the order the board reads them: everything, what is on offer, what is under way, then the rest. */
const TAGS = [
  { key: "ALL", label: "all" },
  { key: "AVAILABLE", label: "available" },
  { key: "ACTIVE", label: "active" },
  { key: "LOCKED", label: "locked" },
  { key: "COMPLETED", label: "completed" },
  { key: "FAILED", label: "failed" },
] as const

/** Search and the status tags that hang over the board; pressing a tag keeps only that status. */
export function BoardFilters({
  search,
  onSearch,
  status,
  onStatus,
  counts,
}: {
  search: string
  onSearch: (value: string) => void
  status: SealStatus | "ALL"
  onStatus: (value: SealStatus | "ALL") => void
  counts: Record<string, number>
}) {
  const t = useTranslations("misiones.boardFilters")

  return (
    <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4 [@media(max-height:560px)]:mb-1 [@media(max-height:560px)]:gap-y-2">
      <div role="group" aria-label={t("filterByStatus")} className="ms-colgs">
        {TAGS.map(({ key, label }) => (
          <button key={key} type="button" className="ms-colg" aria-pressed={status === key} onClick={() => onStatus(key)}>
            {t(label)}
            <span className="ms-colg-n">{counts[key] ?? 0}</span>
          </button>
        ))}
      </div>

      <SearchField
        className="max-w-[20rem] flex-[1_1_240px]"
        placeholder={t("searchPlaceholder")}
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        aria-label={t("searchLabel")}
      />
    </div>
  )
}
