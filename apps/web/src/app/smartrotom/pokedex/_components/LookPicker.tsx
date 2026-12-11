"use client"

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react"
import { useTranslations } from "next-intl"
import { LOOKS, useLook, type Look } from "../_hooks/useLook"

// What each option's swatch shows: the band colour and the lit-key colour of that look.
const SWATCH: Record<Look, { band: string; key: string }> = {
  rotom: { band: "#f97316", key: "#1a0f06" },
  rojo: { band: "#c6164a", key: "#1a0505" },
  grafito: { band: "#0c1219", key: "#13806a" },
}

/**
 * The «Aspecto» key of the band: a radiogroup under it with the three looks. Choosing one applies at
 * once and is kept; Esc, a press outside or choosing closes the panel and Esc returns focus to the key.
 */
export function LookPicker() {
  const t = useTranslations("pokedex")
  const [look, setLook] = useLook()
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const panelId = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const radios = useRef<(HTMLButtonElement | null)[]>([])

  // Opening moves focus to the current look; Esc and a press outside close it.
  useEffect(() => {
    if (!open) return
    radios.current[LOOKS.indexOf(look)]?.focus()
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    }
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPointer)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onPointer)
    }
    // look is read once, on opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const move = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (index + step + LOOKS.length) % LOOKS.length
    setLook(LOOKS[next])
    radios.current[next]?.focus()
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={t("look.button")}
        title={t("look.button")}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border border-pk-band-ink/40 text-pk-band-ink hover:bg-pk-band-ink/10 pk-tiny:w-7 aria-expanded:bg-pk-key aria-expanded:text-pk-key-ink"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.3-9-7.3z" />
          <circle cx="7.5" cy="11" r="1" />
          <circle cx="11" cy="7" r="1" />
          <circle cx="16" cy="8" r="1" />
        </svg>
      </button>
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={titleId}
          className="absolute right-0 top-[calc(100%+8px)] z-30 w-[min(300px,calc(100vw-24px))] rounded-[10px] border border-pk-ln-2 bg-pk-gr-2 p-3 text-pk-tx-1 pk-compact:w-[min(280px,calc(100vw-24px))] [&_*:focus-visible]:outline-pk-primary-300"
        >
          <h2 id={titleId} className="text-[14px] font-semibold leading-8">
            {t("look.title")}
          </h2>
          <div role="radiogroup" aria-labelledby={titleId} className="mt-1 flex flex-col gap-1">
            {LOOKS.map((id, i) => {
              const on = look === id
              return (
                <button
                  key={id}
                  ref={(node) => {
                    radios.current[i] = node
                  }}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  onClick={() => {
                    setLook(id)
                    setOpen(false)
                    trigger.current?.focus()
                  }}
                  onKeyDown={(e) => move(e, i)}
                  className={`flex min-h-10 w-full items-center gap-3 rounded-[7px] border px-2 py-1 text-left hover:bg-pk-gr-3 ${on ? "border-pk-ln-3 bg-pk-gr-3" : "border-transparent"}`}
                >
                  <span aria-hidden="true" className="flex h-6 w-10 shrink-0 items-center justify-end rounded-[5px] border border-pk-ln-3 px-1" style={{ background: SWATCH[id].band }}>
                    <span className="h-3 w-3 rounded-[3px]" style={{ background: SWATCH[id].key }} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold">{t(`look.${id}.name`)}</span>
                    <span className="block text-[12.5px] text-pk-tx-2">{t(`look.${id}.note`)}</span>
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${on ? "text-pk-tx-1" : "invisible"}`}>
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
