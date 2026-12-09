"use client"

import Link from "next/link"
import { Fragment, useEffect, useRef, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useBoard } from "../_hooks/useBoard"
import type { IDialogue, NPC, QuestData } from "../_types"
import { buildChains, characterHref, characterKey, missionHref, npcForQuest, tiltFor } from "../_utils/quests"
import { normalizeStatus, STATUS_PAPER_BACKING, sealOf } from "../_utils/status"
import { Seal } from "./Seal"
import { NpcPortrait } from "./NpcPortrait"

/** The three strings: «Desbloquea» (nextQuest), «Requiere» (requiredQuests), «Relacionado» (same giver, deduced). */
export type ThreadKind = "des" | "req" | "rel"

export interface Thread {
  kind: ThreadKind
  quest: QuestData
}

export interface Threads {
  /** Strings that arrive at the quest. */
  incoming: Thread[]
  /** Strings that leave it. */
  outgoing: Thread[]
  /** Same giver, not already tied by a stronger string. */
  related: Thread[]
}

const MAX_RELATED = 4

const HILO_CLASS: Record<ThreadKind, string> = { des: "ms-hilo-des", req: "ms-hilo-req", rel: "ms-hilo-rel" }
const KIND_KEY: Record<ThreadKind, "des" | "req" | "rel"> = { des: "des", req: "req", rel: "rel" }

/**
 * Every string that touches a quest. The game stores `nextQuest` on the quest and
 * `requiredQuests` in its requirements; «Relacionado» is deduced by the app from
 * the giver (`dialogId`). A quest appears once, under its strongest string.
 */
export function threadsFor(quest: QuestData, quests: QuestData[]): Threads {
  const byId = new Map(quests.map((q) => [q.id, q]))
  const seen = new Set<number>([quest.id])
  const incoming: Thread[] = []
  const outgoing: Thread[] = []
  const related: Thread[] = []

  const take = (list: Thread[], kind: ThreadKind, other: QuestData | undefined) => {
    if (!other || seen.has(other.id)) return
    seen.add(other.id)
    list.push({ kind, quest: other })
  }

  for (const other of quests) if (other.nextQuest === quest.id) take(incoming, "des", other)
  for (const id of quest.requirements?.requiredQuests ?? []) take(incoming, "req", byId.get(id))

  take(outgoing, "des", byId.get(quest.nextQuest))
  for (const other of quests) {
    if ((other.requirements?.requiredQuests ?? []).includes(quest.id)) take(outgoing, "req", other)
  }

  if (quest.dialogId > 0) {
    // A giver with many quests would drown the rest: the first few say the thing.
    for (const other of quests) if (other.dialogId === quest.dialogId && related.length < MAX_RELATED) take(related, "rel", other)
  }

  return { incoming, outgoing, related }
}

/** The quests every chain and loose end on the wall is made of, in wall order. */
export function wallOrder(quests: QuestData[]): QuestData[] {
  const { chains, loose } = buildChains(quests)
  return [...chains.flat(), ...loose]
}

/** Where a quest's giver has their own page, or null when no dialog names one. */
export function giverOf(quest: QuestData, dialogs: IDialogue[], npcs: NPC[]) {
  const dialog = dialogs.find((d) => d.id === quest.dialogId)
  if (!dialog) return null
  const place = dialog.npcLocations?.[0]
  return {
    href: characterHref(place ? characterKey(place) : characterKey(quest.dialogId)),
    name: place?.name ?? npcForQuest(npcs, quest)?.name ?? null,
    skin: place?.skin ?? npcForQuest(npcs, quest)?.skin ?? "",
  }
}

/** One string's tag: the paper label that names it. */
export function ThreadTag({ kind, outgoing = false, className }: { kind: ThreadKind; /** A «Requiere» that leaves the paper: the other quest asks for this one. */ outgoing?: boolean; className?: string }) {
  const t = useTranslations("misiones.threadWall")
  const label = outgoing && kind === "req" ? t("reqOut") : t(KIND_KEY[kind])
  return <span className={cn("ms-hilo-tag", HILO_CLASS[kind], className)}>{label}</span>
}

