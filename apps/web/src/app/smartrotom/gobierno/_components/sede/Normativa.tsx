"use client"

import { useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useNormativa } from "../../_hooks/queries"
import type { Articulo, Titulo } from "../../_types"
import { GOBIERNO_ROOT } from "../../_utils/boletinNav"
import { searchArticles, titleOfArticle } from "../../_utils/normativa"
import { BackButton, Button, DetailPane, Empty, LoadError, Rows, Skeleton, Split, Tag } from "../boletin"

/**
 * Sede › Normativa: the rules of the town, public. Titles on the left with their article counts, the
 * selected title's articles on the right. The search box filters articles across every title; its
 * hits replace the title index in the list pane (so the box stays where it is, also on a phone) and
 * opening one lands on its title with the article marked. `?t=<title number>` or `?a=<article number>`
 * select; a fine links here with `?a=`.
 */
export function Normativa() {
  const t = useTranslations("boletin.sede.normativa")
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const query = useNormativa()
  const [q, setQ] = useState("")

  const titles = useMemo(() => query.data?.titles ?? [], [query.data])
  const hits = useMemo(() => searchArticles(titles, q), [titles, q])
  const searching = q.trim().length > 0

  const articleParam = params.get("a")
  const titleParam = Number(params.get("t"))
  const fromArticle = titleOfArticle(titles, articleParam)
  const requested = fromArticle ?? titles.find((x) => x.number === titleParam) ?? null
  const selected = requested ?? (articleParam || params.get("t") ? null : (titles[0] ?? null))
  const markedArticle = fromArticle ? articleParam : null
  const isOpen = Boolean((articleParam || params.get("t")) && selected)

  const go = (title: Titulo | null, article?: string) =>
    router.push(title ? `${pathname}?${article ? `a=${encodeURIComponent(article)}` : `t=${title.number}`}` : pathname, { scroll: false })

  if (query.isLoading) return <Skeleton />
  if (query.isError) return <LoadError onRetry={() => void query.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  const total = query.data?.articleCount ?? 0

  return (
    <Split
      open={isOpen}
      listLabel={t("title")}
      header={
        <>
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{t("sub", { count: total, titles: titles.length })}</p>
          <input
            className="inp"
            style={{ marginTop: 12, height: 36 }}
            type="search"
            value={q}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            onChange={(e) => setQ(e.target.value)}
          />
        </>
      }
      list={
        titles.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : searching ? (
          <div role="group" aria-label={t("hitsLabel")}>
            <p className="kick" style={{ padding: "12px 24px 4px" }} aria-live="polite">
              {t("hits", { count: hits.length })}
            </p>
            {hits.length === 0 ? (
              <div className="empty">
                <h2 className="h3">{t("noHitsTitle")}</h2>
                <p className="mut">{t("noHitsBody")}</p>
                <Button size="sm" style={{ marginTop: 6 }} onClick={() => setQ("")}>
                  {t("clear")}
                </Button>
              </div>
            ) : (
              <Rows label={t("hitsLabel")}>
                {hits.map(({ title, article }) => (
                  <button
                    key={article.id}
                    type="button"
                    className="row"
                    style={{ gridTemplateColumns: "68px minmax(0, 1fr)" }}
                    aria-current={markedArticle === article.number ? "true" : undefined}
                    onClick={() => go(title, article.number)}
                  >
                    <span className="id">{t("article", { number: article.number })}</span>
                    <span>
                      <span className="t">{article.name}</span>
                      <span className="s">{t("titleLine", { number: title.number, name: title.name })}</span>
                    </span>
                  </button>
                ))}
              </Rows>
            )}
          </div>
        ) : (
          <Rows label={t("title")}>
            {titles.map((title) => (
              <button
                key={title.number}
                type="button"
                className="row"
                style={{ gridTemplateColumns: "40px minmax(0, 1fr)" }}
                aria-current={selected?.number === title.number ? "true" : undefined}
                onClick={() => go(title)}
              >
                <span className="id">{title.number}</span>
                <span>
                  <span className="t">{title.name}</span>
                  <span className="s">{t("count", { count: title.articles.length })}</span>
                </span>
              </button>
            ))}
          </Rows>
        )
      }
      detail={
        selected ? (
          <DetailPane>
            <BackButton onClick={() => go(null)} label={t("back")} />
            <div className="kick">{t("titleKicker", { number: selected.number })}</div>
            <h2 className="h2" style={{ fontSize: 36, margin: "6px 0 4px" }}>
              {selected.name}
            </h2>
            <p className="mut" style={{ paddingBottom: 12, borderBottom: "2px solid var(--i)" }}>
              {t("count", { count: selected.articles.length })}
            </p>
            {selected.articles.map((a) => (
              <ArticleBlock key={a.id} article={a} marked={a.number === markedArticle} />
            ))}
          </DetailPane>
        ) : (
          <main className="det">
            <Empty title={t("noneTitle")} body={t("noneBody")} />
          </main>
        )
      }
    />
  )
}

function ArticleBlock({ article: a, marked }: { article: Articulo; marked: boolean }) {
  const t = useTranslations("boletin.sede.normativa")
  return (
    <div
      id={`art-${a.number}`}
      aria-current={marked ? "true" : undefined}
      className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-3.5 border-b border-[var(--h)] py-4 aria-[current=true]:bg-[var(--g)] aria-[current=true]:shadow-[inset_3px_0_0_var(--i)] aria-[current=true]:pl-3"
    >
      <span className="mono gb-b text-[13px]">{t("article", { number: a.number })}</span>
      <div>
        <div className="serif text-[19px] font-semibold leading-[1.2]">{a.name}</div>
        <p className="mt-1.5 max-w-[64ch] whitespace-pre-line">{a.text}</p>
        {a.sanction && (
          <p className="mt-2">
            <Tag tone="bad">{t("sanction")}</Tag> <span className="gb-b">{a.sanction}</span>
          </p>
        )}
      </div>
    </div>
  )
}
