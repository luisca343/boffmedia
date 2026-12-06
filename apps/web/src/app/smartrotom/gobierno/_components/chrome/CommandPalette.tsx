"use client"

import { useEffect, useMemo, useState } from "react"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Button, Icon, ThemedLayer } from "../ui"
import { GT_SCOPE } from "../ui/ThemedLayer"
import { FLAT_MODULES, hrefOf } from "../../_utils/nav"
import { DEPARTMENTS, TONES } from "../../_utils/tones"
import { useOfficer } from "../../_hooks/useOfficer"
import { useGobiernoUi } from "../../_stores/useGobiernoUi"

// ⌘K over every module in the government. Deliberately modules only — a citizen is found
// through the Censo, which is itself one keystroke away.
export function CommandPalette() {
  const t = useTranslations("gobierno")
  const router = useRouter()
  const { isAdmin } = useOfficer()
  const open = useGobiernoUi((s) => s.cmdOpen)
  const setOpen = useGobiernoUi((s) => s.setCmdOpen)
  const [q, setQ] = useState("")
  const [cursor, setCursor] = useState(0)

  const modules = useMemo(() => FLAT_MODULES.filter((m) => !m.restricted || isAdmin), [isAdmin])

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return modules
    return modules.filter(
      (m) => t(m.labelKey).toLowerCase().includes(needle) || t(m.groupKey).toLowerCase().includes(needle),
    )
  }, [q, modules, t])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen(!open)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, setOpen])

  useEffect(() => {
    if (open) {
      setQ("")
      setCursor(0)
    }
  }, [open])

  useEffect(() => setCursor(0), [q])

  if (!open) return null

  const go = (slug: string) => {
    router.push(hrefOf(slug))
    setOpen(false)
  }

  return (
    <ModalShell
      onClose={() => setOpen(false)}
      label={t("commandPalette.ariaLabel")}
      scope={GT_SCOPE}
      scrimClassName="z-[150] flex items-start justify-center bg-gt-ink-900/40 p-4 pt-[12vh] backdrop-blur-[2px]"
      className="gt-edge-gold relative w-full max-w-[33.75rem] animate-gt-pop-scale self-start overflow-hidden rounded-gt border border-gt-line-strong bg-gt-paper-0 shadow-gt-lg motion-reduce:animate-none"
    >
      <ThemedLayer>
        <div className="flex items-center gap-2.5 border-b border-gt-line px-4 py-3 focus-within:shadow-[inset_0_0_0_2px_rgb(var(--gt-accent))]">
          <Icon name="search" size={17} className="flex-none text-gt-ink-400" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault()
                setCursor((c) => Math.min(c + 1, results.length - 1))
              } else if (e.key === "ArrowUp") {
                e.preventDefault()
                setCursor((c) => Math.max(c - 1, 0))
              } else if (e.key === "Enter" && results[cursor]) {
                go(results[cursor].slug)
              }
            }}
            placeholder={t("commandPalette.searchPlaceholder")}
            aria-label={t("commandPalette.searchPlaceholder")}
            className="flex-1 bg-transparent text-[0.875rem] text-gt-ink-900 outline-none placeholder:text-gt-ink-400"
          />
          <span aria-hidden="true" className="rounded border border-gt-line-strong px-1.5 py-px font-gt-mono text-[0.6875rem] text-gt-ink-400">
            ESC
          </span>
        </div>

        <div className="gt-scroll max-h-[50vh] overflow-y-auto py-1.5">
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-[0.8125rem] text-gt-ink-400">
              {t("commandPalette.noResults", { query: q })}
            </div>
          ) : (
            results.map((m, i) => {
              const tone = TONES[DEPARTMENTS[m.dep].tone]
              return (
                <div
                  key={m.slug}
                  onMouseEnter={() => setCursor(i)}
                  className={`px-1.5 ${i === cursor ? "bg-gt-paper-2" : ""}`}
                >
                  <Button variant="ghost" size="md" onClick={() => go(m.slug)} className="w-full justify-start gap-3 px-2.5 text-left hover:bg-transparent">
                    <Icon name={m.icon} size={16} className={`flex-none ${tone.text}`} />
                    <span className="flex-1 text-[0.84375rem] font-semibold text-gt-ink-900">{t(m.labelKey)}</span>
                    <span className="font-gt-mono text-[0.6875rem] font-normal uppercase tracking-[.12em] text-gt-ink-400">
                      {t(m.groupKey)}
                    </span>
                  </Button>
                </div>
              )
            })
          )}
        </div>
      </ThemedLayer>
    </ModalShell>
  )
}