function WallCard({
  quest,
  selected,
  badge,
  onSelect,
}: {
  quest: QuestData
  selected: boolean
  /** The string that ties this card to the selected one, when it is not the plain «Desbloquea». */
  badge: ThreadKind | null
  onSelect: () => void
}) {
  const t = useTranslations("misiones.threadWall")
  const { npcs, dialogs } = useBoard()
  const status = normalizeStatus(quest)
  const seal = sealOf(quest)
  const giver = giverOf(quest, dialogs, npcs)
  // The weathering greys the paper behind the text; a worn paper's ink goes full dark so it keeps 4.5:1.
  const worn = status === "LOCKED" || status === "FAILED"
  // The paper picked on El Tablón can sit past the edge of its row or of the wall: bring it in.
  const paper = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selected) paper.current?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [selected])

  return (
    <div
      ref={paper}
      className={cn("ms-pp ms-papel-viejo w-[9.5rem] flex-none", selected && "ms-sel-oro")}
      style={{ "--r": `${tiltFor(quest.id).toFixed(2)}deg` } as CSSProperties}
      // Under .ms-zoom the browser's own focus scroll can stop short of the row's edge: say it again.
      onFocusCapture={(e) => e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" })}
    >
      <span aria-hidden className="ms-clavo ms-pin-rojo ms-pin-c" />
      <div className={cn("ms-pp-b gap-1", STATUS_PAPER_BACKING[status], worn && "[&_.ms-lab]:!text-ms-tinta")}>
        <button
          type="button"
          aria-pressed={selected}
          onClick={onSelect}
          className="flex min-h-[3.25rem] flex-col items-start gap-1 text-left"
        >
          <Seal state={seal} size={22} label />
          <span className="text-[15px] font-semibold leading-[1.15] text-ms-tinta">{quest.name}</span>
        </button>
        {giver && (
          <Link
            href={giver.href}
            aria-label={t("giverAria", { name: giver.name ?? t("giverUnknown") })}
            className={cn(
              "flex min-h-[26px] items-center gap-1.5 text-[14px] underline decoration-dashed underline-offset-2",
              worn ? "text-ms-tinta" : "text-ms-tinta-suave",
            )}
          >
            {giver.skin ? <NpcPortrait skin={giver.skin} size={20} /> : null}
            <span className="min-w-0 truncate">{giver.name ?? t("giverUnknown")}</span>
          </Link>
        )}
        <Link
          href={missionHref(quest.id)}
          aria-label={t("openAria", { name: quest.name })}
          className="ms-btn ms-btn-line !h-[26px] self-start !px-2"
        >
          {t("open")}
        </Link>
        {badge && <ThreadTag kind={badge} className="absolute -bottom-3 -right-2 z-[2]" />}
      </div>
    </div>
  )
}

/** A string between two papers of a chain: the tag over the line. */
function Connector({ kind = "des" }: { kind?: ThreadKind }) {
  return (
    <div aria-hidden className={cn("flex w-[5.75rem] flex-none flex-col items-center gap-1.5 pt-9", HILO_CLASS[kind])}>
      <ThreadTag kind={kind} />
      <span className="ms-hilo w-full" />
    </div>
  )
}

