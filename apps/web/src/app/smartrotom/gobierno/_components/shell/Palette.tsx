"use client"

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useBuscados, useCenso, useNormativa, useParcelas, useSubastas } from "../../_hooks/queries"
import { useCases } from "../../_hooks/useCases"
import { useGobMe } from "../../_hooks/useGobMe"
import { useTramites } from "../../_hooks/useTramites"
import { hrefOf } from "../../_utils/boletinNav"
import { townName } from "../../_utils/format"
import { articleHref, searchArticles } from "../../_utils/normativa"
import type { CaseKind } from "../../_types"
import { Icon, IconButton } from "../boletin"

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href]'
/** Results shown, and the most any one group may take; slots are dealt round-robin by group so none is hidden by another. */
const MAX_RESULTS = 7
const MAX_PER_GROUP = 4
/** MCEF can deliver one keystroke twice; a second toggle this soon after the first is the echo. */
const ECHO_MS = 250

const fold = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/**
 * Ctrl K or F10 toggles the palette. ONE window listener, and it ignores auto-repeat and the MCEF
 * double event, so a held key or an echoed one never opens and instantly closes it. It also stays
 * quiet while a shell dialog is open: the palette must not stack over a confirmation.
 */
export function usePaletteHotkey(toggle: () => void): void {
  const toggleRef = useRef(toggle)
  toggleRef.current = toggle
  useEffect(() => {
    let last = -Infinity
    const onKey = (e: globalThis.KeyboardEvent) => {
      const ctrlK = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k"
      if (!ctrlK && e.key !== "F10") return
      e.preventDefault()
      if (e.repeat || e.timeStamp - last < ECHO_MS) return
      if (document.querySelector('.gb-app [role="dialog"]:not([data-palette])')) return
      last = e.timeStamp
      toggleRef.current()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
}

/** The text the server searches for, once typing pauses for a moment. */
function useDebounced(value: string, ms = 250): string {
  const [out, setOut] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setOut(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return out
}

type Group = "person" | "case" | "plot" | "law"

/** One line of the list, already worded. */
type Hit = { key: string; group: Group; kind: string; title: string; sub: string; href: string }

/** A record found by code or title, before it is worded: its kind, status word and where it opens. */
type CaseHit = { key: string; kind: CaseKind; title: string; statusKey: string; href: string }

const clip = (text: string, max = 80): string => {
  const line = text.trim().split(/\r?\n/)[0] ?? ""
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

const matches = (hay: string, term: string): boolean => {
  const words = fold(term).split(/\s+/).filter(Boolean)
  const h = fold(hay)
  return words.length > 0 && words.every((w) => h.includes(w))
}

/** Staff: every record of every kind (the Bandeja's own aggregate, already cached by the sidebar). */
function useStaffCaseHits(term: string): CaseHit[] {
  const { cases } = useCases()
  return useMemo(() => {
    if (!term) return []
    return cases
      .filter((c) => matches(`${c.code} ${c.title} ${c.who ?? ""}`, term))
      .map((c) => ({
        key: c.key,
        kind: c.kind,
        title: `${c.code} · ${clip(c.title)}`,
        statusKey: c.kind === "expediente" ? (c.status === "closed" ? "shut" : "open") : c.status,
        href: `${hrefOf("despacho/casos")}?id=${encodeURIComponent(c.code)}`,
      }))
  }, [cases, term])
}

/** Citizen: only their own fines, reports, appeals and sightings, plus the public auctions and wanted orders. */
function useCitizenCaseHits(term: string): CaseHit[] {
  const { items } = useTramites()
  const subastas = useSubastas()
  const buscados = useBuscados()
  return useMemo(() => {
    if (!term) return []
    const own = items.map((i): CaseHit & { hay: string } => {
      const text = i.kind === "multa" ? i.raw.reason : i.kind === "denuncia" ? i.raw.description : i.kind === "apelacion" ? i.raw.grounds : i.raw.place
      return { key: i.key, kind: i.kind, title: `${i.code} · ${clip(text)}`, statusKey: i.status, href: `${hrefOf("tramites")}?id=${encodeURIComponent(i.code)}`, hay: `${i.code} ${text}` }
    })
    const auctions = (subastas.data?.items ?? []).map((s): CaseHit & { hay: string } => {
      const text = `${townName(s.town)} ${s.number}`
      return { key: `subasta:${s.id}`, kind: "subasta", title: `${s.code} · ${text}`, statusKey: s.status, href: `${hrefOf("subastas")}?id=${s.id}`, hay: `${s.code} ${text}` }
    })
    const orders = (buscados.data?.items ?? []).map((b): CaseHit & { hay: string } => ({
      key: `buscado:${b.id}`,
      kind: "buscado",
      title: `${b.code} · ${b.player.username}`,
      statusKey: b.status,
      href: `${hrefOf("se-busca")}?id=${encodeURIComponent(b.code)}`,
      hay: `${b.code} ${b.player.username} ${b.offense}`,
    }))
    return [...own, ...auctions, ...orders].filter((h) => matches(h.hay, term)).map(({ hay: _hay, ...hit }) => hit)
  }, [items, subastas.data, buscados.data, term])
}

/**
 * The palette frame and its sources. It is mounted only while open, so nothing is queried for it
 * on a page that never opens it. `useCaseHits` is fixed per mount (the caller keys by staff).
 */
function PaletteBody({ staff, useCaseHits, onClose }: { staff: boolean; useCaseHits: (term: string) => CaseHit[]; onClose: () => void }) {
  const t = useTranslations("boletin.palette")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.status")
  const router = useRouter()
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const [q, setQ] = useState("")
  const [cursor, setCursor] = useState(0)
  const term = useDebounced(q.trim())
  const typing = q.trim() !== term

  const census = useCenso({ search: term || undefined, pageSize: MAX_PER_GROUP }, { enabled: term.length >= 2 })
  const plots = useParcelas({ pageSize: 500 })
  const normativa = useNormativa()
  const caseHits = useCaseHits(term)

  const hits = useMemo<Hit[]>(() => {
    if (!term) return []
    const people = (census.data?.items ?? []).map(
      (c): Hit => ({
        key: `person:${c.uuid}`,
        group: "person",
        kind: t("kinds.person"),
        title: c.username,
        sub: c.towns[0] ? townName(c.towns[0]) : t("noTown"),
        href: `${hrefOf(staff ? "despacho/poblacion" : "registro")}?id=${encodeURIComponent(c.uuid)}`,
      }),
    )
    const records = caseHits.map(
      (h): Hit => ({ key: h.key, group: "case", kind: tk(h.kind), title: h.title, sub: ts.has(h.statusKey) ? ts(h.statusKey) : h.statusKey, href: h.href }),
    )
    const lots = (plots.data?.items ?? [])
      .filter((p) => matches(`parcela ${p.number} ${townName(p.town)}`, term))
      .map(
        (p): Hit => ({
          key: `plot:${p.regionId}`,
          group: "plot",
          kind: t("kinds.plot"),
          title: t("plotTitle", { number: p.number, town: townName(p.town) }),
          sub: p.owner?.username ?? t("plotFree"),
          href: `${hrefOf(staff ? "despacho/catastro" : "mapa")}?id=${encodeURIComponent(p.regionId)}`,
        }),
      )
    const law = searchArticles(normativa.data?.titles ?? [], term).map(
      ({ title, article }): Hit => ({
        key: `law:${article.id}`,
        group: "law",
        kind: t("kinds.law"),
        title: t("lawTitle", { number: article.number, name: article.name }),
        sub: t("lawSub", { number: title.number, name: title.name }),
        href: articleHref(article.number),
      }),
    )
    // Round-robin in group order: every group with matches gets a row before any gets a second.
    const groups = [people, records, lots, law].map((g) => g.slice(0, MAX_PER_GROUP))
    const out: Hit[] = []
    for (let round = 0; round < MAX_PER_GROUP && out.length < MAX_RESULTS; round++) {
      for (const g of groups) if (g[round] && out.length < MAX_RESULTS) out.push(g[round])
    }
    return out
  }, [term, census.data, caseHits, plots.data, normativa.data, staff, t, tk, ts])

  const waiting = Boolean(term) && hits.length === 0 && (typing || census.isFetching || plots.isLoading || normativa.isLoading)
  const failed = Boolean(term) && !typing && (census.isError || plots.isError || normativa.isError)
  const none = Boolean(term) && !typing && hits.length === 0 && !waiting && !failed

  useEffect(() => setCursor(0), [term])
  useEffect(() => {
    const onEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onEsc)
    return () => document.removeEventListener("keydown", onEsc)
  }, [onClose])
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => opener?.focus?.()
  }, [])

  const pick = (hit: Hit) => {
    router.push(hit.href)
    onClose()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setCursor((c) => Math.min(c + 1, Math.max(hits.length - 1, 0)))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setCursor((c) => Math.max(c - 1, 0))
    } else if (e.key === "Enter" && e.target === input.current && hits[cursor]) {
      e.preventDefault()
      pick(hits[cursor])
    } else if (e.key === "Tab" && panel.current) {
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last?.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first?.focus()
      }
    }
  }

  return (
    <div className="scrim" style={{ placeItems: "start center", paddingTop: 72 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className="dlg" data-palette="" role="dialog" aria-modal="true" aria-label={t("ariaLabel")} onKeyDown={onKeyDown}>
        <div className="dh" style={{ alignItems: "center" }}>
          <Icon name="search" />
          <input
            ref={input}
            className="inp gb-grow"
            style={{ border: 0, fontSize: 17, padding: 0, height: 36 }}
            role="combobox"
            aria-expanded={hits.length > 0}
            aria-controls={listId}
            aria-activedescendant={hits[cursor] ? `${listId}-${cursor}` : undefined}
            aria-autocomplete="list"
            aria-label={t("searchLabel")}
            placeholder={t("placeholder")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <IconButton icon="close" label={t("close")} onClick={onClose} />
        </div>
        <div className="scroll" style={{ maxHeight: 380 }} aria-live="polite">
          {!term && !q.trim() && (
            <p className="mut" style={{ padding: "16px 24px" }}>
              {t("idle")}
            </p>
          )}
          {waiting && (
            <p className="mut" style={{ padding: "16px 24px" }}>
              {t("searching")}
            </p>
          )}
          {failed && hits.length === 0 && (
            <p role="alert" style={{ padding: "16px 24px" }}>
              <strong>{t("errorTitle")}</strong> <span className="mut">{t("errorBody")}</span>
            </p>
          )}
          {none && (
            <p style={{ padding: "16px 24px" }}>
              <strong>{t("noneTitle")}</strong> <span className="mut">{t("noneBody")}</span>
            </p>
          )}
          <div id={listId} role="listbox" aria-label={t("results")}>
            {hits.map((h, i) => (
              <button
                key={h.key}
                id={`${listId}-${i}`}
                type="button"
                role="option"
                aria-selected={i === cursor}
                tabIndex={-1}
                className="res"
                style={{ padding: "10px 24px", background: i === cursor ? "var(--hv)" : undefined }}
                onMouseEnter={() => setCursor(i)}
                onClick={() => pick(h)}
              >
                <span className="kick" style={{ width: 92, flex: "none" }}>
                  {h.kind}
                </span>
                <span className="gb-grow">
                  <span className="gb-b">{h.title}</span>
                  <br />
                  <span className="mut" style={{ fontSize: 13 }}>
                    {h.sub}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Mounted by the shell; draws nothing until opened. Staff search every record, a citizen their own and the public ones. */
export function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { rank } = useGobMe()
  const staff = rank >= 1
  const close = useCallback(() => onClose(), [onClose])
  if (!open) return null
  return <PaletteBody key={staff ? "staff" : "citizen"} staff={staff} useCaseHits={staff ? useStaffCaseHits : useCitizenCaseHits} onClose={close} />
}
