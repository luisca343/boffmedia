"use client"

import { useTranslations } from "next-intl"
import { Button } from "@/app/smartrotom/gobierno/_components/boletin"
import type { Network, Sign } from "@/app/smartrotom/gobierno/_types/viaria"
import { signStages } from "@/app/smartrotom/gobierno/_utils/viaria/signs"

/** The archive column: every saved sign with its road, destinations and publication stages. */
export function SignArchive({
  net,
  signs,
  selected,
  live,
  onSelect,
  onNew,
}: {
  net: Network
  signs: readonly Sign[]
  selected: string | null
  live: ReadonlySet<string>
  onSelect: (id: string) => void
  onNew?: () => void
}) {
  const t = useTranslations("boletin.viaria.carteles")
  const ts = useTranslations("boletin.viaria.carteles.stages")
  return (
    <nav aria-label={t("archive")} className="flex min-h-0 flex-col" style={{ borderRight: "1px solid var(--h)", background: "var(--g)" }}>
      <p className="kick" style={{ margin: 0, padding: "16px 18px 10px" }}>
        {t("archiveCount", { count: signs.length })}
      </p>
      <ul className="scroll" style={{ listStyle: "none", margin: 0, padding: 0, flex: 1, minHeight: 0, overflow: "auto" }}>
        {signs.map((s) => (
          <li key={s.id} style={{ borderTop: "1px solid var(--h2)" }}>
            <button
              type="button"
              aria-pressed={s.id === selected}
              onClick={() => onSelect(s.id)}
              style={{ display: "block", width: "100%", padding: "12px 18px", background: s.id === selected ? "var(--p)" : undefined, borderLeft: s.id === selected ? "4px solid var(--ok)" : "4px solid transparent" }}
            >
              <span className="mono" style={{ display: "block", fontSize: 12, color: "var(--m)" }}>
                {s.roadCode}
              </span>
              <span className="serif" style={{ display: "block", fontSize: 18, fontWeight: 600, marginTop: 2 }}>
                {s.name}
              </span>
              <span className="mut" style={{ display: "block", fontSize: 12, margin: "2px 0 6px" }}>
                {t("destinations", { count: s.rows.length })}
              </span>
              <span className="mut" style={{ display: "block", fontSize: 12 }}>
                {signStages(net, s.id, live).map((stage) => ts(stage)).join(" · ")}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {onNew && (
        <div style={{ padding: 14, borderTop: "1px solid var(--h)" }}>
          <Button onClick={onNew} icon="plus" className="w-full">
            {t("newSign")}
          </Button>
        </div>
      )}
    </nav>
  )
}