/** The legend, pinned like one more paper: what each string means. */
function ThreadKey() {
  const t = useTranslations("misiones.threadWall")
  const kinds: ThreadKind[] = ["des", "req", "rel"]
  return (
    <div className="ms-clave self-start">
      <span aria-hidden className="ms-clavo ms-pin-hierro ms-pin-i" />
      <p className="ms-clave-t">{t("key.title")}</p>
      <ul aria-label={t("key.ariaLabel")} className="!flex-col !items-start">
        {kinds.map((kind) => (
          <li key={kind}>
            <span aria-hidden className={cn("flex w-9 flex-none", HILO_CLASS[kind])}>
              <span className="ms-hilo" />
            </span>
            <b>{t(kind)}</b>
            <span className="ms-clave-n">{t(`key.${kind}`)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Quests outside every chain, each a link to its own page. `scroll` caps the list inside the side column. */
function LooseEnds({ quests, selectedId, scroll }: { quests: QuestData[]; selectedId: number | null; scroll: boolean }) {
  const t = useTranslations("misiones.threadWall")
  return (
    <div
      className={cn("ms-clave", scroll ? "flex min-h-0 flex-1 flex-col" : "min-w-[14rem] max-w-[46rem] flex-[2_1_20rem] self-start")}
      style={{ transform: "rotate(-.4deg)" }}
    >
      <span aria-hidden className="ms-clavo ms-pin-hierro ms-pin-c" />
      <p className="ms-clave-t flex-none pt-1">{t("looseEnds")}</p>
      <ul
        className={cn(
          "!block gap-0",
          scroll
            ? "ms-scroll ms-scroll-vivo -mx-2 -my-1.5 min-h-0 flex-1 scroll-py-3 overflow-y-auto px-2 py-1.5"
            : "[column-gap:1.5rem] [columns:13rem]",
        )}
      >
        {quests.map((quest) => (
          <li key={quest.id} className="!block !whitespace-normal [break-inside:avoid]">
            <Link
              href={missionHref(quest.id)}
              aria-current={quest.id === selectedId ? "true" : undefined}
              className={cn("ms-cabo scroll-my-3", quest.id === selectedId && "font-bold")}
            >
              {quest.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * The key card and the quests outside every chain, beside the wall (`scroll`, ≥1180px: the
 * key always shows, the loose ends scroll under it) or after the stacked view (below it).
 */
export function ThreadMargin({ selectedId, scroll = false, className }: { selectedId: number | null; scroll?: boolean; className?: string }) {
  const { quests } = useBoard()
  const { loose } = buildChains(quests)
  return (
    <div className={cn("flex flex-col gap-4", scroll ? "min-h-0" : "flex-row flex-wrap items-start pl-3", className)}>
      <ThreadKey />
      {loose.length > 0 && <LooseEnds quests={loose} selectedId={selectedId} scroll={scroll} />}
    </div>
  )
}

/**
 * La Trama's wall: each chain is a row of papers joined by labelled strings, with
 * the key card and the loose ends beside them (`ThreadMargin`). Chains come from `buildChains`,
 * which walks each quest's real `nextQuest` link.
 */
export function ThreadWall({
  selectedId,
  onSelect,
  className,
}: {
  selectedId: number | null
  onSelect: (id: number) => void
  className?: string
}) {
  const t = useTranslations("misiones.threadWall")
  const { quests } = useBoard()
  const { chains } = buildChains(quests)

  const selected = quests.find((q) => q.id === selectedId) ?? null
  const around = selected ? threadsFor(selected, quests) : null
  const badgeFor = (quest: QuestData): ThreadKind | null => {
    if (!around) return null
    if (around.related.some((th) => th.quest.id === quest.id)) return "rel"
    // «Requiere» marks what the selected paper asks for; «Desbloquea» is already the string in its row.
    if (around.incoming.some((th) => th.kind === "req" && th.quest.id === quest.id)) return "req"
    return null
  }

  return (
    <div role="group" aria-label={t("wallLabel")} className={cn("flex flex-col gap-5", className)}>
      {chains.map((line, index) => (
        <section
          key={line[0].id}
          aria-label={t("chainLabel", { index: index + 1, name: line[0].name })}
          className="flex flex-col gap-1.5"
        >
          <h2 className="ms-lab self-start bg-ms-madera-carril px-2 py-0.5 text-ms-tinta">
            {t("chainLabel", { index: index + 1, name: line[0].name })}
          </h2>
          <div className="ms-scroll ms-scroll-vivo scroll-px-4 overflow-x-auto p-3 pb-2.5">
            <div className="flex w-max items-start pr-4">
              {line.map((quest, col) => (
                <Fragment key={quest.id}>
                  {col > 0 && <Connector />}
                  <WallCard quest={quest} selected={quest.id === selectedId} badge={badgeFor(quest)} onSelect={() => onSelect(quest.id)} />
                </Fragment>
              ))}
            </div>
          </div>
        </section>
      ))}
    </div>
  )
}

/**
 * The same threads as lists: what leads in, the picked paper, what leaves it and
 * who shares its giver. The stacked view below 1180px, with one source of truth
 * for the selection.
 */
export function ThreadStack({ quest, onSelect }: { quest: QuestData; onSelect: (id: number) => void }) {
  const t = useTranslations("misiones.threadWall")
  const { quests } = useBoard()
  const { incoming, outgoing, related } = threadsFor(quest, quests)

  // Picking a row re-renders the stack around the new paper and the pressed row unmounts:
  // keep the keyboard user's place on the centre box (the ring shows for keyboard focus only).
  const centre = useRef<HTMLDivElement>(null)
  const picked = useRef(false)
  useEffect(() => {
    if (!picked.current) return
    picked.current = false
    centre.current?.focus({ preventScroll: true })
  }, [quest.id])

  const group = (title: string, threads: Thread[], leaving = false) =>
    threads.length === 0 ? null : (
      <>
        <h3 className="ms-eti !text-ms-tinta-suave pt-1.5">{title}</h3>
        <ul className="flex flex-col">
          {threads.map(({ kind, quest: other }) => (
            <li key={other.id} className={cn("flex min-h-11 items-center gap-2 py-0.5", HILO_CLASS[kind])}>
              <ThreadTag kind={kind} outgoing={leaving} className="min-w-[5.75rem] text-center" />
              <button
                type="button"
                onClick={() => {
                  picked.current = true
                  onSelect(other.id)
                }}
                className="flex min-h-[2.25rem] min-w-0 flex-1 items-center border border-ms-cordel-oscuro bg-[rgba(255,250,232,.6)] px-2 text-left text-[15px] font-semibold text-ms-tinta"
              >
                <span className="truncate">{other.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </>
    )

  const none = incoming.length + outgoing.length + related.length === 0

  return (
    <div className="flex min-w-0 flex-col">
      {group(t("stack.arriving"), incoming)}
      <div ref={centre} tabIndex={-1} className="my-1.5 flex items-center gap-2 border-2 border-ms-tinta bg-[#FBF3DC] px-3 py-2">
        <Seal state={sealOf(quest)} size={30} />
        <span className="min-w-0 text-[18px] font-semibold leading-[1.1] text-ms-tinta">{quest.name}</span>
      </div>
      {group(t("stack.leaving"), outgoing, true)}
      {group(t("stack.related"), related)}
      {none && <p className="pt-1 text-[15px] text-ms-tinta-suave">{t("stack.none")}</p>}
    </div>
  )
}
