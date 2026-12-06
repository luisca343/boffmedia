"use client"

import { useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { useRotomMode } from "@/components/smartrotom/theme/useRotomTheme"
import { Button, Icon, Modal } from "./ui"
import { useDisplayStore } from "../_stores/displayStore"
import { ACCENTS, type RookerAccent } from "../_utils/display"

/**
 * "Pantalla" — Rooker's display settings, modelled on the dialog Twitter ships.
 *
 * The one thing it deliberately does NOT offer is light vs dark. That belongs to the
 * platform (Ajustes → Temas), and an app that kept its own copy would fight the picker.
 * What the reader chooses here is *which dark* — Tenue or Oscuro —
 * and that row is disabled in light mode, with a line saying where the switch actually
 * lives. Everything else (accent, face, density, card style, reactions) is Rooker's own
 * identity and has no platform equivalent.
 */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-[0.8125rem] font-bold uppercase tracking-[.04em] text-rk-fg-subtle">{label}</div>
      {children}
    </div>
  )
}

function Choice<T extends string>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  disabled?: boolean
}) {
  return (
    <div className={cn("flex gap-2", disabled && "opacity-50")}>
      {options.map((o) => {
        const on = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={on}
            disabled={disabled}
            className={cn(
              "flex-1 rounded-rk-md border px-3 py-2.5 text-[0.875rem] font-bold transition-colors",
              on
                ? "border-rk-accent bg-rk-accent/12 text-rk-fg"
                : "border-rk-line-strong bg-rk-card text-rk-fg-muted",
              disabled ? "pointer-events-none" : !on && "hover:bg-rk-hover",
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function DisplayPanel({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("rooker")
  const [open, setOpen] = useState(false)
  const mode = useRotomMode()
  const d = useDisplayStore()

  return (
    <>
      {compact ? (
        <Button variant="ghost" size="sm" iconOnly onClick={() => setOpen(true)} aria-label={t("display.title")}>
          <Icon name="settings" size={20} stroke={2} />
        </Button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("display.title")}
          className="flex w-fit max-w-full items-center gap-[1.125rem] rounded-rk-pill px-4 py-[0.6875rem] text-[1.25rem] text-rk-fg transition-colors hover:bg-rk-hover"
        >
          <Icon name="settings" size={26} stroke={2} />
          <span className="hidden xl:inline">{t("display.title")}</span>
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} label={t("display.modalLabel")}>
        <div className="flex items-center justify-between border-b border-rk-line px-4 py-3">
          <h2 className="text-[1.0625rem] font-extrabold text-rk-fg">{t("display.title")}</h2>
          <Button variant="ghost" size="sm" iconOnly onClick={() => setOpen(false)} aria-label={t("common.close")}>
            <Icon name="close" size={20} />
          </Button>
        </div>

        <div className="rk-scroll max-h-[70vh] space-y-6 overflow-y-auto p-4">
          <Row label={t("display.rows.background")}>
            <Choice
              value={d.darkness}
              onChange={d.setDarkness}
              disabled={mode === "light"}
              options={[
                { value: "dim", label: t("display.background.options.dim") },
                { value: "lightsout", label: t("display.background.options.lightsout") },
              ]}
            />
            <p className="text-[0.78125rem] leading-relaxed text-rk-fg-subtle">
              {mode === "light" ? t("display.background.lightHint") : t("display.background.darkHint")}
            </p>
          </Row>

          <Row label={t("display.rows.accent")}>
            <div className="flex gap-2.5">
              {(Object.keys(ACCENTS) as RookerAccent[]).map((key) => {
                const on = d.accent === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => d.setAccent(key)}
                    aria-label={t(`display.accents.${key}`)}
                    aria-pressed={on}
                    // The swatch IS the accent, so its colour is a runtime value and
                    // must be inline — a `bg-rk-${key}` class would never compile.
                    style={{ background: `rgb(${ACCENTS[key].rgb})` }}
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-full transition-transform hover:scale-110",
                      on && "ring-2 ring-rk-fg ring-offset-2 ring-offset-rk-bg",
                    )}
                  >
                    {on && (
                      <Icon
                        name="check"
                        size={16}
                        stroke={3}
                        style={{ color: `rgb(${ACCENTS[key].fg})` }}
                      />
                    )}
                  </button>
                )
              })}
            </div>
          </Row>

          <Row label={t("display.rows.font")}>
            <Choice
              value={d.font}
              onChange={d.setFont}
              options={[
                { value: "sistema", label: t("display.font.options.sistema") },
                { value: "chirp", label: t("display.font.options.chirp") },
              ]}
            />
          </Row>

          <Row label={t("display.rows.density")}>
            <Choice
              value={d.density}
              onChange={d.setDensity}
              options={[
                { value: "comodo", label: t("display.density.options.comodo") },
                { value: "compacto", label: t("display.density.options.compacto") },
              ]}
            />
          </Row>

          <Row label={t("display.rows.cardStyle")}>
            <Choice
              value={d.cardStyle}
              onChange={d.setCardStyle}
              options={[
                { value: "plano", label: t("display.cardStyle.options.plano") },
                { value: "tarjeta", label: t("display.cardStyle.options.tarjeta") },
              ]}
            />
          </Row>

          <Row label={t("display.rows.reactions")}>
            <Choice
              value={d.reactions}
              onChange={d.setReactions}
              options={[
                { value: "expresivas", label: t("display.reactionsSetting.options.expresivas") },
                { value: "simple", label: t("display.reactionsSetting.options.simple") },
              ]}
            />
            <p className="text-[0.78125rem] leading-relaxed text-rk-fg-subtle">
              {t("display.reactionsSetting.hint")}
            </p>
          </Row>
        </div>
      </Modal>
    </>
  )
}
