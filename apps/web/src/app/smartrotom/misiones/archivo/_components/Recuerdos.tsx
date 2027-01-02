"use client"

import { useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"
import { BoardMemo, BoardSlip } from "../../_components/BoardStatus"
import type { Poster } from "../../_utils/memories"

const INKS = ["#1D3353", "#6B1410", "#2B4226", "#6B440F"]
/** The ink follows the memory, not its place in the list, so a new memory never repaints the others. */
const inkOf = (id: string) => INKS[[...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7) % INKS.length]

/** 16:9, and taller only when a long title needs it: the title never leaves its poster. */
function Cartel({ poster, heading }: { poster: Poster; heading?: boolean }) {
  const Title = heading ? "h2" : "span"
  return (
    <span className="grid items-center text-center before:aspect-video before:content-[''] before:[grid-area:1/1] text-2xl font-bold text-[#fff5d8] [font-family:Cinzel,serif] [overflow-wrap:anywhere] [@media(max-height:400px)]:text-lg"
      style={{ backgroundColor: inkOf(poster.id) }}>
      <Title className="min-w-0 p-5 [grid-area:1/1] [@media(max-height:560px)]:p-3">{poster.titulo}</Title>
    </span>
  )
}

export function Recuerdos({ posters, retry }: { posters: Poster[] | null; retry: () => void }) {
  const t = useTranslations("misiones.archivo.recuerdos")
  const [selected, select] = useState<string | null>(null)
  const [lost, setLost] = useState(false)
  const scroll = useRef<Array<[HTMLElement, number]>>([])
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const card = useRef<HTMLElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const notice = useRef<HTMLDivElement>(null)
  const failure = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const lastFocused = useRef<string | null>(null)
  const wasRead = useRef(!!posters)
  const poster = posters?.find(row => row.id === selected)

  useEffect(() => {
    if (!poster) return
    backButton.current?.focus({ preventScroll: true })
    card.current?.scrollIntoView({ block: "nearest" })
    // A poster taller than the window must not push the way back out of it.
    backButton.current?.scrollIntoView({ block: "nearest" })
  }, [poster?.id])

  // The open memory is no longer in the answer: back to the list, and say so.
  useEffect(() => {
    if (!posters || !selected || poster) return
    select(null)
    setLost(true)
  }, [posters, selected, poster])
  useEffect(() => { if (lost) notice.current?.focus() }, [lost])

  // A failed reread swaps the posters for the retry, and a good one swaps them back. Either way the
  // focused button is gone: hand the focus over, unless the reader is somewhere else on the page.
  const isRead = !!posters
  useEffect(() => {
    if (wasRead.current === isRead) return
    wasRead.current = isRead
    if (document.activeElement !== document.body) return
    if (!isRead) failure.current?.querySelector("button")?.focus()
    else (buttons.current.get(lastFocused.current ?? "") ?? list.current)?.focus()
  }, [isRead])

  const back = () => {
    select(null)
    if (selected) requestAnimationFrame(() => {
      const button = buttons.current.get(selected)
      if (!button?.isConnected) return
      for (const [element, top] of scroll.current) element.scrollTop = top
      button.focus({ preventScroll: true })
      scroll.current = []
    })
  }
  if (!posters) return (
    <div ref={failure} className="mt-2 self-start">
      <BoardMemo role="alert" action={{ label: t("retry"), onClick: retry }}>{t("error")}</BoardMemo>
    </div>
  )
  return (
    <>
      {/* As wide as the window height lets it be, so the whole poster fits in short windows. */}
      {poster && (
        <section ref={card} className="mx-auto flex w-full scroll-mt-2 flex-col items-start gap-4 [@media(max-height:560px)]:gap-2" style={{ maxWidth: "clamp(13rem, (100dvh / var(--ms-zoom, 1) - 210px) * 16 / 9, 40rem)" }} onKeyDown={e => { if (e.key === "Escape") back() }}>
          <button ref={backButton} type="button" onClick={back} className="ms-btn ms-btn-ink scroll-mt-2">{t("back")}</button>
          <div className="w-full bg-[#fff5d8] p-3 shadow-md [@media(max-height:560px)]:p-2">
            <Cartel poster={poster} heading />
          </div>
        </section>
      )}
      {lost && !poster && (
        <div ref={notice} tabIndex={-1} className="mb-4 self-start"><BoardSlip>{t("lost")}</BoardSlip></div>
      )}
      {!posters.length && <BoardMemo role="status" className="mt-2 self-start">{t("empty")}</BoardMemo>}
      <div ref={list} tabIndex={-1} hidden={!!poster}>
        <div className="mx-auto grid max-w-[1216px] grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] gap-x-[26px] gap-y-7 pt-1.5">
          {posters.map(row => (
            <button key={row.id} type="button" ref={node => { if (node) buttons.current.set(row.id, node); else buttons.current.delete(row.id) }}
              className="relative w-full bg-[#fff5d8] p-3 shadow-md only:mx-auto only:max-w-[432px] focus-visible:outline-2 [@media(max-height:560px)]:only:max-w-[336px]"
              onFocus={() => { lastFocused.current = row.id }}
              onClick={event => {
                scroll.current = []
                for (let el = event.currentTarget.parentElement; el; el = el.parentElement) {
                  if (el.scrollHeight > el.clientHeight) scroll.current.push([el, el.scrollTop])
                }
                setLost(false)
                select(row.id)
              }}>
              <span aria-hidden="true" className="ms-pin-hierro ms-pin-c" />
              <Cartel poster={row} />
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
