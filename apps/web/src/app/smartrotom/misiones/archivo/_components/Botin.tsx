"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import type { QuestData, SatchelItem } from "../../_types"
import { BoardMemo } from "../../_components/BoardStatus"
import { ItemSprite } from "../../_components/ItemSprite"
import { buildSatchel } from "../../_utils/items"

function Tile({ item, tilt }: { item: SatchelItem; tilt: string }) {
  const t = useTranslations("misiones.archivo.botin")
  return (
    <li className={`ms-pp ms-papel-viejo ${tilt}`}>
      <div className="ms-pp-b items-center gap-1 p-3 text-center">
        {item.owned ? (
          <ItemSprite name={item.sprite} size={40} />
        ) : (
          <span aria-hidden="true" className="grid h-10 w-10 place-items-center font-ms-display text-3xl text-ms-tinta-suave">
            ?
          </span>
        )}
        <span className="text-[16px] font-semibold leading-tight text-ms-tinta">{item.name}</span>
        <span className="text-[15px] text-ms-tinta-suave">
          {item.owned ? t("count", { count: item.count }) : t("notObtained")}
        </span>
      </div>
    </li>
  )
}

function Group({ title, note, items, empty }: { title: string; note?: string; items: SatchelItem[]; empty: string }) {
  const tilts = ["ms-rA", "ms-rB", "ms-rC", "ms-rD"]
  return (
    <div className="flex flex-col gap-4">
      <h2 className="ms-tira self-start">{title}</h2>
      {note && <p className="ms-etiq-b self-start">{note}</p>}
      {items.length === 0 ? (
        <BoardMemo role="status">{empty}</BoardMemo>
      ) : (
        <ul className="ms-cae grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(8.5rem,100%),1fr))]">
          {items.map((item, index) => (
            <Tile key={item.item} item={item} tilt={tilts[index % tilts.length]} />
          ))}
        </ul>
      )}
    </div>
  )
}

/** Botín — every reward any quest hands out; earned ones show, the rest stay a mystery. */
export function Botin({ quests }: { quests: QuestData[] }) {
  const t = useTranslations("misiones.archivo.botin")
  const satchel = useMemo(() => buildSatchel(quests), [quests])
  const owned = useMemo(() => satchel.filter((item) => item.owned), [satchel])
  const locked = useMemo(() => satchel.filter((item) => !item.owned), [satchel])

  return (
    <section aria-label={t("ariaLabel")} className="flex flex-col gap-7">
      <Group title={t("ownedTitle")} note={t("ownedNote")} items={owned} empty={t("ownedEmpty")} />
      <Group title={t("lockedTitle")} items={locked} empty={t("lockedEmpty")} />
    </section>
  )
}
