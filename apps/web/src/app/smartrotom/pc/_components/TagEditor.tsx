"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { useMarks, useSetMark } from "../_hooks/queries"
import { SUGGESTED_TAGS, markOf } from "../_utils/marks"
import { Button, Chip, ChipButton, Icon, Input } from "./ui"

export interface TagEditorProps {
  /** The Pokémon's content hash — marks are keyed by it, never by position. */
  monKey: string
}

/** Tags are ours, not the game's: they live in `rotom_pc_marks`. */
export function TagEditor({ monKey }: TagEditorProps) {
  const t = useTranslations("pc")
  const [draft, setDraft] = useState("")
  const { data: marks } = useMarks()
  const setMark = useSetMark()

  const tags = marks ? markOf(marks, monKey).tags : []

  const busy = setMark.isPending

  const write = (next: string[]) => {
    if (busy) return
    setMark.mutate({ key: monKey, patch: { tags: next } })
  }

  const add = (tag: string) => {
    const t = tag.trim()
    setDraft("")
    if (!t || tags.includes(t) || busy) return
    write([...tags, t])
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <Chip key={tag} className="!border-pc-accent !text-pc-fg">
            {tag}
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={t("tags.remove", { tag })}
              disabled={busy}
              onClick={() => write(tags.filter((x) => x !== tag))}
              className="-mr-1.5 !h-6 !w-6 !rounded-pc-pill !text-pc-fg-subtle hover:!text-pc-bad"
            >
              <Icon name="x" size={12} />
            </Button>
          </Chip>
        ))}
        {tags.length === 0 && <span className="text-xs text-pc-fg-subtle">{t("detail.none")}</span>}
      </div>

      <div className="flex gap-1.5">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              if (!busy) add(draft)
            }
            // The drawer navigates on ← / →; typing a tag must not flip the Pokémon.
            e.stopPropagation()
          }}
          placeholder={`${t("filters.tag")}…`}
          aria-label={t("filters.tag")}
          className="flex-1"
        />
        <Button variant="neutral" iconOnly onClick={() => add(draft)} aria-label={t("filters.tag")} disabled={!draft.trim() || busy}>
          <Icon name="plus" size={14} />
        </Button>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {SUGGESTED_TAGS.filter((s) => !tags.includes(s)).map((s) => (
          <ChipButton key={s} disabled={busy} onClick={() => add(s)}>
            + {s}
          </ChipButton>
        ))}
      </div>
    </div>
  )
}
