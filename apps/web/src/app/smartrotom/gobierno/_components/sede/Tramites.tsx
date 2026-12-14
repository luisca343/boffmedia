"use client"

import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useGobMe } from "../../_hooks/useGobMe"
import { useTramites, type TramiteItem } from "../../_hooks/useTramites"
import { CASE_PAGE_SIZE } from "../../_utils/cases"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { Button, ChipGroup, Empty, LoadError, LoadMore, Row, Rows, Skeleton, Split, Why, type ChipOption } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { ReportDialog } from "./ReportDialog"
import { TramiteDetail } from "./TramiteDetail"
import { dueAt, headline, isLate, lookOf, matchesFilter, type TramiteFilter } from "./tramiteMeta"

const FILTERS: TramiteFilter[] = ["todo", "hacer", "multas", "denuncias", "avisos"]

/**
 * Sede › Mis trámites: every fine, report and appeal in the citizen's own name, fines to pay first.
 * The open record rides in `?id=<code>` so a deep link (from Starbank, a notice) lands on it, and
 * at phone width the detail replaces the list and Atrás clears it. «Cargar más» appends 25 rows.
 */
export function Tramites() {
  const t = useTranslations("boletin.sede.tramites")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.status")
  const format = useFormatter()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const lockText = useLockText()
  const shell = useShell()
  const { me, balance } = useGobMe()
  const { items, toActCount, isLoading, isError, refetch } = useTramites()
  const [filter, setFilter] = useState<TramiteFilter>("todo")
  const [pages, setPages] = useState(1)

  const code = params.get("id")
  const select = (next: string | null) => router.push(next ? `${pathname}?id=${encodeURIComponent(next)}` : pathname, { scroll: false })

  const filtered = useMemo(() => items.filter((i) => matchesFilter(i, filter)), [items, filter])
  const shown = filtered.slice(0, pages * CASE_PAGE_SIZE)
  // With no ?id the open detail is the first of the list, but a chip switch keeps the one already open while it is still listed.
  const [seen, setSeen] = useState<string | null>(null)
  const selected = items.find((i) => i.code === code) ?? (code ? null : (filtered.find((i) => i.code === seen) ?? filtered[0] ?? null))
  const selectedCode = selected?.code ?? null
  useEffect(() => {
    if (!code && selectedCode) setSeen(selectedCode)
  }, [code, selectedCode])
  const options: ChipOption[] = FILTERS.map((id) => ({
    id,
    label: t(`filters.${id}`),
    count: items.filter((i) => matchesFilter(i, id)).length,
  }))

  const report = citizenLock(me, { offline: shell.offline, money: true })
  const reportWhy = lockText(report)
  const openReport = () =>
    shell.openDialog((close) => (
      <ReportDialog
        onClose={close}
        onDone={(created) => {
          shell.flash(t("flash.reported", { code: created }))
          select(created)
        }}
      />
    ))

  if (isLoading) return <Skeleton />
  if (isError) return <LoadError onRetry={() => void refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const meta = (i: TramiteItem): string => {
    const day = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "short" })
    if (i.kind === "multa") {
      const m = i.raw
      if (m.status === "paid") return t("meta.paidOn", { date: day(m.paidAt ?? m.createdAt) })
      if (m.status === "appealed") return t("meta.appealed")
      if (m.status === "cancelled") return t("meta.cancelled")
      const due = dueAt(m)
      if (!due) return t("meta.noDue")
      return t(isLate(m) ? "meta.lateOn" : "meta.dueOn", { date: day(due) })
    }
    if (i.kind === "denuncia") return t("meta.filedOn", { date: day(i.raw.createdAt) })
    if (i.kind === "aviso") return t("meta.aviso", { place: i.raw.place, date: day(i.raw.createdAt) })
    return t("meta.fine", { code: i.raw.multaCode })
  }
  const titleOf = (i: TramiteItem): string =>
    i.kind === "multa" ? i.raw.reason : i.kind === "denuncia" ? headline(i.raw) : i.kind === "aviso" ? t("avisoTitle", { order: i.raw.buscadoCode }) : t("appealTitle", { code: i.raw.multaCode })

  const empty = filtered.length === 0
  const emptyFiltered = empty && items.length > 0
  const sub = toActCount > 0 ? t("subToPay", { count: toActCount, balance: `${format.number(balance)} ₽` }) : t("subClear", { balance: `${format.number(balance)} ₽` })

  return (
    <Split
      open={Boolean(code && selected)}
      listLabel={t("title")}
      header={
        <>
          <div className="hstack">
            <h1 className="h1 gb-grow">{t("title")}</h1>
            <Button size="sm" tone="pri" icon="plus" disabled={report.off} aria-describedby={reportWhy ? "gb-tramites-why" : undefined} onClick={openReport}>
              {t("report")}
            </Button>
          </div>
          {reportWhy && (
            <div style={{ marginTop: 6 }}>
              <Why id="gb-tramites-why">{reportWhy}</Why>
            </div>
          )}
          <p className="sub">{sub}</p>
          <div style={{ marginTop: 12 }}>
            <ChipGroup label={t("filtersLabel")} options={options} value={filter} onChange={(f) => { setFilter(f as TramiteFilter); setPages(1) }} />
          </div>
        </>
      }
      list={
        empty ? (
          <Empty
            title={emptyFiltered ? t("filterEmptyTitle") : t("listEmptyTitle")}
            body={emptyFiltered ? t("filterEmptyBody") : t("listEmptyBody")}
            action={emptyFiltered ? undefined : report.off ? undefined : { label: t("reportCta"), onClick: openReport }}
          />
        ) : (
          <>
            <Rows label={t("title")}>
              {shown.map((i) => {
                const look = lookOf(i)
                return (
                  <Row
                    key={i.key}
                    id={i.code}
                    kind={tk(i.kind)}
                    ink={look.ink}
                    title={titleOf(i)}
                    meta={meta(i)}
                    status={ts(look.statusKey)}
                    tone={look.tone}
                    current={selected?.key === i.key}
                    onClick={() => select(i.code)}
                  />
                )
              })}
            </Rows>
            {shown.length < filtered.length && <LoadMore count={CASE_PAGE_SIZE} onClick={() => setPages((p) => p + 1)} />}
          </>
        )
      }
      detail={
        selected ? (
          <TramiteDetail key={selected.key} item={selected} items={items} onSelect={select} onBack={() => select(null)} />
        ) : (
          <main className="det">
            <Empty title={t("empty")} body={t("emptyBody")} />
          </main>
        )
      }
    />
  )
}
