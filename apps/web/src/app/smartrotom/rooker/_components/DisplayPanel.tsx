"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "./ui"
import { useDisplayStore } from "../_stores/displayStore"
import { INKS, INK_IDS, type RookerInk } from "../_utils/display"

/**
 * "Pantalla": Rooker's display settings, as the `pantalla` overlay of the reading pane.
 *
 * It deliberately does NOT offer light vs dark. That belongs to the platform (Ajustes,
 * Temas), and an app that kept its own copy would fight the picker; the closing line says
 * so. What the reader chooses here is Rooker's own: style, ink, density and reactions.
 * Every change applies on the spot (the root's data attributes) and is remembered.
 */
function Row({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5 border-b border-rk-line px-rk-x py-4">
      <div>
        <h3 className="text-[0.9375rem] font-bold text-rk-fg">{label}</h3>
        {help && <p className="mt-0.5 text-[0.8125rem] leading-snug text-rk-fg-muted">{help}</p>}
      </div>
      {children}
    </section>
  )
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full overflow-hidden rounded-rk border border-rk-line-strong"
    >
      {options.map((o) => {
        const on = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-10 px-4 text-[0.875rem] font-bold transition-colors",
              on ? "bg-rk-fg text-rk-bg" : "text-rk-fg-muted hover:bg-rk-elevated hover:text-rk-fg",
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** The two looks as small drawings. Their colours are fixed: they show each style, not the current ink. */
function StyleCard({
  id,
  on,
  name,
  desc,
  bar,
  onPick,
}: {
  id: "plumaje" | "clasico"
  on: boolean
  name: string
  desc: string
  bar: string
  onPick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-rk-card border-2 bg-rk-card p-2.5 text-left transition-colors",
        on ? "border-rk-accent" : "border-rk-line-strong hover:bg-rk-elevated",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("block space-y-1.5 bg-rk-bg p-2.5", id === "clasico" ? "rounded-[1rem]" : "rounded-[0.5rem]")}
      >
        <span className="block h-1.5 w-1/2 rounded-full" style={{ background: bar }} />
        <span className="block h-1.5 w-[88%] rounded-full bg-rk-line-strong" />
        <span className="block h-1.5 w-[72%] rounded-full bg-rk-line-strong" />
      </span>
      <span className="font-rk-display text-[1rem] font-extrabold leading-tight text-rk-fg">{name}</span>
      <span className="text-[0.78125rem] leading-snug text-rk-fg-muted">{desc}</span>
    </button>
  )
}

export function DisplayPanel() {
  const t = useTranslations("rooker")
  const d = useDisplayStore()

  return (
    <div>
      <Row label={t("display.rows.style")}>
        <div role="radiogroup" aria-label={t("display.rows.style")} className="grid grid-cols-2 gap-2.5 rkp-470:grid-cols-1">
          <StyleCard
            id="plumaje"
            on={d.style === "plumaje"}
            name={t("display.style.options.plumaje")}
            desc={t("display.style.desc.plumaje")}
            bar={INKS.amarillo.hex}
            onPick={() => d.setStyle("plumaje")}
          />
          <StyleCard
            id="clasico"
            on={d.style === "clasico"}
            name={t("display.style.options.clasico")}
            desc={t("display.style.desc.clasico")}
            bar={INKS.azul.hex}
            onPick={() => d.setStyle("clasico")}
          />
        </div>
      </Row>

      <Row label={t("display.rows.accent")} help={t("display.accentHelp")}>
        <div role="radiogroup" aria-label={t("display.rows.accent")} className="flex flex-wrap gap-3">
          {INK_IDS.map((key: RookerInk) => {
            const on = d.ink === key
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => d.setInk(key)}
                className="group flex w-14 flex-col items-center gap-1.5 text-[0.75rem] font-bold text-rk-fg-muted"
              >
                {/* The swatch IS the ink, a runtime value, so its colour is inline:
                    a class built from the ink id would never compile. */}
                <span
                  style={{ background: INKS[key].hex, color: INKS[key].fg }}
                  className={cn(
                    "grid h-11 w-11 place-items-center rounded-rk-card transition-shadow",
                    "ring-2 ring-offset-2 ring-offset-rk-panel",
                    on ? "ring-rk-fg" : "ring-transparent group-hover:ring-rk-line-strong",
                  )}
                >
                  {on && <Icon name="check" size={18} stroke={3} />}
                </span>
                <span className={cn(on && "text-rk-fg")}>{t(`display.accents.${key}`)}</span>
              </button>
            )
          })}
        </div>
      </Row>

      <Row label={t("display.rows.density")} help={t("display.densityHelp")}>
        <Segmented
          label={t("display.rows.density")}
          value={d.density}
          onChange={d.setDensity}
          options={[
            { value: "comodo", label: t("display.density.options.comodo") },
            { value: "compacto", label: t("display.density.options.compacto") },
          ]}
        />
      </Row>

      <Row label={t("display.rows.reactions")} help={t("display.reactionsSetting.hint")}>
        <Segmented
          label={t("display.rows.reactions")}
          value={d.reactions}
          onChange={d.setReactions}
          options={[
            { value: "cinco", label: t("display.reactionsSetting.options.cinco") },
            { value: "solo", label: t("display.reactionsSetting.options.solo") },
          ]}
        />
      </Row>

      <p className="px-rk-x py-4 text-[0.8125rem] leading-relaxed text-rk-fg-muted">{t("display.platformNote")}</p>
    </div>
  )
}
