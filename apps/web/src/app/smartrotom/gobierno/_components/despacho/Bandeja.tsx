"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useCases } from "../../_hooks/useCases"
import type { CaseDep } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { CASE_PAGE_SIZE, bandeja, depCounts, sliceCases } from "../../_utils/cases"
import { ChipGroup, Empty, LoadError, LoadMore, Row, Rows, Skeleton, Split, type ChipOption } from "../boletin"
import { CaseDetail, DEP_INK, statusKeyOf, toneOf, useCaseText } from "./CaseDetail"

/** The departments the Bandeja filters by. Población has no decisions waiting, so it has no chip. */
const DEPS: Array<CaseDep | "todo"> = ["todo", "seguridad", "justicia", "urbanismo", "hacienda"]

/**
 * Despacho › Bandeja: what waits for an officer's decision, longest wait first, with department
 * chips and the selected case on the right. The open case rides in `?id=<code>` so a notice or a
 * link lands on it; it stays on screen after the officer acts, even though it has left the list,
 * until another is picked. «Cargar más» appends 25 rows.
 */
export function Bandeja() {
  const t = useTranslations("boletin.despacho.bandeja")
  const tc = useTranslations("boletin.despacho.caso")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.status")
  const td = useTranslations("boletin.despacho.deps")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { cases, isLoading, isError, refetch, hasMore, isLoadingMore, loadMore } = useCases()
  const text = useCaseText(cases)
  const [dep, setDep] = useState<CaseDep | "todo">("todo")
  const [pages, setPages] = useState(1)

  const waiting = useMemo(() => bandeja(cases), [cases])
  const counts = useMemo(() => depCounts(waiting), [waiting])
  const list = useMemo(() => (dep === "todo" ? waiting : waiting.filter((c) => c.dep === dep)), [waiting, dep])
  const page = sliceCases(list, pages)

  const code = params.get("id")
  const select = (next: string | null) => router.push(next ? `${pathname}?id=${encodeURIComponent(next)}` : pathname, { scroll: false })
  const selected = cases.find((c) => c.code === code) ?? (code ? null : (page.rows[0] ?? null))

  if (isLoading) return <Skeleton />
  if (isError) return <LoadError onRetry={() => void refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const options: ChipOption[] = DEPS.map((id) => ({ id, label: td(id), count: counts[id] }))

  return (
    <Split
      open={Boolean(code && selected)}
      listLabel={t("title")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t(hasMore ? "subAtLeast" : "sub", { count: waiting.length })}</p>
          <div style={{ marginTop: 12 }}>
            <ChipGroup
              label={t("chipsLabel")}
              options={options}
              value={dep}
              onChange={(id) => {
                setDep(id as CaseDep | "todo")
                setPages(1)
              }}
            />
          </div>
        </>
      }
      list={
        list.length === 0 ? (
          <Empty
            title={t("emptyTitle")}
            body={t("emptyBody")}
            action={{ label: t("seeAllCases"), onClick: () => router.push(hrefOf("despacho/casos")) }}
          />
        ) : (
          <>
            <Rows label={t("title")}>
              {page.rows.map((c) => {
                const key = statusKeyOf(c)
                return (
                  <Row
                    key={c.key}
                    id={c.code}
                    kind={tk(c.kind)}
                    ink={DEP_INK[c.ink]}
                    title={text.title(c)}
                    meta={text.meta(c)}
                    status={ts(key)}
                    tone={toneOf(key)}
                    wait={text.wait(c)}
                    current={selected?.key === c.key}
                    onClick={() => select(c.code)}
                  />
                )
              })}
            </Rows>
            {(page.hasMore || hasMore) && (
              <LoadMore count={CASE_PAGE_SIZE} loading={isLoadingMore} onClick={() => (page.hasMore ? setPages((p) => p + 1) : loadMore())} />
            )}
          </>
        )
      }
      detail={
        selected ? (
          <CaseDetail key={selected.key} item={selected} cases={cases} onSelect={select} onBack={() => select(null)} />
        ) : (
          <main className="det">
            <Empty title={tc("noneTitle")} body={tc("noneBody")} />
          </main>
        )
      }
    />
  )
}
