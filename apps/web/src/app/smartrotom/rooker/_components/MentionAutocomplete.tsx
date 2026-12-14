"use client"

import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Avatar, Verified } from "./ui"
import { useSearch } from "../_hooks/queries"
import { applyMention, mentionQuery, type MentionToken } from "../_utils/mentionQuery"

/** Rows offered at most: four fit the 854x432 game window with the composer still in view. */
const MAX_ROWS = 4
/** Matches the search route's own floor (`useSearch` ignores shorter terms). */
const MIN_QUERY = 2
/** Height of the list when full, for choosing the side with room. */
const LIST_ROOM = 196
/** Never shorter than one row and a half, so the list still reads as a list that scrolls. */
const MIN_LIST = 72

/**
 * «@» plus letters in the composer opens the list of matching profiles (the same search
 * the Explorar screen uses). Arrow keys move, Enter or Tab pick, Escape closes it without
 * closing the pane; a tap or click picks too.
 *
 * It lives inside the composer's field wrapper (`fieldRef`, which must be `relative`) and is
 * absolutely positioned, so opening it never resizes the composer or moves the textarea
 * (the owner's no-reflow rule), and there is no portal. The textarea keeps focus the whole
 * time: the rows swallow `mousedown`, which is also what keeps the touch keyboard up.
 * It opens on the side of the textarea that has room (measured once per opening).
 */
export function MentionAutocomplete({
  fieldRef,
  text,
  onChange,
}: {
  fieldRef: RefObject<HTMLElement | null>
  text: string
  onChange: (text: string) => void
}) {
  const t = useTranslations("rooker")
  const listId = useId()
  const [caret, setCaret] = useState(0)
  const [active, setActive] = useState(0)
  const [closedAt, setClosedAt] = useState<number | null>(null)
  const [up, setUp] = useState(false)
  const [maxH, setMaxH] = useState(LIST_ROOM)

  const token: MentionToken | null = useMemo(() => mentionQuery(text, caret), [text, caret])
  const term = token && token.query.length >= MIN_QUERY ? token.query.toLowerCase() : ""
  const { data } = useSearch(term)
  const rows = useMemo(
    () => (term ? (data?.users ?? []).filter((u) => u.handle).slice(0, MAX_ROWS) : []),
    [term, data],
  )
  const open = token !== null && closedAt !== token.start && rows.length > 0

  // Forget a dismissal once the token is gone, so the next «@» opens the list again.
  useEffect(() => {
    if (token === null) setClosedAt(null)
  }, [token])

  // Row 0 is the active one whenever the list changes under the reader.
  const firstHandle = rows[0]?.handle
  useEffect(() => setActive(0), [term, firstHandle])

  // Which side has room: measured when the list opens, never while it is open.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open && !wasOpen.current) {
      const field = fieldRef.current
      // The box that clips the list: the pane's scroll area when the composer sits in the
      // reading pane, else the app root. Measuring the root alone opened the list upward into
      // the pane header at 854x432, where the scroll area cut it to a sliver.
      const clip = (field?.closest(".rk-scroll") ?? field?.closest(".rk-app"))?.getBoundingClientRect()
      if (field && clip) {
        const rect = field.getBoundingClientRect()
        const below = clip.bottom - rect.bottom - 8
        const above = rect.top - clip.top - 8
        const goUp = below < LIST_ROOM && above > below
        setUp(goUp)
        setMaxH(Math.max(MIN_LIST, Math.min(LIST_ROOM, goUp ? above : below)))
      }
    }
    wasOpen.current = open
  }, [open, fieldRef])

  const pick = (handle: string) => {
    if (!token) return
    const next = applyMention(text, token, handle)
    onChange(next.text)
    setCaret(next.caret)
    // The state update lands first; then the caret goes after the inserted handle.
    requestAnimationFrame(() => {
      const el = fieldRef.current?.querySelector("textarea")
      if (!el) return
      el.focus()
      el.setSelectionRange(next.caret, next.caret)
    })
  }

  // Keep the latest values for the native listeners below without re-binding them each key.
  const live = useRef({ open, rows, active, token, pick })
  live.current = { open, rows, active, token, pick }

  useEffect(() => {
    const el = fieldRef.current?.querySelector("textarea")
    if (!el) return
    const sync = () => setCaret(el.selectionStart ?? 0)
    const onKey = (e: KeyboardEvent) => {
      const s = live.current
      if (!s.open) return
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        const step = e.key === "ArrowDown" ? 1 : -1
        setActive((i) => (i + step + s.rows.length) % s.rows.length)
      } else if ((e.key === "Enter" && !e.metaKey && !e.ctrlKey) || e.key === "Tab") {
        e.preventDefault()
        e.stopPropagation()
        const row = s.rows[s.active]
        if (row) s.pick(row.handle)
      } else if (e.key === "Escape") {
        // Capture phase on the field: the shell's own Escape (close the pane) never sees it.
        e.preventDefault()
        e.stopPropagation()
        if (s.token) setClosedAt(s.token.start)
      }
    }
    el.addEventListener("keydown", onKey, true)
    for (const ev of ["input", "keyup", "click", "focus"]) el.addEventListener(ev, sync)
    sync()
    return () => {
      el.removeEventListener("keydown", onKey, true)
      for (const ev of ["input", "keyup", "click", "focus"]) el.removeEventListener(ev, sync)
    }
  }, [fieldRef])

  // The textarea says what it controls, for assistive tech.
  useEffect(() => {
    const el = fieldRef.current?.querySelector("textarea")
    if (!el) return
    el.setAttribute("aria-autocomplete", "list")
    el.setAttribute("aria-expanded", String(open))
    if (open) {
      el.setAttribute("aria-controls", listId)
      el.setAttribute("aria-activedescendant", `${listId}-${active}`)
    } else {
      el.removeAttribute("aria-controls")
      el.removeAttribute("aria-activedescendant")
    }
  }, [fieldRef, open, active, listId])

  if (!open) return null

  return (
    <ul
      id={listId}
      role="listbox"
      aria-label={t("compose.mention.label")}
      className={cn(
        "absolute inset-x-0 z-30 animate-[rk-fadeup_.14s_ease-out] overflow-y-auto rounded-[0.8125rem] border border-rk-line-strong bg-rk-elevated p-1",
        "shadow-[0_14px_36px_rgb(0_0_0/.42)] motion-reduce:animate-none",
        up ? "bottom-full mb-1" : "top-full mt-1",
      )}
      style={{ maxHeight: maxH }}
    >
      {rows.map((u, i) => (
        <li
          key={u.uuid}
          id={`${listId}-${i}`}
          role="option"
          aria-selected={i === active}
          // The textarea keeps focus (and the touch keyboard stays up); the click picks.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => pick(u.handle)}
          onMouseEnter={() => setActive(i)}
          className={cn(
            "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 transition-colors",
            i === active ? "bg-rk-raised" : "hover:bg-rk-raised",
          )}
        >
          <Avatar user={u} size={32} ring={false} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="flex items-center gap-1">
              <span className="truncate text-[0.875rem] font-bold text-rk-fg">{u.displayName || u.username}</span>
              {u.isVerified && <Verified size={12} />}
            </span>
            <span className="block truncate text-[0.8125rem] text-rk-fg-muted">@{u.handle}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
