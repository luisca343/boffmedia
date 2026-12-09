"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { IDialogue, QuestData } from "../../_types"
import { BoardMemo } from "../../_components/BoardStatus"
import { NpcPortrait } from "../../_components/NpcPortrait"
import { SearchField } from "../../_components/SearchField"
import { worldKey } from "../../_utils/geo"
import { characterHref, characterKey, resolveCharacter, type Character } from "../../_utils/quests"

const TILTS = ["ms-rA", "ms-rB", "ms-rC", "ms-rD"] as const

/** Lowercase and strip accents, so «ines» finds «Inés». */
const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/** Every giver the game has located, once each, in data order. */
function charactersOf(dialogs: IDialogue[]): Character[] {
  const seen = new Set<string>()
  const list: Character[] = []
  for (const dialog of dialogs) {
    for (const loc of dialog.npcLocations ?? []) {
      const key = characterKey(loc)
      if (seen.has(key)) continue
      seen.add(key)
      const character = resolveCharacter(key, dialogs)
      if (character) list.push(character)
    }
  }
  return list
}

/** Personajes — the givers the board knows, each opening their own page. */
export function Personajes({ dialogs, quests }: { dialogs: IDialogue[]; quests: QuestData[] }) {
  const t = useTranslations("misiones.archivo.personajes")
  const tWorld = useTranslations("misiones.enRuta")
  const [search, setSearch] = useState("")

  const characters = useMemo(() => charactersOf(dialogs), [dialogs])
  const shown = useMemo(() => {
    const needle = fold(search.trim())
    if (!needle) return characters
    return characters.filter((c) => fold(c.name ?? "").includes(needle))
  }, [characters, search])

  if (characters.length === 0) return <BoardMemo role="status">{t("empty")}</BoardMemo>

  const placeOf = (character: Character) => {
    const loc = character.locations[0]
    if (!loc) return t("unplaced")
    const key = worldKey(loc.world)
    return t("place", { world: key ? tWorld(`worlds.${key}`) : loc.world, x: Math.round(loc.x), z: Math.round(loc.z) })
  }
  const questCount = (character: Character) =>
    quests.filter((q) => character.lines.some((line) => line.id === q.dialogId)).length

  return (
    <section aria-label={t("ariaLabel")} className="flex flex-col gap-5">
      <SearchField
        className="max-w-[20rem]"
        placeholder={t("searchPlaceholder")}
        aria-label={t("searchLabel")}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {shown.length === 0 ? (
        <BoardMemo role="status" action={{ label: t("viewAll"), onClick: () => setSearch("") }}>
          {t("noResults")}
        </BoardMemo>
      ) : (
        <ul className="ms-cae grid gap-7 [grid-template-columns:repeat(auto-fill,minmax(min(15rem,100%),1fr))]">
          {shown.map((character, index) => (
            <li key={character.key} className="flex">
              <Link
                href={characterHref(character.key)}
                className={cn("ms-pp ms-papel-viejo flex-1", TILTS[index % TILTS.length])}
              >
                <span aria-hidden="true" className="ms-clavo ms-pin-hierro ms-pin-c" />
                <span className="ms-pp-b flex-row items-start gap-3">
                  {character.skin ? <NpcPortrait skin={character.skin} size={48} /> : null}
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-[20px] font-semibold leading-tight text-ms-tinta">
                      {character.name ?? t("unnamed")}
                    </span>
                    <span className="text-[15px] text-ms-tinta-suave">{placeOf(character)}</span>
                    <span className="text-[15px] font-semibold text-ms-tinta-suave">
                      {t("quests", { count: questCount(character) })}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
