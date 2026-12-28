"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useCenso } from "../../_hooks/queries"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { townName } from "../../_utils/format"
import { ChipGroup, Empty, Head, LoadError, LoadMore, Skeleton, Split, Tabs, Tag } from "../boletin"
import { Dossier, STANDING_TONE } from "./Dossier"
import { OficialesTab } from "./OficialesTab"
import { OficiosTab } from "./OficiosTab"

type TabId = "registro" | "oficiales" | "oficios"
const TABS: TabId[] = ["registro", "oficiales", "oficios"]
type FilterId = "todos" | "online" | "sanciones"
const FILTERS: FilterId[] = ["todos", "online", "sanciones"]
const PAGE = 50

/**
 * Despacho › Población: who is who in Teras. Three tabs (`?tab=`): Registro searches the whole census
 * on the server and opens a person's dossier (`?id=<uuid>`); Oficiales is the roster of badges, where
 * the Alcalde appoints and the rest read; Oficios is who holds each trade of the game.
 */
export function Poblacion() {
  const t = useTranslations("boletin.despacho.poblacion")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const tab: TabId = TABS.find((id) => id === params.get("tab")) ?? "registro"
  const id = params.get("id")

  const link = (nextTab: TabId, nextId: string | null) => {
    const q = new URLSearchParams()
    if (nextTab !== "registro") q.set("tab", nextTab)
    if (nextId && nextTab === "registro") q.set("id", nextId)
    const s = q.toString()
    return s ? `${pathname}?${s}` : pathname
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="top">
        <div className="gb-grow">
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub")}</p>
        </div>
      </header>
      <Tabs label={t("tabsLabel")} idBase="gb-poblacion" items={TABS.map((x) => ({ id: x, label: t(`tabs.${x}`) }))} value={tab} onChange={(next) => router.push(link(next as TabId, null), { scroll: false })} />
      <div role="tabpanel" id="gb-poblacion-panel" aria-labelledby={`gb-poblacion-${tab}`} className="flex min-h-0 flex-1 flex-col">
        {tab === "registro" ? <RegistroTab id={id} onSelect={(next) => router.push(link("registro", next), { scroll: false })} /> : tab === "oficiales" ? <OficialesTab /> : <OficiosTab />}
      </div>
    </div>
  )
}

function RegistroTab({ id, onSelect }: { id: string | null; onSelect: (id: string | null) => void }) {
  const t = useTranslations("boletin.despacho.poblacion.registro")
  const tst = useTranslations("boletin.despacho.caso.standing")
  const router = useRouter()
  const [text, setText] = useState("")
  const [term, setTerm] = useState("")
  const [filter, setFilter] = useState<FilterId>("todos")
  const [pages, setPages] = useState(1)
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 250)
    return () => clearTimeout(timer)
  }, [text])
  const census = useCenso({
    search: term || undefined,
    online: filter === "online" ? true : undefined,
    filter: filter === "sanciones" ? "sanciones" : undefined,
    pageSize: PAGE * pages,
  })
  const items = census.data?.items ?? []
  const total = census.data?.total ?? 0
  const filtered = term !== "" || filter !== "todos"
  const reset = () => {
    setText("")
    setFilter("todos")
    setPages(1)
  }

  return (
    <Split
      open={Boolean(id)}
      listLabel={t("label")}
      header={
        <>
          <div className="kick">{t("kicker")}</div>
          <input
            className="inp"
            style={{ height: 36, marginTop: 10 }}
            value={text}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            onChange={(e) => {
              setText(e.target.value)
              setPages(1)
            }}
          />
          <div style={{ marginTop: 8 }}>
            <ChipGroup
              label={t("chipsLabel")}
              value={filter}
              onChange={(next) => {
                setFilter(next as FilterId)
                setPages(1)
              }}
              options={FILTERS.map((f) => ({ id: f, label: t(`chips.${f}`) }))}
            />
          </div>
          {census.data && <p className="hint" style={{ marginTop: 8 }}>{t("count", { count: total })}</p>}
        </>
      }
      list={
        census.isLoading ? (
          <Skeleton />
        ) : census.isError ? (
          <LoadError onRetry={() => void census.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
        ) : items.length === 0 ? (
          <Empty
            title={filtered ? t("noMatchTitle") : t("emptyTitle")}
            body={filtered ? t("noMatchBody") : t("emptyBody")}
            action={filtered ? { label: t("clearFilters"), onClick: reset } : undefined}
          />
        ) : (
          <>
            <div role="group" aria-label={t("label")}>
              {items.map((c) => (
                <button
                  key={c.uuid}
                  type="button"
                  className="line"
                  style={{ width: "100%", gridTemplateColumns: "40px minmax(0, 1fr) auto", textAlign: "left" }}
                  aria-current={c.uuid === id ? "true" : undefined}
                  onClick={() => onSelect(c.uuid)}
                >
                  <Head name={c.username} size={40} />
                  <span className="ell">
                    <span className="gb-b">{c.username}</span>
                    <br />
                    <span className="mut" style={{ fontSize: 12.5 }}>
                      {c.towns[0] ? townName(c.towns[0]) : t("noTown")}
                    </span>
                  </span>
                  {c.standing && <Tag tone={STANDING_TONE[c.standing] ?? "neu"}>{tst(c.standing)}</Tag>}
                </button>
              ))}
            </div>
            {items.length < total && <LoadMore count={PAGE} loading={census.isFetching} onClick={() => setPages((p) => p + 1)} />}
          </>
        )
      }
      detail={
        id ? (
          <Dossier key={id} uuid={id} onBack={() => onSelect(null)} />
        ) : (
          <main className="det">
            <Empty title={t("noneTitle")} body={t("noneBody")} />
          </main>
        )
      }
    />
  )
}
