"use client"

import { useEffect, useMemo, useState, type KeyboardEvent } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useBuscados, useCenso, useCiudadano, useOficiales, useParcelas } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Ciudadano, Oficial } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { RANK_KEY, badgeOf, townName } from "../../_utils/format"
import { BackButton, Button, ChipGroup, DetailPane, Dot, Empty, Facts, Head, LoadError, LoadMore, Section, Skeleton, Split, Tag } from "../boletin"

type FilterId = "todos" | "online" | "cargo"
const FILTERS: FilterId[] = ["todos", "online", "cargo"]
const PAGE = 50

/** The text the server searches for, once typing pauses for a moment. */
function useDebounced(value: string, ms = 250): string {
  const [out, setOut] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setOut(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return out
}

/** Up/Down/Home/End walk the person rows, as the other list screens do (their rows are `.line`, not `.row`). */
function walkRows(e: KeyboardEvent<HTMLDivElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return
  const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button.line"))
  if (rows.length === 0) return
  const at = rows.indexOf(document.activeElement as HTMLElement)
  const to = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : e.key === "ArrowDown" ? Math.min(rows.length - 1, at + 1) : Math.max(0, at < 0 ? 0 : at - 1)
  e.preventDefault()
  rows[to]?.focus()
}

/**
 * Sede › Registro: who lives in Teras. The search runs on the server over the whole census (name,
 * «En línea», «Con cargo»); a person opens as a civic card (`?id=<uuid>`, the reader's own card when
 * none is picked). The card is public: it never shows fines, reports or civic standing, even when the
 * reader is an officer (their dossier in Despacho carries those).
 */
export function Registro() {
  const t = useTranslations("boletin.sede.registro")
  const tr = useTranslations("boletin.ranks")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const { uuid } = useGobMe()
  const [text, setText] = useState("")
  const [filter, setFilter] = useState<FilterId>("todos")
  const [pages, setPages] = useState(1)
  const term = useDebounced(text.trim())
  const census = useCenso({
    search: term || undefined,
    online: filter === "online" ? true : undefined,
    filter: filter === "cargo" ? "cargo" : undefined,
    pageSize: PAGE * pages,
  })
  const officers = useOficiales()

  const byUuid = useMemo(() => new Map((officers.data ?? []).map((o) => [o.uuid, o])), [officers.data])
  const items = census.data?.items ?? []
  const total = census.data?.total ?? 0

  const idParam = params.get("id")
  const selectedUuid = idParam ?? uuid
  const select = (next: string | null) => router.push(next ? `${pathname}?id=${encodeURIComponent(next)}` : pathname, { scroll: false })

  const filtered = term !== "" || filter !== "todos"
  const reset = () => {
    setText("")
    setFilter("todos")
    setPages(1)
  }

  const rankText = (o: Oficial | undefined) => (o ? tr(o.rank ? RANK_KEY[o.rank.role] : "agente") : null)

  return (
    <Split
      open={Boolean(idParam)}
      listLabel={t("title")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{census.data ? t("sub", { count: total }) : t("subLoading")}</p>
          <input
            className="inp"
            style={{ marginTop: 12, height: 36 }}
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
              onChange={(id) => {
                setFilter(id as FilterId)
                setPages(1)
              }}
              options={FILTERS.map((id) => ({ id, label: t(`chips.${id}`) }))}
            />
          </div>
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
            <div role="group" aria-label={t("title")} onKeyDown={walkRows}>
              {items.map((c) => (
                <PersonRow key={c.uuid} person={c} officer={byUuid.get(c.uuid)} rankText={rankText(byUuid.get(c.uuid))} mine={c.uuid === uuid} current={c.uuid === selectedUuid} onPick={() => select(c.uuid)} />
              ))}
            </div>
            {items.length < total && <LoadMore count={PAGE} loading={census.isFetching} onClick={() => setPages((p) => p + 1)} />}
          </>
        )
      }
      detail={selectedUuid ? <CivicCard key={selectedUuid} uuid={selectedUuid} onBack={() => select(null)} /> : <NoneYet />}
    />
  )
}

function PersonRow({
  person,
  officer,
  rankText,
  mine,
  current,
  onPick,
}: {
  person: Ciudadano
  officer: Oficial | undefined
  rankText: string | null
  mine: boolean
  current: boolean
  onPick: () => void
}) {
  const t = useTranslations("boletin.sede.registro")
  const town = person.towns[0] ? townName(person.towns[0]) : t("noTown")
  return (
    <button type="button" className="line" style={{ width: "100%", gridTemplateColumns: "32px minmax(0, 1fr) auto", textAlign: "left" }} aria-current={current ? "true" : undefined} onClick={onPick}>
      <Head name={person.username} size={32} />
      <span className="ell">
        <span className="gb-b">{person.username}</span>
        {mine && <span className="mut"> {t("you")}</span>}
        <br />
        <span className="mut" style={{ fontSize: 13 }}>
          {rankText && officer ? `${town} · ${rankText}` : town}
        </span>
      </span>
      {person.online && (
        <span className="hstack mut" style={{ gap: 6, fontSize: 12.5 }}>
          <Dot />
          {t("online")}
        </span>
      )}
    </button>
  )
}

