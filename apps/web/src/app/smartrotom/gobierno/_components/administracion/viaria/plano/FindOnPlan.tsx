"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Icon } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network } from "@/app/smartrotom/gobierno/_types/viaria"
import { byCode } from "@/app/smartrotom/gobierno/_utils/viaria/names"
import type { PlanPick } from "../state"
import type { Names } from "../ui"

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
const MOST = 8

/**
 * Finds a road, a junction or a town by name. It is also the way through the plan without a pointer: every segment
 * and every junction the map lets one choose is here, under the code of its road.
 */
export function FindOnPlan({ net, names, onPick }: { net: Network; names: Names; onPick: (pick: PlanPick) => void }) {
  const t = useTranslations("boletin.viaria.plano")
  const id = React.useId()
  const [query, setQuery] = React.useState("")
  const box = React.useRef<HTMLDivElement>(null)

  const all = React.useMemo(() => {
    const nodes = net.nodes
      .map((n) => ({ pick: { kind: "node" as const, id: n.id }, text: names.node(n.id), code: "", place: n.advertised }))
      .filter((n) => n.place || net.segments.filter((s) => s.from === n.pick.id || s.to === n.pick.id).length > 2)
    const segments = net.segments.map((s) => ({ pick: { kind: "segment" as const, id: s.id }, text: names.segment(s.id), code: names.code(s), place: false }))
    return [...nodes.sort((a, b) => Number(b.place) - Number(a.place)), ...segments.sort((a, b) => byCode(a.code, b.code))]
  }, [net, names])
  const needle = plain(query)
  const found = needle ? all.filter((x) => plain(`${x.code} ${x.text}`).includes(needle)).slice(0, MOST) : []

  return (
    <div
      ref={box}
      className="vi-find"
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget)) setQuery("")
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setQuery("")
      }}
    >
      <Icon name="search" />
      <label className="sr-only" htmlFor={id}>
        {t("find")}
      </label>
      <input id={id} value={query} placeholder={t("findHint")} autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
      {needle ? (
        <ul>
          {found.map((x) => (
            <li key={`${x.pick.kind}-${x.pick.id}`}>
              <button
                type="button"
                onClick={() => {
                  setQuery("")
                  onPick(x.pick)
                }}
              >
                <b>{x.text}</b>
                {x.code}
              </button>
            </li>
          ))}
          {found.length === 0 ? <li className="mut">{t("findNone")}</li> : null}
        </ul>
      ) : null}
    </div>
  )
}
