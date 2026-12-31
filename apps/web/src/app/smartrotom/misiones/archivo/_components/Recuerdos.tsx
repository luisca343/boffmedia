"use client"

import { useTranslations } from "next-intl"
import { useRef, useState } from "react"
import type { Poster } from "../../_utils/memories"

function Cartel({ poster, index }: { poster: Poster; index: number }) {
  return (
    <span className="flex aspect-video min-h-fit items-center justify-center bg-[#1D3353] p-5 text-center text-2xl font-bold text-[#fff5d8] [font-family:Cinzel,serif] [overflow-wrap:anywhere]"
      style={{ backgroundColor: ["#1D3353", "#6B1410", "#2B4226", "#6B440F"][index % 4] }}>
      {poster.titulo}
    </span>
  )
}

export function Recuerdos({ posters, retry }: { posters: Poster[] | null; retry: () => void }) {
  const t = useTranslations("misiones.archivo.recuerdos")
  const [selected, select] = useState<string | null>(null)
  const scroll = useRef<Array<[HTMLElement, number]>>([])
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const index = posters?.findIndex(row => row.id === selected) ?? -1
  const poster = posters?.[index]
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
  if (!posters) return <div role="alert">{t("error")} <button className="underline" onClick={retry}>{t("retry")}</button></div>
  if (!posters.length) return <p role="status">{t("empty")}</p>
  return (
    <>
      {poster && (
        <section className="grid gap-6 min-[760px]:grid-cols-2" onKeyDown={e => { if (e.key === "Escape") back() }}>
          <Cartel poster={poster} index={index} />
          <div className="space-y-4 bg-[#fff5d8] p-5 text-[#2E2010]">
            <h2 className="text-xl font-bold">{poster.titulo}</h2>
            <p>{t("poster")}</p>
            <button autoFocus onClick={back} className="underline">{t("back")}</button>
          </div>
        </section>
      )}
      <div hidden={!!poster}>
        <div className="mx-auto grid max-w-[1216px] grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] gap-x-[26px] gap-y-7">
          {posters.map((row, i) => (
            <button key={row.id} ref={node => { if (node) buttons.current.set(row.id, node); else buttons.current.delete(row.id) }}
              className="w-full bg-[#fff5d8] p-3 shadow-md only:mx-auto only:max-w-[432px] focus-visible:outline-2 [@media(max-height:560px)]:only:max-w-[336px]"
              onClick={event => {
                scroll.current = []
                for (let el = event.currentTarget.parentElement; el; el = el.parentElement) {
                  if (el.scrollHeight > el.clientHeight) scroll.current.push([el, el.scrollTop])
                }
                select(row.id)
              }}>
              <Cartel poster={row} index={i} />
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
