"use client"

import { directDistance, maneuver, placeName, roundaboutExit, travelSeconds } from "../../_utils/roadGuide"
import { shortestRoute, type Itinerary } from "../../_utils/roadRoute"
import { useCallback, useMemo, useEffect, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { roadNetwork, type RoadEdit, type RoadView } from "@/services/mcef/mcefApi"
import { BackButton, Button, DetailPane, Split, SelectField, TextField } from "../boletin"

type Selection = { action: "link" | "node"; index: number }

function Plan({
  view,
  selected,
  pick,
  route,
  draftPath,
  alternative,
}: {
  draftPath?: number[]
  route?: Itinerary | null
  alternative?: Itinerary | null
  view: RoadView
  selected: Selection | null
  pick: (s: Selection) => void
}) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  function include(x: number, z: number) {
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, z)
    bottom = Math.max(bottom, z)
  }
  for (const n of view.nodes) include(n.cell.x, n.cell.z)
  for (const { path } of view.links) for (let i = 0; i < path.length; i += 2) include(path[i], path[i + 1])
  const unit = Math.max(1, (right - left) / 320, (bottom - top) / 220)
  const pad = 23 * unit
  const [zoom, setZoom] = useState(1)
  return (
    <>
      <div
        style={{
          overflow: "auto",
          maxHeight: "42vh",
          background: "#102636",
          borderRadius: 12,
        }}
      >
        <svg
          aria-hidden="true"
          style={{
            width: zoom * 100 + "%",
            height: 39 * zoom + "vh",
            display: "block",
          }}
          viewBox={[left - pad, top - pad, right - left + pad * 2, bottom - top + pad * 2].join(" ")}
        >
          <defs>
            <pattern id="wingull-grid" width={unit * 14} height={unit * 14} patternUnits="userSpaceOnUse">
              <path d={`M 0 0 H ${unit * 14} M 0 0 V ${unit * 14}`} stroke="#294154" strokeWidth={unit * 0.35} />
            </pattern>
          </defs>
          <rect
            x={left - pad}
            y={top - pad}
            width={right - left + 2 * pad}
            height={bottom - top + 2 * pad}
            fill="url(#wingull-grid)"
          />
          {view.links.map((e, index) => {
            const points = e.path.join(" ")
            const active = route?.links.includes(index)
            const bypass = alternative?.links.includes(index)
            const chosen = selected?.action === "link" && selected.index === index
            return (
              <g key={index} style={{ cursor: "pointer" }} onClick={() => pick({ action: "link", index })}>
                <title>
                  {view.nodes[e.a].label} ↔ {view.nodes[e.b].label} · {e.length}
                </title>
                <polyline points={points} fill="none" stroke="transparent" strokeWidth={(12 * unit) / zoom} />
                <polyline
                  points={points}
                  fill="none"
                  stroke={
                    e.closed || e.broken
                      ? "#ff796f"
                      : chosen
                        ? "#ffac60"
                        : bypass
                          ? "#5af1bf"
                          : active
                            ? "#69bcff"
                            : route || alternative
                              ? "#547286"
                              : "#57e5c4"
                  }
                  strokeWidth={((chosen || active || bypass ? 5 : 3) * unit) / zoom}
                  strokeLinejoin="round"
                />
              </g>
            )
          })}
          {draftPath && (
            <polyline
              points={draftPath.join(" ")}
              fill="none"
              stroke="#f8d571"
              strokeWidth={(3 * unit) / zoom}
              strokeDasharray={(6 * unit) / zoom}
              pointerEvents="none"
            />
          )}
          {view.nodes.map((n, index) => (
            <circle
              key={index}
              cx={n.cell.x}
              cy={n.cell.z}
              r={(5 * unit) / zoom}
              stroke="#102636"
              strokeWidth={unit / zoom}
              fill={selected?.action === "node" && selected.index === index ? "#ffc45c" : "#edf5f5"}
              style={{ cursor: "pointer" }}
              onClick={() => pick({ action: "node", index })}
            >
              <title>{n.label}</title>
            </circle>
          ))}
          {view.nodes.map((n, i) => {
            const focus = selected?.action === "node" && selected.index === i
            const below = n.cell.z > (top + bottom) / 2
            const align = n.cell.x < left + unit * 40 ? "start" : n.cell.x > right - unit * 40 ? "end" : "middle"
            const shown = n.code || (n.label.length <= 13 ? n.label : n.label.slice(0, 12) + "…")
            return (
              <text
                key={i}
                x={n.cell.x}
                y={n.cell.z + ((below ? 13 : -9) * unit) / zoom}
                textAnchor={align}
                fontSize={(unit * 5) / zoom}
                fontWeight="bold"
                fill={focus ? "#ffc45c" : "white"}
                stroke="#102636"
                strokeWidth={(unit * 1.6) / zoom}
                paintOrder="stroke"
                style={{ cursor: "pointer" }}
                onClick={() => pick({ action: "node", index: i })}
              >
                {shown}
              </text>
            )
          })}
        </svg>
      </div>
      <div className="hstack" style={{ margin: "10px 0 18px", gap: 6 }}>
        {[1, 2, 4].map((z) => (
          <Button
            key={z}
            tone={zoom === z ? "pri" : "qui"}
            size="sm"
            aria-pressed={zoom === z}
            onClick={() => setZoom(z)}
          >
            {z}×
          </Button>
        ))}
      </div>
    </>
  )
}

