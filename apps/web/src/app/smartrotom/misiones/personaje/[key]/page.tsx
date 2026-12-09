"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { BoardError, BoardLoading, BoardSlip } from "../../_components/BoardStatus"
import { BoardSign } from "../../_components/BoardSign"
import { Seal } from "../../_components/Seal"
import { NpcPortrait } from "../../_components/NpcPortrait"
import { useBoard } from "../../_hooks/useBoard"
import { worldKey } from "../../_utils/geo"
import { mapHref, missionHref, resolveCharacter } from "../../_utils/quests"
import { sealOf } from "../../_utils/status"

const ARCHIVO_HREF = "/smartrotom/misiones/archivo?tab=personajes"

/** Personaje — a giver's own page: who they are, what they say and the quests they gave. */
export default function PersonajePage() {
  const t = useTranslations("misiones.personaje")
  const tStates = useTranslations("misiones.states")
  const tPlace = useTranslations("misiones.archivo.personajes")
  const tWorld = useTranslations("misiones.enRuta")
  const tMap = useTranslations("misiones.mapa")
  const format = useFormatter()
  const { key } = useParams<{ key: string }>()
  const { quests, dialogs, isLoading, error, staleRead, readAt, refetch } = useBoard()

  if (isLoading) return <BoardLoading />
  if (error) return <BoardError message={error} title={t("title")} />

  const character = resolveCharacter(key, dialogs)
  const lines = character?.lines.filter((line) => line.text) ?? []
  const given = character ? quests.filter((quest) => character.lines.some((line) => line.id === quest.dialogId)) : []

  return (
    <div className="flex min-h-full flex-col gap-5">
      <BoardSign title={character ? (character.name ?? t("unnamed")) : t("title")} />

      {staleRead && (
        <BoardSlip action={{ label: tStates("retry"), onClick: () => void refetch() }}>
          {tStates("stale", { time: format.dateTime(readAt, { hour: "2-digit", minute: "2-digit" }) })}
        </BoardSlip>
      )}

      {!character ? (
        <BoardSlip action={{ label: t("backToArchivo"), href: ARCHIVO_HREF }}>{t("notFound")}</BoardSlip>
      ) : (
        <div className="ms-cae flex flex-wrap items-start gap-x-8 gap-y-6">
          {character.skin ? (
            <div className="ms-pp ms-papel-viejo ms-rA">
              <span aria-hidden="true" className="ms-clavo ms-pin-hierro ms-pin-c" />
              <div className="ms-pp-b">
                <NpcPortrait skin={character.skin} size={120} full />
              </div>
            </div>
          ) : null}

          <div className="flex min-w-0 max-w-[40rem] flex-[1_1_300px] flex-col gap-6">
            <section className="ms-pp ms-papel-viejo ms-rD">
              <div className="ms-pp-b gap-1 px-5 py-3">
                {character.locations.length === 0 ? (
                  <p className="text-[16px] text-ms-tinta">{tPlace("unplaced")}</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {character.locations.map((loc, index) => {
                      const world = worldKey(loc.world)
                      return (
                        <li key={`${loc.world}-${loc.x}-${loc.z}-${index}`} className="text-[16px] text-ms-tinta">
                          {tPlace("place", {
                            world: world ? tWorld(`worlds.${world}`) : loc.world,
                            x: Math.round(loc.x),
                            z: Math.round(loc.z),
                          })}
                        </li>
                      )
                    })}
                  </ul>
                )}
                {character.locations.length > 0 && given.length > 0 && (
                  <Link href={mapHref(character.key)} className="ms-btn ms-btn-line mt-1 self-start">
                    {tMap("link")}
                  </Link>
                )}
              </div>
            </section>

            <section aria-labelledby="personaje-lines" className="ms-pp ms-papel-viejo ms-rB">
              <span aria-hidden="true" className="ms-clavo ms-pin-rojo ms-pin-i" />
              <div className="ms-pp-b gap-3 px-5 py-4">
                <h2 id="personaje-lines" className="ms-eti !text-ms-tinta-suave">
                  {t("linesTitle")}
                </h2>
                {lines.length === 0 ? (
                  <p className="ms-typed">{t("noLines")}</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {lines.map((line) => (
                      <li key={line.id}>
                        <blockquote className="m-0 border-l-[3px] border-ms-seal-available pl-3.5">
                          <p className="ms-hand-note">{line.text}</p>
                        </blockquote>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <section aria-labelledby="personaje-quests" className="ms-pp ms-papel-viejo ms-rC">
              <span aria-hidden="true" className="ms-clavo ms-pin-hierro ms-pin-d" />
              <div className="ms-pp-b gap-2 px-5 py-4">
                <h2 id="personaje-quests" className="ms-eti !text-ms-tinta-suave">
                  {t("questsTitle", { count: given.length })}
                </h2>
                {given.length === 0 ? (
                  <p className="ms-typed">{t("noQuests")}</p>
                ) : (
                  <ul className="flex flex-col">
                    {given.map((quest, index) => (
                      <li
                        key={quest.id}
                        className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 ${index > 0 ? "border-t border-dashed border-ms-tinta-suave/50" : ""}`}
                      >
                        <Link
                          href={missionHref(quest.id)}
                          className="min-h-6 text-[18px] font-semibold text-ms-tinta underline decoration-ms-cordel-oscuro underline-offset-4"
                        >
                          {quest.name}
                        </Link>
                        <Seal state={sealOf(quest)} size={24} label />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
