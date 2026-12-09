"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"
import { isMinecraft } from "@/services/mcef/mcefHelper"
import { cn } from "@/lib/utils"
import type { NpcLocation } from "@/types/misiones"
import { BoardError, BoardLoading, BoardMemo, BoardReadOnly, BoardSlip } from "./_components/BoardStatus"
import { BoardSign } from "./_components/BoardSign"
import { EventNotices } from "./_components/EventNotice"
import { giverHref } from "./_components/QuestSheet"
import { Seal } from "./_components/Seal"
import { TrackedQuestPaper, type TrackedRoute } from "./_components/TrackedQuestPaper"
import { useOpenEvents, usePlayerPosition } from "./_hooks/queries"
import { useBoard } from "./_hooks/useBoard"
import { useWaypoint } from "./_hooks/useWaypoint"
import type { NPC, QuestData } from "./_types"
import { distanceAndBearing, nearestLocation, OVERWORLD, worldKey, type Dir, type PlayerPos } from "./_utils/geo"
import { giverLocations, mapHref, missionHref, nextObjective, npcForQuest } from "./_utils/quests"
import { normalizeStatus, sealOf } from "./_utils/status"
import { MAX_TRACKED } from "./_utils/tracked"

const BOARD_HREF = "/smartrotom/misiones/tablon"

/** Compass rotation of each of the eight bearings (north is up). */
const DIR_DEGREES: Record<Dir, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SO: 225, O: 270, NO: 315 }

/** Where a quest's giver is from the player: a target spot plus a bearing when it is in the same dimension. */
interface Heading {
  target: NpcLocation
  bearing: { blocks: number; dir: Dir } | null
}

function headingTo(
  player: (PlayerPos & { y: number }) | null,
  locations: NpcLocation[],
): Heading | null {
  if (locations.length === 0) return null
  if (!player) return { target: locations[0], bearing: null }
  const near = nearestLocation(player, locations)
  if (!near) return { target: locations[0], bearing: null }
  return { target: near, bearing: distanceAndBearing(player, near) }
}

