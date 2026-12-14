"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useConsultas, useVoteConsulta } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import { useNow } from "../../_hooks/useNow"
import type { Consulta } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { isConsultaOpen, leadingOptions, sharePercent } from "../../_utils/consultas"
import { BackButton, Button, DetailPane, Empty, LoadError, Rows, Skeleton, Split, Stamp, Tag, Why, type Tone } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"

type Status = "open" | "voted" | "closed"

const statusOf = (c: Consulta, now: number): Status => (!isConsultaOpen(c, now) ? "closed" : c.myVote != null ? "voted" : "open")
const STATUS_TONE: Record<Status, Tone> = { open: "live", voted: "ok", closed: "neu" }

/**
 * Sede › Consultas: what the Government asks the town. One vote per citizen, changeable until the
 * close. The server withholds the counts from a citizen who has not voted (so nobody votes watching
 * the tally) and never sends anyone else's choice: the screen only ever knows `myVote`.
 */
export function Consultas() {
  const t = useTranslations("boletin.sede.consultas")
  const format = useFormatter()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { uuid, isLoading: meLoading } = useGobMe()
  const query = useConsultas(uuid)
  const now = useNow(30_000)

  const list = useMemo(() => {
    const at = (c: Consulta) => Date.parse(c.expiresAt)
    const open = (query.data ?? []).filter((c) => isConsultaOpen(c, now)).sort((a, b) => at(a) - at(b))
    const closed = (query.data ?? []).filter((c) => !isConsultaOpen(c, now)).sort((a, b) => at(b) - at(a))
    return [...open, ...closed]
  }, [query.data, now])

  const code = params.get("id")
  const select = (next: string | null) => router.push(next ? `${pathname}?id=${encodeURIComponent(next)}` : pathname, { scroll: false })
  const selected = list.find((c) => c.code === code) ?? (code ? null : (list[0] ?? null))

  if (meLoading || query.isLoading) return <Skeleton />
  if (query.isError) return <LoadError onRetry={() => void query.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const day = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short" })

  return (
    <Split
      open={Boolean(code && selected)}
      listLabel={t("title")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub")}</p>
        </>
      }
      list={
        list.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          <Rows label={t("title")}>
            {list.map((c) => {
              const status = statusOf(c, now)
              return (
                <button
                  key={c.id}
                  type="button"
                  className="row"
                  style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}
                  aria-current={selected?.id === c.id ? "true" : undefined}
                  onClick={() => select(c.code)}
                >
                  <span>
                    <span className="t">{c.question}</span>
                    <span className="s">{status === "closed" ? t("metaClosed", { date: day(c.expiresAt) }) : t("metaOpen", { date: day(c.expiresAt) })}</span>
                  </span>
                  <span className="r">
                    <Tag tone={STATUS_TONE[status]}>{t(`status.${status}`)}</Tag>
                  </span>
                </button>
              )
            })}
          </Rows>
        )
      }
      detail={
        selected ? (
          <ConsultaDetail key={selected.id} consulta={selected} onBack={() => select(null)} />
        ) : (
          <main className="det">
            <Empty title={t("noneTitle")} body={t("noneBody")} />
          </main>
        )
      }
    />
  )
}

