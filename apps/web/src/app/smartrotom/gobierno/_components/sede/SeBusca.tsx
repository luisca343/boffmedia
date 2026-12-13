"use client"

import { useMemo } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useBuscados, useTramitesQuery } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Buscado, TramiteAviso } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { nameOf } from "../../_utils/personRef"
import { Button, Empty, Facts, Head, LoadError, Section, Skeleton, Split, Stamp, Tag, Why, BackButton, DetailPane, type Tone } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { AvisoDialog } from "./AvisoDialog"
import { outcomeText } from "./outcomeText"

const SEVERITY_TONE: Record<Buscado["severity"], Tone> = { low: "neu", medium: "pend", high: "bad", critical: "bad" }
const STATUS_TONE: Record<Buscado["status"], Tone> = { active: "bad", captured: "ok", withdrawn: "neu" }
const AVISO_TONE: Record<string, Tone> = { pending: "pend", confirmed: "ok", discarded: "neu" }

const ts = (iso: string | null | undefined) => (iso ? Date.parse(iso) || 0 : 0)

/**
 * Sede › Se busca: the wanted posters of Teras. Active orders are posters, closed ones list below
 * with how they ended, and the open one rides in `?id=<code>` (a notice links straight to it).
 * Any signed-in citizen can read; sending a sighting needs a linked identity and is locked, with its
 * reason printed beside the button, on their own order, a closed one and while offline.
 */
export function SeBusca() {
  const t = useTranslations("boletin.sede.sebusca")
  const tst = useTranslations("boletin.status")
  const format = useFormatter()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const orders = useBuscados({ pageSize: 100 })
  const money = (n: number) => `${format.number(n)} ₽`

  const { active, closed } = useMemo(() => {
    const items = orders.data?.items ?? []
    return {
      active: items.filter((b) => b.status === "active").sort((a, b) => b.bounty - a.bounty || ts(b.createdAt) - ts(a.createdAt)),
      closed: items.filter((b) => b.status !== "active").sort((a, b) => ts(b.capturedAt ?? b.updatedAt) - ts(a.capturedAt ?? a.updatedAt)),
    }
  }, [orders.data])

  const code = params.get("id")
  const select = (next: string | null) => router.push(next ? `${pathname}?id=${encodeURIComponent(next)}` : pathname, { scroll: false })
  const all = [...active, ...closed]
  const selected = all.find((b) => b.code === code) ?? (code ? null : (all[0] ?? null))

  if (orders.isLoading) return <Skeleton />
  if (orders.isError) return <LoadError onRetry={() => void orders.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const total = active.reduce((sum, b) => sum + b.bounty, 0)
  const sub = active.length > 0 ? t("sub", { count: active.length, amount: money(total) }) : t("subNone")

  return (
    <Split
      open={Boolean(code && selected)}
      listLabel={t("title")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{sub}</p>
        </>
      }
      list={
        <>
          {active.length === 0 ? (
            <Empty title={t("emptyTitle")} body={t("emptyBody")} />
          ) : (
            <div className="grid grid-cols-2 content-start gap-3.5 px-6 pb-5 pt-3.5 gbq-narrow:px-[18px] gbq-short:grid-cols-1 gbq-short:gap-2 gbq-short:px-3 gbq-short:py-2">
              {active.map((b) => (
                <button key={b.id} type="button" className="poster" aria-current={selected?.id === b.id ? "true" : undefined} onClick={() => select(b.code)}>
                  <span className="sb">{t("poster")}</span>
                  <Head name={b.player.username} size={96} />
                  <span className="gb-b" style={{ fontSize: 16 }}>
                    {b.player.username}
                  </span>
                  <span className="mut" style={{ fontSize: 13 }}>
                    {b.offense}
                  </span>
                  <span className="kick" style={{ marginTop: 4 }}>
                    {t("reward")}
                  </span>
                  <span className="bty" style={{ color: "var(--bad)" }}>
                    {money(b.bounty)}
                  </span>
                  <Tag tone={SEVERITY_TONE[b.severity]}>{t(`severity.${b.severity}`)}</Tag>
                </button>
              ))}
            </div>
          )}
          {closed.length > 0 && (
            <>
              <div className="kick" style={{ padding: "12px 24px 8px", borderTop: "1px solid var(--i)" }}>
                {t("closedTitle")}
              </div>
              {closed.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className="row"
                  style={{ gridTemplateColumns: "auto minmax(0, 1fr) auto", alignItems: "center" }}
                  aria-current={selected?.id === b.id ? "true" : undefined}
                  onClick={() => select(b.code)}
                >
                  <Head name={b.player.username} size={32} />
                  <span>
                    <span className="t" style={{ fontSize: 16 }}>
                      {b.player.username}
                    </span>
                    <span className="s">{b.offense}</span>
                  </span>
                  <span className="r">
                    <Tag tone={STATUS_TONE[b.status]}>{tst(b.status)}</Tag>
                  </span>
                </button>
              ))}
            </>
          )}
        </>
      }
      detail={
        selected ? (
          <SeBuscaDetail key={selected.id} order={selected} onBack={() => select(null)} />
        ) : (
          <main className="det">
            <Empty title={t("noneTitle")} body={t("noneBody")} />
          </main>
        )
      }
    />
  )
}

