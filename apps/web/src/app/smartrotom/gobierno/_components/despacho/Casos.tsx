"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useGobMe } from "../../_hooks/useGobMe"
import { useCases } from "../../_hooks/useCases"
import type { CaseKind } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { CASE_KINDS, CASE_PAGE_SIZE, filterCases, kindCounts, sliceCases, type CaseState } from "../../_utils/cases"
import { gate } from "../../_utils/locks"
import { Button, ChipGroup, Empty, LoadError, LoadMore, Row, Rows, Seg, Skeleton, Split, Why, type ChipOption } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"
import { CaseDetail, DEP_INK, statusKeyOf, toneOf, useCaseText } from "./CaseDetail"
import { OpenFileDialog } from "./caseActions"
import { ConvokeAuctionDialog } from "./ConvokeAuctionDialog"

const SCOPES: CaseState[] = ["abiertos", "cerrados", "todos"]

/**
 * Despacho › Casos: every record of every kind, searchable by code, title or person, with a chip
 * per kind (counts follow the search and the Abiertos/Cerrados/Todos switch). «Quitar filtros»
 * resets all three; a search with no hit says so specifically. «Abrir expediente» is gated by the
 * rank table and prints its reason beside it when locked.
 */
export function Casos() {
  const t = useTranslations("boletin.despacho.casos")
  const tc = useTranslations("boletin.despacho.caso")
  const tf = useTranslations("boletin.despacho.flash")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.status")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const { cases, isLoading, isError, refetch, hasMore, isLoadingMore, loadMore } = useCases()
  const text = useCaseText(cases)
  const [q, setQ] = useState("")
  const [kind, setKind] = useState<CaseKind | "todo">("todo")
  const [scope, setScope] = useState<CaseState>("abiertos")
  const [pages, setPages] = useState(1)

  const filter = { q, kind, state: scope }
  const list = useMemo(() => filterCases(cases, filter), [cases, q, kind, scope])
  const counts = useMemo(() => kindCounts(cases, { q, state: scope }), [cases, q, scope])
  const page = sliceCases(list, pages)

  const code = params.get("id")
  const select = (next: string | null) => router.push(next ? `${pathname}?id=${encodeURIComponent(next)}` : pathname, { scroll: false })
  const selected = cases.find((c) => c.code === code) ?? (code ? null : (page.rows[0] ?? null))

  const openFile = gate(me, "expediente", { offline: shell.offline, money: true })
  const openFileWhy = lockText(openFile)
  const convoke = gate(me, "subasta", { offline: shell.offline, money: true })
  const convokeWhy = lockText(convoke)
  const filtered = q.trim() !== "" || kind !== "todo" || scope !== "abiertos"
  const reset = () => {
    setQ("")
    setKind("todo")
    setScope("abiertos")
    setPages(1)
  }

  if (isLoading) return <Skeleton />
  if (isError) return <LoadError onRetry={() => void refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const options: ChipOption[] = (["todo", ...CASE_KINDS] as const).map((id) => ({ id, label: t(`kindChips.${id}`), count: counts[id] }))
  const openDialog = () =>
    shell.openDialog((close) => (
      <OpenFileDialog
        cases={cases}
        onClose={close}
        onOpenCase={select}
        onDone={(created, name) => {
          shell.flash(tf("fileOpened", { code: created, name }))
          reset()
          select(created)
        }}
      />
    ))

  const openConvoke = () =>
    shell.openDialog((close) => (
      <ConvokeAuctionDialog
        onClose={close}
        onDone={(created, plot) => {
          shell.flash(tf("auctionConvoked", { code: created, plot }))
          reset()
          select(created)
        }}
      />
    ))

  return (
    <Split
      open={Boolean(code && selected)}
      listLabel={t("title")}
      header={
        <>
          <div className="hstack">
            <h1 className="h1 gb-grow">{t("title")}</h1>
            <Button size="sm" icon="subastas" disabled={convoke.off} aria-describedby={convokeWhy ? (convokeWhy === openFileWhy ? "gb-casos-why" : "gb-casos-convoke-why") : undefined} onClick={openConvoke}>
              {t("convoke")}
            </Button>
            <Button size="sm" tone="pri" icon="plus" disabled={openFile.off} aria-describedby={openFileWhy ? "gb-casos-why" : undefined} onClick={openDialog}>
              {t("openFile")}
            </Button>
          </div>
          {openFileWhy && (
            <div style={{ marginTop: 6 }}>
              <Why id="gb-casos-why">{openFileWhy}</Why>
            </div>
          )}
          {convokeWhy && convokeWhy !== openFileWhy && (
            <div style={{ marginTop: 6 }}>
              <Why id="gb-casos-convoke-why">{convokeWhy}</Why>
            </div>
          )}
          <div className="hstack" style={{ marginTop: 12 }}>
            <input
              className="inp"
              style={{ height: 36 }}
              value={q}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchLabel")}
              onChange={(e) => {
                setQ(e.target.value)
                setPages(1)
              }}
            />
            <Seg
              label={t("scopeLabel")}
              options={SCOPES.map((id) => ({ id, label: t(`scope.${id}`) }))}
              value={scope}
              onChange={(id) => {
                setScope(id as CaseState)
                setPages(1)
              }}
            />
          </div>
          <div style={{ marginTop: 8 }}>
            <ChipGroup
              label={t("kindsLabel")}
              options={options}
              value={kind}
              onChange={(id) => {
                setKind(id as CaseKind | "todo")
                setPages(1)
              }}
            />
          </div>
        </>
      }
      list={
        list.length === 0 ? (
          <Empty
            title={filtered ? t("noMatchTitle") : t("emptyTitle")}
            body={filtered ? t("noMatchBody") : t("emptyBody")}
            action={filtered ? { label: t("clearFilters"), onClick: reset } : undefined}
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
