"use client"

import { useTranslations } from "next-intl"
import { SORTS, type RoomFilter, type SortId } from "../_utils/rooms"
import { FOCUS, MONO } from "./classes"

export interface CatalogueToolbarProps {
  /** «Todo» plus only the rooms that have an active piece (roomChips). */
  rooms: RoomFilter[]
  room: RoomFilter
  onRoom: (room: RoomFilter) => void
  sort: SortId
  onSort: (sort: SortId) => void
  /** Pieces after the filter, for «N piezas». */
  count: number
}

const CHIP =
  `inline-flex h-8 items-center whitespace-nowrap rounded-2xl border-2 border-bk-line px-3 text-[13px] font-semibold hover:border-bk-ink ` +
  `aria-pressed:border-bk-ink aria-pressed:bg-bk-ink aria-pressed:text-bk-paper bkq-short:px-[9px] bkq-short:text-xs bkq-phone:h-10 ${FOCUS}`

/** Estancia chips (a role=group of toggle buttons), the live count and the sort select (RF-04). */
export function CatalogueToolbar({ rooms, room, onRoom, sort, onSort, count }: CatalogueToolbarProps) {
  const t = useTranslations("bidkea.catalogo")
  return (
    <div className="mb-3.5 flex flex-wrap items-center gap-2 bkq-short:mb-2.5">
      <div
        role="group"
        aria-label={t("rooms.label")}
        className="flex flex-1 flex-wrap gap-1.5 bkq-phone:flex-[1_1_100%] bkq-phone:flex-nowrap bkq-phone:overflow-x-auto bkq-phone:pb-1"
      >
        {rooms.map((id) => (
          <button key={id} type="button" className={CHIP} aria-pressed={room === id} onClick={() => onRoom(id)}>
            {t(`rooms.${id}`)}
          </button>
        ))}
      </div>
      <span className={`${MONO} bkq-short:hidden bkq-phone:flex-1`} aria-live="polite">
        {t("count", { count })}
      </span>
      <label>
        <span className="bk-vh">{t("sort.label")}</span>
        <select
          value={sort}
          onChange={(event) => onSort(event.target.value as SortId)}
          className={`h-8 rounded-[3px] border-2 border-bk-line bg-bk-bg px-2 text-[13px] font-semibold text-bk-ink bkq-short:max-w-[150px] bkq-phone:h-10 ${FOCUS}`}
        >
          {SORTS.map((id) => (
            <option key={id} value={id}>
              {t(`sort.${id}`)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