function NoneYet() {
  const t = useTranslations("boletin.sede.registro")
  return (
    <main className="det">
      <Empty title={t("noneTitle")} body={t("noneBody")} />
    </main>
  )
}

/** One person's public card: where they live, their plots, the post they hold and an order against them, if any. */
function CivicCard({ uuid, onBack }: { uuid: string; onBack: () => void }) {
  const t = useTranslations("boletin.sede.registro")
  const tr = useTranslations("boletin.ranks")
  const router = useRouter()
  const { uuid: mine, rank } = useGobMe()
  const person = useCiudadano(uuid)
  const officers = useOficiales()
  const plots = useParcelas({ pageSize: 500 })
  const wantedNow = person.data?.buscado === true
  const orders = useBuscados({ pageSize: 100 })

  if (person.isLoading) {
    return (
      <main className="det">
        <Skeleton />
      </main>
    )
  }
  if (person.isError || !person.data) {
    return (
      <main className="det">
        <Empty title={t("notFoundTitle")} body={t("notFoundBody")} action={{ label: t("back"), onClick: onBack }} />
      </main>
    )
  }

  const c = person.data
  const officer = officers.data?.find((o) => o.uuid === uuid)
  const own = (plots.data?.items ?? []).filter((p) => p.owner?.uuid === uuid)
  const order = wantedNow ? orders.data?.items.find((b) => b.status === "active" && b.player.uuid === uuid) : undefined
  const post = officer
    ? t("post", { rank: tr(officer.rank ? RANK_KEY[officer.rank.role] : "agente"), badge: badgeOf(officer.userId, officer.rank?.prefix ?? "G") })
    : t("noPost")

  const bar = (
    <>
      {mine === uuid && (
        <Button tone="pri" onClick={() => router.push(hrefOf("tramites"))}>
          {t("myTramites")}
        </Button>
      )}
      {rank >= 1 && (
        <Button onClick={() => router.push(`${hrefOf("despacho/poblacion")}?id=${encodeURIComponent(uuid)}`)}>{t("openDossier")}</Button>
      )}
    </>
  )

  return (
    <DetailPane bar={mine === uuid || rank >= 1 ? bar : undefined}>
      <BackButton onClick={onBack} label={t("back")} />
      <div className="border border-[var(--i)] bg-[var(--p)] p-[18px]">
        <div className="kick">{t("cardKicker")}</div>
        <div className="hstack" style={{ alignItems: "flex-start", gap: 16, marginTop: 14 }}>
          <Head name={c.username} size={96} />
          <div className="gb-grow">
            <h2 className="h2">{c.username}</h2>
            <p className="mut" style={{ marginTop: 4 }}>
              {post}
            </p>
            <div className="hstack mut" style={{ gap: 6, marginTop: 6, fontSize: 13 }}>
              <Dot on={c.online} />
              {c.online ? t("onlineNow") : t("offline")}
            </div>
          </div>
        </div>

        <div className="mt-4 border-t-2 border-[var(--i)]">
          <Facts
            items={[
              { label: t("residence"), value: c.towns.length > 0 ? c.towns.map(townName).join(" · ") : t("noTown") },
              { label: t("plots"), value: String(c.parcelas) },
            ]}
          />
        </div>

        <Section kicker={t("plotsKicker")}>
          {plots.isLoading ? (
            <p className="mut">{t("loadingPlots")}</p>
          ) : own.length === 0 ? (
            <p className="mut">{t("noPlots")}</p>
          ) : (
            <div className="hstack" style={{ flexWrap: "wrap", marginTop: 6 }}>
              {own.map((p) => (
                <Button key={p.regionId} size="sm" icon="mapa" onClick={() => router.push(`${hrefOf("mapa")}?id=${encodeURIComponent(p.regionId)}`)}>
                  {t("plotLabel", { number: p.number, town: townName(p.town) })}
                </Button>
              ))}
            </div>
          )}
        </Section>

        {wantedNow && (
          <div className="mt-3 border-l-[3px] border-[var(--i)] bg-[var(--hv)] px-3.5 py-3">
            <div className="hstack" style={{ flexWrap: "wrap" }}>
              <Tag tone="bad">{t("wantedTag")}</Tag>
              <span className="gb-b gb-grow">{order ? t("wantedOrder", { offense: order.offense }) : t("wantedOrderBare")}</span>
              {order && (
                <Button tone="dan" size="sm" onClick={() => router.push(`${hrefOf("se-busca")}?id=${encodeURIComponent(order.code)}`)}>
                  {t("seePoster")}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
      <p className="mut" style={{ margin: "16px 4px 0", maxWidth: "60ch" }}>
        {t("privacy")}
      </p>
    </DetailPane>
  )
}
