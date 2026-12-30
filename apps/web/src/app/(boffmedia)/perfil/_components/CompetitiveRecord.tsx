"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Button, Icon, LoadingState, Select } from "@boffmedia/ui"
import {
  TournamentsService,
  type PersonalRecord,
  type MyTournamentApi,
} from "@/services/api/boffmedia/tournamentsService"

const columns = ["wins", "losses", "draws"] as const
const symbols = ["✓", "×", "="]
export function CompetitiveRecord({ tournaments }: { tournaments: MyTournamentApi[] }) {
  const t = useTranslations("profile.record")
  const [rows, setRows] = useState<PersonalRecord[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const [game, setGame] = useState("all")
  const [limit, setLimit] = useState(20)
  useEffect(() => {
    let active = true
    TournamentsService.record()
      .then((r) => {
        if (!active) return
        if (r.success && r.data) {
          setRows(r.data)
          setFailed(false)
        } else setFailed(true)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [attempt])
  const games = new Map(tournaments.map((x) => [x.gameId, x.gameTitle]))
  const label = (id: number | null) => (id == null ? t("none") : games.get(id) || t("gameId", { id }))
  const ids = [...new Set(rows?.map((r) => r.gameId))]
  const selected = ids.some((id) => String(id) === game) ? game : "all"
  const filtered = (rows ?? []).filter((r) => selected === "all" || String(r.gameId) === selected)
  const total = filtered.reduce((n, r) => n + r.played, 0)
  const counts = columns.map((k) => filtered.reduce((n, r) => n + r[k], 0))
  return (
    <section className="mb-8 grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-24 font-bold">{t("title")}</h2>
          <p className="text-14 text-txt-muted">{t("private")}</p>
        </div>
        <Button size="sm" onClick={() => retry((i) => i + 1)}>
          {t("refresh")}
        </Button>
      </div>
      {failed && <p role="alert">{t("error")}</p>}
      {!rows && !failed && <LoadingState size="panel" />}
      {rows && !rows.length && <p>{t("empty")}</p>}
      {ids.length > 1 && (
        <div className="max-w-xs">
          <Select
            aria-label={t("game")}
            value={selected}
            onChange={(v) => {
              setGame(v)
              setLimit(20)
            }}
            options={[
              { value: "all", label: t("all") },
              ...ids.map((id) => ({ value: String(id), label: label(id) })),
            ]}
          />
        </div>
      )}
      {!!total && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {columns.map((k, i) => (
              <div key={k}>
                <b className="block font-display text-32">{counts[i]}</b>
                <span className="text-14">
                  <span aria-hidden>{symbols[i]}</span> {t(k)}
                </span>
              </div>
            ))}
          </div>
          <div aria-hidden className="flex h-2 gap-px">
            {counts.map((n, i) => (
              <div key={i} style={{ flex: n }} className={["bg-ok", "bg-line-2", "bg-txt-muted"][i]} />
            ))}
          </div>
          <p className="text-14 text-txt-muted">
            {t("summary", {
              total,
              count: filtered.length,
              champions: filtered.filter((r) => r.champion).length,
            })}
          </p>
          <ol>
            {filtered.slice(0, limit).map((r) => (
              <li key={r.tournamentId}>
                <Link
                  className="flex items-center justify-between gap-3 border-b border-line py-3 hover:bg-panel-2"
                  href={`/torneos/${r.slug}`}
                >
                  <div className="min-w-0 break-words">
                    <b>{r.name}</b>{" "}
                    {r.champion && (
                      <span className="text-warn">
                        <Icon name="trophy" size={14} /> {t("champion")}
                      </span>
                    )}
                    <div className="text-13 text-txt-muted">{label(r.gameId)}</div>
                    <div className="mt-2 flex gap-5 tabular-nums">
                      {columns.map((k, i) => (
                        <span key={k}>
                          <span aria-hidden>{symbols[i]}</span>
                          <span className="sr-only">{t(k)}</span> {r[k]}
                        </span>
                      ))}
                    </div>
                  </div>
                  <Icon name="arrow" size={16} />
                </Link>
              </li>
            ))}
          </ol>
          {filtered.length > limit && <Button onClick={() => setLimit((n) => n + 20)}>{t("more")}</Button>}
        </>
      )}
    </section>
  )
}
