"use client"

import { use, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { Icon } from "@boffmedia/ui"

type Board = {
  version: number
  round: number
  table: number
  top: string
  bot: string
  status: "ready" | "live" | "completed"
  topScore: number | null
  botScore: number | null
  winner: "top" | "bot" | null
  bracket: string
}

export default function Page({ params }: { params: Promise<{ slug: string; mid: string }> }) {
  const { slug, mid } = use(params)
  return <BoardView key={slug + "/" + mid} slug={encodeURIComponent(slug)} mid={encodeURIComponent(mid)} />
}

function BoardView({ slug, mid }: { slug: string; mid: string }) {
  const t = useTranslations("torneos.report")
  const search = useSearchParams()
  const obs = search.has("obs")
  const [board, show] = useState<Board | null>()
  const [paused, pause] = useState(false)
  useEffect(() => {
    let active = true,
      failures = 0,
      timer: ReturnType<typeof setTimeout>
    let latest = -1
    const abort = new AbortController()
    async function load() {
      const timeout = AbortSignal.timeout(9000)
      try {
        const r = await fetch(`${process.env.NEXT_PUBLIC_API}/tournaments/${slug}/broadcast/${mid}`, {
          credentials: "omit",
          cache: "no-store",
          signal: AbortSignal.any([abort.signal, timeout]),
        })
        if (!active) return
        if ([400, 401, 403, 404, 410].includes(r.status)) {
          show(null)
          pause(false)
          return
        }
        if (!r.ok) throw Error()
        const b: Board = (await r.json()).data
        if (!active) return
        if (!b || !Number.isInteger(b.version) || !["ready", "live", "completed"].includes(b.status))
          throw Error()
        if (b.version < latest) return
        failures = 0
        pause(false)
        latest = b.version
        const { version, round, table, top, bot, status, winner, bracket } = b
        show({
          version,
          round,
          table,
          top,
          bot,
          status,
          bracket,
          winner: status === "completed" ? winner : null,
          topScore: status === "completed" ? b.topScore : null,
          botScore: status === "completed" ? b.botScore : null,
        })
      } catch {
        if (active && ++failures >= 2) pause(true)
      } finally {
        if (active) timer = setTimeout(load, 10000)
      }
    }
    void load()
    return () => {
      active = false
      clearTimeout(timer)
      abort.abort()
    }
  }, [slug, mid])
  const done = board?.status === "completed"
  const status = done ? t("official") : board?.status === "live" ? t("inGame") : t("noScore")
  const round =
    board &&
    [
      t("roundNo", { n: board.round }),
      board.bracket === "third"
        ? t("thirdPlace")
        : board.bracket === "grand"
          ? t("grandFinal")
          : board.bracket === "losers"
            ? t("lower")
            : null,
    ]
      .filter(Boolean)
      .join(" · ")
  const sides = ["top", "bot"] as const
  const names = search.get("nombres")
  const back = <Link href={`/torneos/${slug}`}>← {t("toTournament")}</Link>
  if (obs)
    return (
      <main
        style={{
          position: "fixed",
          inset: 0,
          background: "transparent",
          color: "white",
          fontFamily: "Saira, sans-serif",
        }}
      >
        <style>
          {"html,body{background:transparent!important;overflow:hidden}nextjs-portal{display:none!important}"}
        </style>
        {search.has("guia") && (
          <div style={{ position: "absolute", inset: "5%", outline: "2px dashed orange" }} />
        )}
        {board && (
          <div
            style={{
              position: "absolute",
              left: "5%",
              right: "5%",
              [search.get("pos") === "abajo" ? "bottom" : "top"]: "5%",
              display: "grid",
              gridTemplateColumns: "1fr 22% 1fr",
              background: "#13161d",
              borderTop: "5px solid #ff6300",
              alignItems: "center",
              fontSize: 30,
              padding: "16px 28px",
              gap: 22,
            }}
          >
            {sides.map((side, i) => (
              <div
                key={side}
                style={{
                  gridColumn: i ? 3 : 1,
                  gridRow: 1,
                  display: "flex",
                  flexDirection: i ? "row-reverse" : "row",
                  alignItems: "center",
                  minWidth: 0,
                  gap: 20,
                  color: board.winner === side ? "#30dc86" : "white",
                }}
              >
                <b
                  style={{
                    flex: 1,
                    fontSize: names === "ajustar" ? Math.max(28, Math.min(48, 960 / board[side].length)) : 44,
                    overflowWrap: "anywhere",
                    display: "-webkit-box",
                    WebkitBoxOrient: "vertical",
                    WebkitLineClamp: names === "cortar" ? 1 : 2,
                    overflow: "hidden",
                    lineHeight: 1.15,
                    textAlign: i ? "right" : "left",
                  }}
                >
                  {board[side]}
                </b>
                {done && <b style={{ fontSize: 72 }}>{board[i ? "botScore" : "topScore"]}</b>}
              </div>
            ))}
            <div style={{ gridColumn: 2, gridRow: 1, textAlign: "center", fontSize: 28 }}>
              <b>{t("tableNo", { n: board.table })}</b> · {round}
              <div>{paused && !done ? t("paused") : status}</div>
            </div>
          </div>
        )}
      </main>
    )
  return (
    <main className="min-h-screen bg-[#0b0e12] px-4 py-8 text-white">
      <div className="mx-auto grid max-w-3xl gap-5">
        {back}
        {paused && <p role="status">{t("paused")}</p>}
        {!board && <p>{t(board === null ? "unavailable" : "fetching")}</p>}
        {board && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h1 className="font-display text-32 font-bold">{t("tableNo", { n: board.table })}</h1>
                {round}
              </div>
              <strong className={done ? "text-[#30dc86]" : ""}>
                {done && <Icon name="check" size={18} />} {status}
              </strong>
            </div>
            <div className="border border-[#343b49] bg-[#13161d]">
              {sides.map((side, i) => (
                <div key={side}>
                  {i === 1 && <div className="border-y border-[#343b49] py-2 text-center">{t("versus")}</div>}
                  <div
                    className="flex items-center justify-between gap-3 p-5 font-display text-24 font-bold"
                    style={{ color: board.winner === side ? "#30dc86" : "white" }}
                  >
                    <span className="min-w-0 break-words">{board[side]}</span>
                    {done && (
                      <b className="text-32">
                        {board.winner === side && "✓ "}
                        {board[i ? "botScore" : "topScore"]}
                      </b>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <a href="?obs=1" className="text-14 text-white/70">
              OBS · 1920 × 1080
            </a>
          </>
        )}
      </div>
    </main>
  )
}
