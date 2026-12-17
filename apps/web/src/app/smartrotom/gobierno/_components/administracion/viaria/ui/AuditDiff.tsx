"use client"

import { useTranslations } from "next-intl"
import type { AuditChange } from "@/app/smartrotom/gobierno/_types/viaria"

/**
 * What one audit entry changed, field by field, before and after. Empty values print a dash in the
 * kit's mono face, so a missing «antes» reads as absent, not as a blank that was forgotten.
 */
export function AuditDiff({ changes, className }: { changes: readonly AuditChange[]; className?: string }) {
  const t = useTranslations("boletin.viaria.audit")
  const tf = useTranslations("boletin.viaria.audit.fields")
  if (changes.length === 0) return <p className={className}>{t("none")}</p>
  return (
    <table className={className} style={{ width: "100%", borderCollapse: "collapse" }}>
      <caption className="sr-only">{t("caption")}</caption>
      <thead>
        <tr className="kick" style={{ textAlign: "left" }}>
          <th scope="col" style={{ padding: "4px 8px 4px 0", fontWeight: 500 }}>{t("field")}</th>
          <th scope="col" style={{ padding: "4px 8px", fontWeight: 500 }}>{t("before")}</th>
          <th scope="col" style={{ padding: "4px 0 4px 8px", fontWeight: 500 }}>{t("after")}</th>
        </tr>
      </thead>
      <tbody>
        {changes.map((c) => (
          <tr key={c.field} style={{ borderTop: "1px solid var(--h2)" }}>
            <th scope="row" style={{ padding: "6px 8px 6px 0", textAlign: "left", fontWeight: 500 }}>{tf(c.field)}</th>
            <td className="mono" style={{ padding: "6px 8px", color: "var(--m)" }}>{c.before ?? "—"}</td>
            <td className="mono" style={{ padding: "6px 0 6px 8px" }}>{c.after ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