/** One order: the big poster, what to do when you see them, the facts and the citizen's own avisos. The bar holds the one action. */
function SeBuscaDetail({ order: b, onBack }: { order: Buscado; onBack: () => void }) {
  const t = useTranslations("boletin.sede.sebusca")
  const tc = useTranslations("boletin.despacho.caso")
  const tst = useTranslations("boletin.status")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me, uuid } = useGobMe()
  const tramites = useTramitesQuery()

  const money = (n: number) => `${format.number(n)} ₽`
  const day = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "long", year: "numeric" })
  const isActive = b.status === "active"
  const mine: TramiteAviso[] = (tramites.data?.avisos ?? []).filter((v) => v.buscadoCode === b.code)
  const outcome = outcomeText(t, b, money(b.bounty), tc("reserved"))

  // The person an order names cannot report themselves; a closed order takes no sightings.
  const state = !isActive ? t("locks.closed") : uuid && b.player.uuid === uuid ? t("locks.own") : null
  const lock = citizenLock(me, { offline: shell.offline, money: true, state })
  const why = lockText(lock)
  const open = () =>
    shell.openDialog((close) => (
      <AvisoDialog
        buscado={b}
        onClose={close}
        onDone={(created) => shell.flash(t("flash.sent", { code: created, order: b.code }))}
      />
    ))

  return (
    <DetailPane
      bar={
        <>
          <Button tone="pri" icon="eye" disabled={lock.off} aria-describedby={why ? "gb-sebusca-why" : undefined} onClick={open}>
            {t("send")}
          </Button>
          {why && <Why id="gb-sebusca-why">{why}</Why>}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <div className="flex flex-wrap items-start gap-7 gbq-short:gap-4">
        <div className="flex w-[260px] flex-none flex-col items-center gap-2 border-2 border-[var(--i)] bg-[var(--p)] px-[22px] py-[18px] text-center outline outline-1 outline-offset-[3px] outline-[var(--i)] gbq-short:w-[190px] gbq-short:gap-1 gbq-short:px-3 gbq-short:py-2.5">
          <span className="serif text-[34px] font-bold leading-none tracking-[.16em] gbq-short:text-[22px]">{t("poster")}</span>
          <Head name={b.player.username} size={96} />
          <span className="serif text-[22px] font-bold leading-[1.1] gbq-short:text-[17px]">{b.player.username}</span>
          <span className="mut" style={{ fontSize: 13.5 }}>
            {b.offense}
          </span>
          <span className="kick" style={{ marginTop: 4 }}>
            {t("reward")}
          </span>
          <span className="serif text-[28px] font-semibold leading-none tabular-nums text-[var(--bad)] gbq-short:text-[20px]">{money(b.bounty)}</span>
        </div>
        <div className="min-w-[240px] flex-1">
          <Stamp tone={STATUS_TONE[b.status]}>{tst(b.status)}</Stamp>
          <div className="kick" style={{ color: "#2B5599", fontWeight: 600, marginTop: 6 }}>
            {b.code} · {t("kind")}
          </div>
          <p className="lead" style={{ marginTop: 8 }}>
            {b.offense}
          </p>
          {isActive ? (
            <div className="mt-3.5 max-w-[68ch] border border-[var(--i)] bg-[var(--g)] px-3.5 py-3">
              <div className="kick mb-1">{t("ifSeen")}</div>
              <p>{t("ifSeenBody")}</p>
            </div>
          ) : (
            outcome && (
              <div className="mt-3.5 max-w-[68ch] border border-[var(--i)] bg-[var(--g)] px-3.5 py-3">
                <div className="kick mb-1">{t("closedKicker")}</div>
                <p>{outcome}</p>
              </div>
            )
          )}
        </div>
      </div>
      <div className="mt-[18px] border-t-2 border-[var(--i)]">
        <Facts
          items={[
            { label: t("facts.severity"), value: tc(`severity.${b.severity}`) },
            { label: t("facts.lastSeen"), value: b.lastSeen || t("facts.lastSeenNone") },
            { label: t("facts.issued"), value: day(b.createdAt) },
            { label: t("facts.notices"), value: String(b.noticeCount) },
          ]}
        />
      </div>
      {mine.length > 0 && (
        <Section kicker={t("mine")}>
          {mine.map((v) => (
            <div key={v.id} className="line" style={{ gridTemplateColumns: "72px minmax(0, 1fr) auto" }}>
              <span className="mono gb-b" style={{ fontSize: 13 }}>
                {v.code}
              </span>
              <span className="ell">{v.place}</span>
              <Tag tone={AVISO_TONE[v.status] ?? "neu"}>{tst.has(v.status) ? tst(v.status) : v.status}</Tag>
            </div>
          ))}
        </Section>
      )}
      <p className="mut" style={{ paddingTop: 14 }}>
        {t("issuedBy", { name: nameOf(b.reportedBy, tc("reserved")), date: day(b.createdAt) })}
      </p>
    </DetailPane>
  )
}
