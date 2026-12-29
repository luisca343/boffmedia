"use client"
import { useEffect, useState } from "react"
import { useTranslations, useLocale } from "next-intl"
import Link from "next/link"
import { Button, Field, Select, Modal, LoadingState, Icon } from "@boffmedia/ui"
import {
  TournamentsService,
  type CircuitOption,
  type CircuitBoard,
} from "@/services/api/boffmedia/tournamentsService"

const distinct = (values: string[]) => [...new Set(values)]
const series = (o: CircuitOption) => o.circuit + " · " + o.season
export default function Circuit() {
  const t = useTranslations("torneos.listing")
  const [options, setOptions] = useState<CircuitOption[]>()
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  const [id, select] = useState<number>()
  useEffect(() => {
    let active = true
    fail(false)
    TournamentsService.circuits()
      .then((r) => {
        if (!active) return
        if (!r.success || !r.data) {
          fail(true)
          return
        }
        const fromUrl = Number(new URLSearchParams(location.search).get("id"))
        select(fromUrl ? r.data.find((o) => o.eventIds.includes(fromUrl))?.id : r.data[0]?.id)
        setOptions(r.data)
      })
      .catch(() => {
        if (active) fail(true)
      })
    return () => {
      active = false
    }
  }, [attempt])
  const selected = options?.find((o) => o.id === id)
  const scope = options?.filter((o) => selected && series(o) === series(selected)) ?? []
  const games = [...new Map(scope.map((o) => [o.gameId, o.game])).entries()]
  const choose = (o?: CircuitOption) => {
    if (!o) return
    select(o.id)
    window.history.replaceState(null, "", "?id=" + o.id)
  }
  return (
    <main className="wrap mx-auto grid max-w-5xl gap-6 py-8 pb-24">
      <div>
        <Link href="/torneos?mode=vgc" className="text-14 text-txt-muted">
          ← {t("vgc")}
        </Link>
        <h1 className="mt-4 font-display text-32 font-bold">{t("circuit")}</h1>
      </div>
      {failed ? (
        <Button onClick={() => retry((i) => i + 1)}>{t("retryCircuit")}</Button>
      ) : !options ? (
        <LoadingState size="page" />
      ) : !selected ? (
        <p>{t("noCircuit")}</p>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label={t("season")}>
              <Select
                value={series(selected)}
                options={distinct(options.map(series)).map((value) => ({ value, label: value }))}
                onChange={(v) => choose(options.find((o) => series(o) === v))}
              />
            </Field>
            <Field label={t("circuitGame")}>
              <Select
                value={String(selected.gameId)}
                options={games.map(([key, label]) => ({ value: String(key), label }))}
                onChange={(v) => choose(scope.find((o) => o.gameId === +v))}
              />
            </Field>
            <Field label={t("division")}>
              <Select
                value={selected.division}
                options={scope
                  .filter((o) => o.gameId === selected.gameId)
                  .map((o) => ({ value: o.division, label: t(o.division) }))}
                onChange={(v) => choose(scope.find((o) => o.gameId === selected.gameId && o.division === v))}
              />
            </Field>
          </div>
          <Board key={selected.id} event={selected} />
        </>
      )}
    </main>
  )
}

