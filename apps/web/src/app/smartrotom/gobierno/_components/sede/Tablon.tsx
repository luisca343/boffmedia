"use client"

import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useAnuncios, useOficiales } from "../../_hooks/queries"
import type { Anuncio, Oficial } from "../../_types"
import { GOBIERNO_ROOT, SEDE_ITEMS, hrefOf } from "../../_utils/boletinNav"
import { badgeOf, townName } from "../../_utils/format"
import { BackButton, Button, ChipGroup, DetailPane, Empty, Head, LoadError, Rows, Skeleton, Split, Tag, type Tone } from "../boletin"

const KIND_TONE: Record<Anuncio["kind"], Tone> = { anuncio: "neu", alerta: "bad", evento: "live" }
const RANK_KEY: Record<string, "agente" | "inspector" | "alcalde"> = { WINGULL2_AGENTE: "agente", WINGULL2_INSPECTOR: "inspector", WINGULL2_ALCALDE: "alcalde" }
const STANDFIRST_MAX = 220

const paragraphs = (body: string) =>
  body
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)

/** The paragraphs under the standfirst. The standfirst is the first paragraph, so a long one that it cut short is read in full here. */
function restOf(a: Anuncio): string[] {
  const [first = "", ...rest] = paragraphs(a.body)
  return first.length > STANDFIRST_MAX ? [first, ...rest] : rest
}

/** The screen a notice points at, when that screen exists in the Sede (the server derives the link from kind and town). */
function relatedScreen(link: string | null | undefined): string | null {
  if (!link) return null
  const slug = link.replace(/^\/smartrotom\/gobierno\/?/, "").replace(/\/+$/, "")
  return slug && SEDE_ITEMS.some((i) => i.slug === slug) ? slug : null
}

/**
 * Sede › Tablón: what the Government has published. Pinned notices lead, the chips filter by kind
 * with their counts, and the open one rides in `?id=<id>`. The signature is the author's rank and
 * badge when they hold an office, «Gobierno de Teras» otherwise.
 */
export function Tablon() {
  const t = useTranslations("boletin.sede.tablon")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const notices = useAnuncios({ audience: "public", pageSize: 100 })
  const [filter, setFilter] = useState<"all" | Anuncio["kind"]>("all")

  const all = useMemo(
    () => [...(notices.data?.items ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.publishedAt as unknown as string) - Date.parse(a.publishedAt as unknown as string)),
    [notices.data],
  )
  const count = (kind: Anuncio["kind"]) => all.filter((a) => a.kind === kind).length
  const list = filter === "all" ? all : all.filter((a) => a.kind === filter)

  const id = Number(params.get("id"))
  const select = (next: number | null) => router.push(next ? `${pathname}?id=${next}` : pathname, { scroll: false })
  // With no ?id the open notice is the first of the list, but a filter switch keeps the one already open while it is still listed.
  const [seen, setSeen] = useState<number | null>(null)
  const selected = list.find((a) => a.id === id) ?? (params.get("id") ? null : (list.find((a) => a.id === seen) ?? list[0] ?? null))
  const selectedId = selected?.id ?? null
  useEffect(() => {
    if (!params.get("id") && selectedId != null) setSeen(selectedId)
  }, [params, selectedId])

  if (notices.isLoading) return <Skeleton />
  if (notices.isError) return <LoadError onRetry={() => void notices.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  return (
    <Split
      open={Boolean(params.get("id") && selected)}
      listLabel={t("title")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub")}</p>
          <div style={{ marginTop: 12 }}>
            <ChipGroup
              label={t("filterLabel")}
              value={filter}
              onChange={(v) => setFilter(v as typeof filter)}
              options={[
                { id: "all", label: t("chips.all"), count: all.length },
                { id: "anuncio", label: t("chips.anuncio"), count: count("anuncio") },
                { id: "alerta", label: t("chips.alerta"), count: count("alerta") },
                { id: "evento", label: t("chips.evento"), count: count("evento") },
              ]}
            />
          </div>
        </>
      }
      list={
        list.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          <Rows label={t("title")}>
            {list.map((a) => (
              <NoticeRow key={a.id} notice={a} current={selected?.id === a.id} onClick={() => select(a.id)} />
            ))}
          </Rows>
        )
      }
      detail={
        selected ? (
          <TablonDetail key={selected.id} notice={selected} onBack={() => select(null)} />
        ) : (
          <main className="det">
            <Empty title={t("noneTitle")} body={t("noneBody")} />
          </main>
        )
      }
    />
  )
}

function NoticeRow({ notice: a, current, onClick }: { notice: Anuncio; current: boolean; onClick: () => void }) {
  const t = useTranslations("boletin.sede.tablon")
  const tk = useTranslations("boletin.sede.portada.noticeKind")
  const format = useFormatter()
  const date = format.dateTime(new Date(a.publishedAt), { day: "numeric", month: "short" })
  return (
    <button type="button" className="row" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }} aria-current={current ? "true" : undefined} onClick={onClick}>
      <span>
        <span className="t">{a.title}</span>
        <span className="s">{`${a.town ? townName(a.town) : t("allTeras")} · ${date}`}</span>
      </span>
      <span className="r">
        <Tag tone={KIND_TONE[a.kind]}>{tk(a.kind)}</Tag>
        {a.pinned && <span className="w">{t("pinned")}</span>}
      </span>
    </button>
  )
}

function TablonDetail({ notice: a, onBack }: { notice: Anuncio; onBack: () => void }) {
  const t = useTranslations("boletin.sede.tablon")
  const tk = useTranslations("boletin.sede.portada.noticeKind")
  const tr = useTranslations("boletin.ranks")
  const format = useFormatter()
  const router = useRouter()
  const officers = useOficiales()

  const date = format.dateTime(new Date(a.publishedAt), { day: "numeric", month: "long", year: "numeric" })
  const author: Oficial | undefined = officers.data?.find((o) => o.uuid === a.author.uuid)
  const rankKey = author?.rank ? RANK_KEY[author.rank.role] : undefined
  const signature = rankKey && author?.rank ? `${tr(rankKey)} · ${t("badge", { badge: badgeOf(author.userId, author.rank.prefix) })}` : t("signatureGov")
  const target = relatedScreen(a.link)
  const rest = restOf(a)

  return (
    <DetailPane>
      <BackButton onClick={onBack} label={t("back")} />
      <article className="max-w-[68ch]">
        <div className="kick">{`${tk(a.kind)} · ${a.town ? townName(a.town) : t("allTeras")} · ${date}`}</div>
        <h2 className="h2" style={{ fontSize: 36, margin: "8px 0 12px" }}>
          {a.title}
        </h2>
        <p className="lead whitespace-pre-line" style={{ paddingBottom: 14, borderBottom: "1px solid var(--i)" }}>
          {a.standfirst}
        </p>
        {rest.length > 0 && (
          <div className="vstack" style={{ paddingTop: 14 }}>
            {rest.map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                {p}
              </p>
            ))}
          </div>
        )}
        {target && (
          <Button icon="arrow" style={{ marginTop: 18 }} onClick={() => router.push(hrefOf(target))}>
            {t(`link.${target}`)}
          </Button>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--i)] pt-3.5">
          <Head name={a.author.username} size={40} />
          <span>
            <span className="kick">{t("signedBy")}</span>
            <br />
            <span className="gb-b">{a.author.username}</span> <span className="mut">· {signature}</span>
          </span>
        </div>
      </article>
    </DetailPane>
  )
}