function ConsultaDetail({ consulta: c, onBack }: { consulta: Consulta; onBack: () => void }) {
  const t = useTranslations("boletin.sede.consultas")
  const tl = useTranslations("boletin.locks")
  const format = useFormatter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const vote = useVoteConsulta()
  const now = useNow(30_000)
  const status = statusOf(c, now)
  const open = status !== "closed"
  const [picked, setPicked] = useState<number | null>(c.myVote)
  const [error, setError] = useState<string | null>(null)

  const lock = citizenLock(me, { state: shell.offline ? tl("offlineVote") : picked != null && picked === c.myVote ? t("sameOption") : null })
  const why = lockText(lock)
  const off = lock.off || picked == null || vote.isPending
  const myOption = c.options.find((o) => o.index === c.myVote)
  const total = c.totalVotes ?? c.options.reduce((n, o) => n + (o.votes ?? 0), 0)
  const leaders = open ? [] : leadingOptions(c)
  const early = !open && Date.parse(c.expiresAt) > now
  const closes = format.dateTime(new Date(c.expiresAt), { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

  const send = async () => {
    if (picked == null) return
    setError(null)
    try {
      const chosen = c.options.find((o) => o.index === picked)?.label ?? ""
      await vote.mutateAsync({ id: c.id, choice: picked })
      shell.flash(t(c.myVote == null ? "flash.voted" : "flash.changed", { option: chosen }))
    } catch (e) {
      setError(userMessageFrom(e, t("flash.failed")))
    }
  }

  return (
    <DetailPane>
      <BackButton onClick={onBack} label={t("back")} />
      <Stamp tone={STATUS_TONE[status]}>{t(`status.${status}`)}</Stamp>
      <div className="kick">{`${c.code} · ${t("kind")}`}</div>
      <h2 className="h2" style={{ margin: "8px 0", maxWidth: 540 }}>
        {c.question}
      </h2>
      <p className="lead whitespace-pre-line" style={{ maxWidth: "64ch" }}>
        {c.context}
      </p>
      <p className="mut" style={{ marginTop: 8 }}>
        {`${t("by", { name: c.createdBy.username })} · ${early ? t("closedEarly") : open ? t("closesAt", { date: closes }) : t("closedAt", { date: closes })}${c.resultsVisible ? ` · ${t("votes", { count: total })}` : ""}`}
      </p>
      <div className="cols c2" style={{ marginTop: 14, borderTop: "2px solid var(--i)" }}>
        {open && (
          <div className="sec" style={{ borderBottom: 0 }}>
            <div className="kick">{t("yourVote")}</div>
            <div role="group" aria-label={t("yourVote")}>
              {c.options.map((o) => (
                <button
                  key={o.index}
                  type="button"
                  aria-pressed={picked === o.index}
                  disabled={vote.isPending}
                  onClick={() => setPicked(o.index)}
                  className="mt-2 flex w-full items-center gap-3 rounded-[2px] border border-[var(--h)] px-3.5 py-3 hover:border-[var(--i)] aria-pressed:border-[var(--i)] aria-pressed:bg-[var(--g)] aria-pressed:shadow-[inset_0_0_0_1px_var(--i)] gbq-short:mt-1 gbq-short:py-1.5"
                >
                  <span className="grid h-[18px] w-[18px] flex-none place-items-center rounded-full border-[1.5px] border-[var(--i)]" aria-hidden="true">
                    {picked === o.index && <span className="h-[9px] w-[9px] rounded-full bg-[var(--i)]" />}
                  </span>
                  <span className="gb-b">{o.label}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <Button tone="pri" disabled={off} loading={vote.isPending} aria-describedby={why ? "gb-consulta-why" : undefined} onClick={() => void send()}>
                {c.myVote != null ? t("change") : t("vote")}
              </Button>
              {why && <Why id="gb-consulta-why">{why}</Why>}
            </div>
            {error && (
              <p className="err mt-2" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
        <div className="sec" style={{ borderBottom: 0 }}>
          <div className="kick">{t("tally")}</div>
          {c.resultsVisible ? (
            <>
              {c.options.map((o) => {
                const pct = sharePercent(o.votes ?? 0, total)
                return (
                  <div key={o.index} className="mt-2.5">
                    <div className="flex items-baseline gap-2.5">
                      <span className="gb-grow">
                        <span className="gb-b">{o.label}</span> {leaders.includes(o.index) && <Tag tone="gold">{t("wins")}</Tag>}
                      </span>
                      <span className="mono num">{`${o.votes ?? 0} · ${pct} %`}</span>
                    </div>
                    <div className="meter mt-1.5">
                      <span style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
              {myOption && (
                <p className="mut" style={{ marginTop: 10 }}>
                  {`${t("yours", { option: myOption.label })} ${open ? t("canChange") : ""}`.trim()}
                </p>
              )}
            </>
          ) : (
            <p className="mut" style={{ marginTop: 6 }}>
              {t("hidden")}
            </p>
          )}
        </div>
      </div>
    </DetailPane>
  )
}