function Board({ event }: { event: CircuitOption }) {
  const t = useTranslations("torneos.listing")
  const locale = useLocale()
  const [tab, setTab] = useState("standingsTab")
  const [board, set] = useState<CircuitBoard | null>()
  const [player, view] = useState<number>()
  const [tier, category] = useState("regional")
  const [limit, more] = useState(20)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    set(undefined)
    TournamentsService.circuit(event.id)
      .then((r) => {
        if (active) set(r.data ?? null)
      })
      .catch(() => {
        if (active) set(null)
      })
    return () => {
      active = false
    }
  }, [event.id, attempt])
  if (board === undefined) return <LoadingState size="panel" />
  if (board === null) return <Button onClick={() => retry((i) => i + 1)}>{t("retryCircuit")}</Button>
  const person = player == null ? undefined : board.rows[player]
  const percent = (n: number) => n.toLocaleString(locale, { style: "percent", maximumFractionDigits: 2 })
  return (
    <>
      <div className="flex flex-wrap gap-4 border-b border-line">
        {["standingsTab", "eventsTab", "pointsTab"].map((k) => (
          <button
            type="button"
            className="min-h-11 border-b-2 border-transparent font-display font-semibold uppercase aria-pressed:border-accent"
            key={k}
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
          >
            {t(k)}
          </button>
        ))}
      </div>
      {tab === "standingsTab" && (
        <section>
          <h2 className="font-display text-24 font-bold">{t("rankingFor", { game: event.game })}</h2>
          <p className="mb-4 text-14 text-txt-muted">{t("publicOnly")}</p>
          <div className="grid grid-cols-[3.5rem_1fr_auto] gap-2 bg-panel px-3 py-2 text-13 text-txt-muted">
            <span>{t("place")}</span>
            <span>{t("playerName")}</span>
            <span>{t("pointsTab")}</span>
          </div>
          {board.rows.slice(0, limit).map((row, i) => (
            <button
              type="button"
              key={i}
              className="grid min-h-14 w-full grid-cols-[3.5rem_1fr_auto] items-center gap-2 border-b border-line px-3 py-3 text-left hover:bg-panel-2"
              onClick={() => view(i)}
            >
              <b className="font-display text-20">{row.rank}</b>
              <span className="min-w-0 break-words font-bold">
                {row.name}
                <span className="block text-13 font-normal text-txt-muted">
                  {t("winRate", { rate: percent(row.winRate) })}
                </span>
              </span>
              <b>
                {row.points} <Icon name="arrow" size={14} />
              </b>
            </button>
          ))}
          {limit < board.rows.length && (
            <Button className="my-4" onClick={() => more((n) => n + 20)}>
              {t("morePlayers")}
            </Button>
          )}
          <p className="mt-4 text-14 text-txt-muted">{t("circuitTie")}</p>
          {person && (
            <Modal open onClose={() => view(undefined)} title={person.name}>
              <p className="mb-4 font-bold">
                {person.points} CP · {t("winRate", { rate: percent(person.winRate) })}
              </p>
              {person.results.map((r) => (
                <div key={r.slug} className="grid gap-1 border-b border-line py-3">
                  <Link href={"/torneos/" + r.slug} className="break-words font-bold">
                    {r.name} ↗
                  </Link>
                  <span>
                    {t(r.tier)} · {t("place")} {r.place} · {r.points} CP
                  </span>
                  <span className="text-14 text-txt-muted">
                    {t(r.counted ? "included" : r.points ? "overLimit" : "noAward")}
                  </span>
                </div>
              ))}
            </Modal>
          )}
        </section>
      )}
      {tab === "eventsTab" && (
        <section>
          {board.calendar.map((e) => (
            <Link className="block border-b border-line py-4" href={"/torneos/" + e.slug} key={e.id}>
              <b>{e.name} ↗</b>
              <p>
                {t(e.tier)} · {e.attendance} check-ins{" "}
                {e.start && " · " + new Date(e.start).toLocaleDateString(locale)}
              </p>
            </Link>
          ))}
        </section>
      )}
      {tab === "pointsTab" && (
        <section className="grid gap-4">
          <h2 className="font-display text-24 font-bold">Championship Points · {board.ruleset}</h2>
          <p>{t("pointLimits", board.limits)}</p>
          <Field label={t("tier")}>
            <Select
              value={tier}
              onChange={category}
              options={Object.keys(board.awards).map((value) => ({ value, label: t(value) }))}
            />
          </Field>
          <table className="w-full text-left tabular-nums">
            <thead>
              <tr>
                <th>{t("place")}</th>
                <th>{t("minimumPlayers")}</th>
                <th>CP</th>
              </tr>
            </thead>
            <tbody>
              {board.awards[tier].map(([end, min, points], i, all) => {
                const start = i ? all[i - 1][0] + 1 : 1
                return (
                  <tr className="border-b border-line" key={end}>
                    <td className="py-3">{start === end ? end : start + "–" + end}</td>
                    <td>{min || "—"}</td>
                    <td>{points}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}