/** En ruta — what the player is doing and which way to walk. Thin: it reads, then hangs papers. */
export default function EnRutaPage() {
  const t = useTranslations("misiones.enRuta")
  const tStates = useTranslations("misiones.states")
  const tTracked = useTranslations("misiones.trackedQuest")
  const tWaypoint = useTranslations("misiones.waypoint")
  const tMap = useTranslations("misiones.mapa")
  const format = useFormatter()
  const { quests, npcs, dialogs, isLoading, error, staleRead, readAt, refetch, trackedQuests, hasPinned, track, untrack, source } = useBoard()
  // Events read the public API in game and on the website; a signed-out or unlinked reader has no board to mark.
  const { events, byQuest, now } = useOpenEvents(source === "game" || source === "api")
  const { position } = usePlayerPosition()
  const { state: waypoint, mark, reset } = useWaypoint()

  // The Rumbo plaque follows one paper. With several, the player picks which; by default the first
  // that has a giver to walk to (a plaque with nothing to show would leave «En la brújula» pointing nowhere).
  const [compassId, setCompassId] = useState<number | null>(null)
  const inGame = isMinecraft()
  const player = inGame ? position : null
  const hasRoute = (quest: QuestData) => !!player && !!headingTo(player, giverLocations(dialogs, quest))
  const compassQuest =
    trackedQuests.find((quest) => quest.id === compassId) ?? trackedQuests.find(hasRoute) ?? trackedQuests[0] ?? null
  const several = trackedQuests.length > 1
  // Three papers take the whole row and the plaque lies under them as a bar; two leave room for it beside them.
  const wide = trackedQuests.length >= MAX_TRACKED

  // A new waypoint is a new question: drop the last answer when the plaque's quest changes.
  const aimedId = compassQuest?.id
  useEffect(() => reset(), [aimedId, reset])

  const trackedKey = trackedQuests.map((quest) => quest.id).join(",")
  const others = useMemo(
    () => quests.filter((quest) => !trackedKey.split(",").includes(String(quest.id)) && normalizeStatus(quest) === "ACTIVE"),
    [quests, trackedKey],
  )

  // Pinning or unpinning removes the control the keyboard was on: say where focus goes next.
  const landOn = useRef<{ title: number } | "first" | null>(null)
  useEffect(() => {
    const target = landOn.current
    landOn.current = null
    if (!target) return
    const selector = target === "first" ? "[data-quest-title]" : `[data-quest-title="${target.title}"]`
    document.querySelector<HTMLElement>(selector)?.focus()
  }, [trackedKey])

  if (isLoading) return <BoardLoading />
  if (error) return <BoardError message={error} title={t("title")} />

  const worldName = (world: string) => {
    const key = worldKey(world)
    return key ? t(`worlds.${key}`) : world
  }
  const giverOf = (quest: QuestData): NPC | undefined => npcForQuest(npcs, quest)

  const routeOf = (quest: QuestData): TrackedRoute | undefined => {
    const heading = headingTo(player, giverLocations(dialogs, quest))
    if (!heading || !player) return undefined
    return heading.bearing ?? { world: worldName(heading.target.world) }
  }

  const heading = compassQuest && inGame ? headingTo(player, giverLocations(dialogs, compassQuest)) : null
  const giverName = (compassQuest && giverOf(compassQuest)?.name) || heading?.target.name || ""
  const mapLinkFor = compassQuest && giverLocations(dialogs, compassQuest).length > 0 ? compassQuest : null

  return (
    <div className="flex min-h-full flex-col gap-5">
      <BoardSign title={t("title")}>
        {player ? (
          <p className="ms-etiq ms-loop">
            <span className="ms-etiq-b">
              {t("position", {
                world: worldName(player.dimension ?? OVERWORLD),
                x: Math.round(player.x),
                z: Math.round(player.z),
              })}
            </span>
          </p>
        ) : null}
      </BoardSign>

      <BoardReadOnly />

      {staleRead && (
        <BoardSlip action={{ label: tStates("retry"), onClick: () => void refetch() }}>
          {tStates("stale", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit" }) })}
        </BoardSlip>
      )}

      <EventNotices events={events} now={now} boardHref={BOARD_HREF} />

      {!compassQuest ? (
        <BoardMemo role="status" action={{ label: t("goBoard"), href: BOARD_HREF }}>
          {t("nothingPinned")}
        </BoardMemo>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start gap-x-6 gap-y-6">
            <div className={cn("min-w-0 flex flex-col gap-3", wide ? "w-full flex-[1_1_100%]" : several ? "flex-[999_1_480px]" : "max-w-[26rem] flex-[1_1_300px]")}>
              {several && (
                <h2 className="ms-tira self-start">
                  {t("trackedHeading", { count: trackedQuests.length, max: MAX_TRACKED })}
                  <small className="ml-1.5 font-normal normal-case tracking-normal">{t("deviceOnly")}</small>
                </h2>
              )}
              {/* Each strip names its own bearing; the plaque beside gives the followed one's distance and heading. */}
              <div
                className={cn("ms-cae min-w-0", several ? "grid gap-[18px]" : "")}
                style={several ? { gridTemplateColumns: "repeat(auto-fit, minmax(min(214px, 100%), 1fr))" } : undefined}
              >
                {trackedQuests.map((quest) => (
                  <TrackedQuestPaper
                    key={quest.id}
                    quest={quest}
                    giver={giverOf(quest)}
                    giverPage={giverHref(dialogs, quest, position)}
                    route={several ? routeOf(quest) : undefined}
                    compass={several ? { active: quest.id === compassQuest.id, onPick: () => setCompassId(quest.id) } : undefined}
                    event={byQuest.get(quest.id)}
                    now={now}
                    onRelease={
                      hasPinned
                        ? () => {
                            landOn.current = "first"
                            untrack(quest)
                          }
                        : undefined
                    }
                  />
                ))}
              </div>
              {mapLinkFor && (
                <Link href={mapHref(mapLinkFor.id)} className="ms-btn ms-btn-ink self-start">
                  {tMap("link")}
                </Link>
              )}
            </div>

            {inGame && heading && (
              <section
                className={cn(
                  "ms-plaque ms-ru-brujula min-w-0",
                  wide
                    ? "w-full flex-[1_1_100%] !flex-row flex-wrap items-center justify-between gap-x-8"
                    : cn("max-w-[34rem]", several ? "flex-[1_1_320px]" : "flex-[1_1_260px]"),
                )}
              >
                <span aria-hidden="true" className="ms-clavo" style={{ top: 7, left: 7 }} />
                <span aria-hidden="true" className="ms-clavo" style={{ top: 7, right: 7 }} />
                <span aria-hidden="true" className="ms-clavo" style={{ bottom: 7, left: 7 }} />
                <span aria-hidden="true" className="ms-clavo" style={{ bottom: 7, right: 7 }} />
                <h2 className={cn("ms-ru-rumbo-h ms-lab text-center text-[#D9A441]", wide && "w-full")}>{t("rumbo")}</h2>
                <div className="ms-ru-fila flex items-center gap-3.5">
                  <svg
                    role="img"
                    aria-label={t("compass", { dir: heading.bearing ? t(`dirs.${heading.bearing.dir}`) : "—" })}
                    width="96"
                    height="96"
                    viewBox="0 0 96 96"
                    className="ms-ru-compass flex-none"
                    style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,.6))" }}
                  >
                    <circle cx="48" cy="48" r="46" fill="#8A6420" />
                    <circle cx="48" cy="48" r="45" fill="none" stroke="#F3E2A8" strokeWidth="1" />
                    <circle cx="48" cy="48" r="41" fill="#150C06" stroke="#D9A441" strokeWidth="2" />
                    <circle cx="48" cy="48" r="33" fill="none" stroke="#6B4520" strokeWidth="1" strokeDasharray="2 5" />
                    <path d="M48 9v8M48 79v8M9 48h8M79 48h8" stroke="#D2BC8C" strokeWidth="2" />
                    <text x="48" y="29" textAnchor="middle" fontFamily="Cinzel, serif" fontSize="12" fontWeight="700" fill="#D2BC8C">
                      N
                    </text>
                    {heading.bearing && (
                      <g className="ms-loop ms-ru-tiembla">
                        <g
                          style={{
                            transform: `rotate(${DIR_DEGREES[heading.bearing.dir]}deg)`,
                            transformOrigin: "48px 48px",
                            transition: "transform .5s cubic-bezier(.3,1.6,.5,1)",
                          }}
                        >
                          <path d="M48 16l8 32H40z" fill="#D9A441" />
                          <path d="M48 80l-8-32h16z" fill="#4A2E17" />
                        </g>
                      </g>
                    )}
                    <circle cx="48" cy="48" r="4" fill="#150C06" stroke="#D9A441" strokeWidth="2" />
                  </svg>
                  <div className="min-w-0">
                    {heading.bearing ? (
                      <>
                        <p className="ms-ru-dist text-[34px] font-semibold leading-none">{t("distance", { blocks: heading.bearing.blocks })}</p>
                        <p className="text-[17px]">{t("heading", { dir: t(`dirs.${heading.bearing.dir}`), giver: giverName })}</p>
                      </>
                    ) : (
                      <p className="text-[17px]">{t("elsewhere", { giver: giverName, world: worldName(heading.target.world) })}</p>
                    )}
                    <p className="text-sm text-[#D2BC8C]">
                      {t("coords", {
                        x: Math.round(heading.target.x),
                        z: Math.round(heading.target.z),
                        world: worldName(heading.target.world),
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-start gap-1.5">
                  <button
                    type="button"
                    disabled={waypoint === "pending"}
                    className="ms-btn ms-btn-gold"
                    onClick={() => {
                      const { name, x, y, z, world } = heading.target
                      void mark({ name, x, y, z, world })
                    }}
                  >
                    {tWaypoint("mark")}
                  </button>
                  <p role="status" className="min-h-[1.25rem] text-[15px] text-[#D2BC8C]">
                    {waypoint === "marked"
                      ? tWaypoint("marked")
                      : waypoint === "exists"
                        ? tWaypoint("exists")
                        : waypoint === "failed"
                          ? tWaypoint("failed")
                          : ""}
                  </p>
                </div>
              </section>
            )}
          </div>

          {others.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="ms-tira">{t("alsoActive")}</h2>
              <ul className="ms-cae flex flex-col gap-2">
                {others.map((quest) => {
                  const route = routeOf(quest)
                  const next = nextObjective(quest)
                  return (
                    <li key={quest.id} className="ms-pp ms-papel-tira">
                      <span aria-hidden="true" className="ms-pin-hierro" style={{ top: "50%", left: -5, marginTop: -7 }} />
                      <div className="ms-pp-b !flex-row flex-wrap items-center gap-x-3 gap-y-1">
                        <Seal state={sealOf(quest)} size={26} />
                        <div className="min-w-0 flex-1">
                          <Link href={missionHref(quest.id)} className="inline-flex min-h-7 items-center text-lg font-semibold leading-[1.15] text-inherit no-underline hover:underline">
                            {quest.name}
                          </Link>
                          {next && (
                            <p className="text-[15px] text-ms-ink-3">
                              {t("step", { name: next.name, progress: next.progress, total: next.total })}
                            </p>
                          )}
                        </div>
                        {route && (
                          <p className="ms-typed flex-none text-ms-ink-3">
                            {"world" in route
                              ? tTracked("world", { world: route.world })
                              : tTracked("bearing", { blocks: route.blocks, dir: t(`dirs.${route.dir}`) })}
                          </p>
                        )}
                        <button
                          type="button"
                          className="ms-btn ms-btn-line flex-none"
                          onClick={() => {
                            landOn.current = { title: quest.id }
                            track(quest)
                          }}
                        >
                          {t("pin")}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