export function RoadNetwork({ tabs }: { tabs: ReactNode }) {
  const title = useTranslations("boletin.admin.senal")
  const t = useTranslations("boletin.admin.senal.roads")
  const turnText = (turn: ReturnType<typeof maneuver>, exit: number | null) =>
    turn === "roundabout" ? t("roundabout", { exit: exit ?? "" }) : t(turn)
  const [view, setView] = useState<RoadView>()
  const [selected, setSelected] = useState<Selection | null>(null)
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState("")
  const [pair, setPair] = useState<[number, number] | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [draft, setDraft] = useState({
    label: "",
    road: "",
    code: "",
    enabled: true,
  })
  const [speed, setSpeed] = useState("40")
  const [sketch, setSketch] = useState(false)
  const serial = useRef(0)
  function pick(s: Selection | null) {
    if (busy) return
    setSketch(false)
    setSelected(s)
    if (view && s?.action === "link") {
      const edge = view.links[s.index]
      setPair([edge.a, edge.b])
    } else setPair(null)
    setConfirm(false)
    setMessage("")
    if (view && s?.action === "node") {
      const n = view.nodes[s.index]
      setDraft({
        label: n.label,
        road: n.road,
        code: n.code,
        enabled: n.advertised,
      })
    }
  }
  const load = useCallback(
    async (edit?: RoadEdit) => {
      const id = ++serial.current
      setBusy(true)
      setMessage("")
      setConfirm(false)
      const result = await roadNetwork(edit)
      if (id !== serial.current) return
      setBusy(false)
      if (!result.data) {
        setMessage(result.status === 503 ? t("offline") : result.error || t("error"))
        return
      }
      setView(result.data)
      if (!edit) {
        setSelected(null)
        setPair(null)
      } else {
        setMessage(t("saved"))
        if (edit.action === "node") {
          const n = result.data.nodes[edit.index]
          setDraft({
            label: n.label,
            road: n.road,
            code: n.code,
            enabled: n.advertised,
          })
        }
      }
    },
    [t],
  )
  useEffect(() => {
    void load()
    return () => {
      serial.current++
    }
  }, [load])
  const link = selected?.action === "link" ? view?.links[selected.index] : undefined
  const node = selected?.action === "node" ? view?.nodes[selected.index] : undefined
  const omit = selected?.action === "link" && link && !link.closed && !link.broken ? selected.index : -1
  const route = useMemo(() => (view && pair ? shortestRoute(view, ...pair) : null), [view, pair])
  const alternative = useMemo(
    () => (view && pair && omit >= 0 ? shortestRoute(view, ...pair, omit) : null),
    [view, pair, omit],
  )
  const isolated = useMemo(
    () => !!view && !!link && omit >= 0 && !shortestRoute(view, link.a, link.b, omit),
    [view, link, omit],
  )
  const ends = pair && view && pair[0] !== pair[1] ? pair.map((i) => view.nodes[i].cell) : null
  const choices =
    view?.nodes.map((n, i) => ({
      value: String(i),
      label: n.label + (n.code ? " · " + n.code : ""),
    })) ?? []
  function result(path: Itinerary | null, preview: boolean) {
    if (!view) return null
    return (
      <div
        style={{
          borderLeft: "4px solid " + (preview ? "#179876" : "#3583bd"),
          padding: "6px 12px",
        }}
      >
        <strong>
          {t(preview ? "detour" : "current")}　{path ? t("distance", { value: path.distance }) : t("none")}
        </strong>
        {preview && path && route && (
          <span>
            {" "}
            · {path.distance === route.distance ? t("same") : t("extra", { value: path.distance - route.distance })}
          </span>
        )}
        {path && (
          <p style={{ marginTop: 6 }}>
            {path.nodes.map((id, i) => (
              <span key={id}>
                {i > 0 && <span className="hint"> → {view.links[path.links[i - 1]].length} → </span>}
                {view.nodes[id].label}
              </span>
            ))}
          </p>
        )}
      </div>
    )
  }
  function changePair(next: [number, number]) {
    setPair(next)
    setConfirm(false)
  }
  const status = (
    <p role="status" className="hint">
      {busy ? t("load") : message || (!view?.nodes.length ? t("empty") : t("help"))}
    </p>
  )
  const refresh = (
    <Button size="sm" disabled={busy} onClick={() => void load()}>
      {t("reload")}
    </Button>
  )
  const row = {
    width: "100%",
    display: "block",
    textAlign: "left",
    padding: "12px 22px",
  } as const
  return (
    <Split
      open={!!selected || !!pair}
      listLabel={t("tab")}
      header={
        <>
          <h1 className="h1">{title("title")}</h1>
          {tabs}
          {!selected && status}
          {refresh}
          {!selected && choices.length > 1 && (
            <Button tone="pri" disabled={busy} onClick={() => changePair([0, choices.length - 1])}>
              {t("planner")}
            </Button>
          )}
        </>
      }
      list={
        <div role="tabpanel" id="gb-roads-panel" aria-labelledby="gb-roads-red">
          {view && view.nodes.length > 0 && (
            <>
              <h2 className="sub" style={{ padding: "12px 22px", background: "var(--h2)" }}>
                {t("nodes")}
              </h2>
              {view.nodes.map((n, index) => (
                <button
                  key={index}
                  type="button"
                  className="line"
                  style={row}
                  disabled={busy}
                  onClick={() => pick({ action: "node", index })}
                >
                  {n.label}
                  {n.code && " · " + n.code}
                </button>
              ))}
              <h2 className="sub" style={{ padding: "12px 22px", background: "var(--h2)" }}>
                {t("links")}
              </h2>
              {view.links.map((e, index) => (
                <button
                  key={index}
                  type="button"
                  className="line"
                  style={row}
                  disabled={busy}
                  onClick={() => pick({ action: "link", index })}
                >
                  {view.nodes[e.a].label} ↔ {view.nodes[e.b].label} · {e.length} ·{" "}
                  {t(e.broken ? "broken" : e.closed ? "closed" : "active")}
                </button>
              ))}
            </>
          )}
        </div>
      }
      detail={
        <DetailPane>
          {(selected || pair) && <BackButton label={t("back")} onClick={() => pick(null)} />}
          {view && view.nodes.length > 0 && (
            <>
              <div className="hstack" style={{ justifyContent: "space-between", marginBottom: 14 }}>
                <h2 className="h1">{t("tab")}</h2>
                <span className="hint">
                  {view.nodes.length} {t("nodes")}　·　{view.links.length} {t("links")}
                </span>
              </div>
              <Plan
                view={view}
                selected={selected}
                pick={pick}
                route={route}
                alternative={alternative}
                draftPath={sketch && ends ? ends.flatMap((p) => [p.x, p.z]) : undefined}
              />
              {!node &&
                choices.length > 1 &&
                (pair ? (
                  <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: "0 0 16px" }}>
                    <legend className="sub">{omit >= 0 ? t("trial") : t("planner")}</legend>
                    <div
                      style={{
                        display: "grid",
                        gap: 12,
                        gridTemplateColumns: "repeat(auto-fit,minmax(min(180px,100%),1fr))",
                        alignItems: "end",
                        margin: "10px 0",
                      }}
                    >
                      <SelectField
                        label={t("origin")}
                        value={String(pair[0])}
                        options={choices}
                        onChange={(v) => changePair([Number(v), pair[1]])}
                      />
                      <SelectField
                        label={t("arrival")}
                        value={String(pair[1])}
                        options={choices}
                        onChange={(v) => changePair([pair[0], Number(v)])}
                      />
                      <Button onClick={() => changePair([pair[1], pair[0]])}>{t("swap")}</Button>
                    </div>
                    <div
                      aria-live="polite"
                      style={{
                        display: "grid",
                        gap: 10,
                        gridTemplateColumns: "repeat(auto-fit,minmax(min(265px,100%),1fr))",
                      }}
                    >
                      {pair[0] === pair[1] ? (
                        t("choose")
                      ) : (
                        <>
                          {result(route, false)}
                          {omit >= 0 && result(alternative, true)}
                        </>
                      )}
                    </div>
                    {ends && (
                      <details
                        style={{ marginTop: 12 }}
                        onToggle={(e) => {
                          if (!e.currentTarget.open) setSketch(false)
                        }}
                      >
                        <summary style={{ cursor: "pointer" }}>{t("roadTest")}</summary>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "end",
                            gap: 12,
                            margin: "10px 0",
                          }}
                        >
                          <SelectField
                            label={t("testSpeed")}
                            value={speed}
                            onChange={setSpeed}
                            options={[20, 30, 40, 50, 60, 80, 90, 120].map((v) => ({
                              label: v + " km/h",
                              value: String(v),
                            }))}
                          />
                          <Button size="sm" onClick={() => setSketch(!sketch)}>
                            {t(sketch ? "hideDraft" : "showDraft")}
                          </Button>
                        </div>
                        {sketch && (
                          <p className="hint">
                            {t("draftInfo", {
                              distance: directDistance(ends[0], ends[1]),
                            })}
                          </p>
                        )}
                        {route && (
                          <p>
                            {t("estimate", {
                              seconds: travelSeconds(route.distance, Number(speed)),
                            })}
                          </p>
                        )}
                        {alternative && (
                          <p>
                            {t("detourTime", {
                              seconds: travelSeconds(alternative.distance, Number(speed)),
                            })}
                          </p>
                        )}
                        {route && (
                          <ol>
                            {route.links.map((id, i) => (
                              <li key={id}>
                                {t("step", {
                                  distance: view.links[id].length,
                                  next: placeName(view, route, i + 1),
                                  turn: turnText(maneuver(view, route, i + 1), roundaboutExit(view, route, i + 1)),
                                })}
                              </li>
                            ))}
                          </ol>
                        )}
                      </details>
                    )}
                  </fieldset>
                ) : null)}
            </>
          )}
          {selected && (
            <div
              role="status"
              style={{
                color: message === t("saved") ? "var(--ok)" : "inherit",
                marginBottom: 12,
              }}
            >
              {busy ? t("load") : message}
            </div>
          )}
          {selected && message && message !== t("saved") && refresh}
          {!selected && !pair && view && view.nodes.length > 0 && (
            <>
              {view.nodes.map(
                (n, index) =>
                  n.group && (
                    <button
                      type="button"
                      className="line"
                      key={index}
                      style={row}
                      disabled={busy}
                      onClick={() => pick({ action: "node", index })}
                    >
                      <strong>
                        {n.code} {n.road}
                      </strong>
                      <br />
                      {n.label}
                    </button>
                  ),
              )}
            </>
          )}
          {selected && view && node && (
            <fieldset
              disabled={busy}
              style={{
                border: 0,
                padding: 0,
                display: "grid",
                gap: 14,
                gridTemplateColumns: "repeat(auto-fit, minmax(min(230px,100%),1fr))",
                alignItems: "end",
              }}
            >
              <legend style={{ fontWeight: 700, paddingBottom: 12 }}>
                {node.label}　·　
                {node.cell.x}, {node.cell.z}
              </legend>
              <TextField
                label={t("destination")}
                value={draft.label}
                maxLength={32}
                onChange={(label) => setDraft({ ...draft, label })}
              />
              <label style={{ gridColumn: "1 / -1", order: 1 }}>
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                />{" "}
                {t("visible")}
              </label>
              {node.group && (
                <>
                  <TextField
                    label={t("code")}
                    value={draft.code}
                    maxLength={10}
                    onChange={(code) => setDraft({ ...draft, code })}
                  />
                  <TextField
                    label={t("road")}
                    value={draft.road}
                    maxLength={32}
                    onChange={(road) => setDraft({ ...draft, road })}
                  />
                </>
              )}
              <Button
                style={{ order: 2 }}
                tone="pri"
                disabled={!draft.label.trim() || Boolean(node.group && !(draft.code + draft.road).trim())}
                onClick={() =>
                  void load({
                    version: view.version,
                    action: "node",
                    index: selected.index,
                    ...draft,
                  })
                }
              >
                {t("save")}
              </Button>
            </fieldset>
          )}
          {selected && view && link && (
            <>
              <h2>
                {view.nodes[link.a].label} ↔ {view.nodes[link.b].label}
              </h2>
              <p style={{ margin: "12px 0 18px" }}>
                {link.length} · {t("both")} · {t(link.closed ? "closed" : "active")}
              </p>
              {isolated && (
                <p role="alert" style={{ marginBottom: 10, fontWeight: 700 }}>
                  {t("cut")}
                </p>
              )}
              {link.broken && <p>{t("broken")}</p>}
              <Button
                tone={link.closed ? "pri" : "dan"}
                disabled={busy}
                onClick={() =>
                  link.closed || confirm
                    ? void load({
                        version: view.version,
                        action: "link",
                        index: selected.index,
                        enabled: link.closed,
                      })
                    : setConfirm(true)
                }
              >
                {t(link.closed ? "open" : confirm ? "confirm" : "close")}
              </Button>
            </>
          )}
        </DetailPane>
      }
    />
  )
}
