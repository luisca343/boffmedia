import { toast } from "@boffmedia/ui"
import type { Translate } from "../../i18n"
import type { MrpackExportReport } from "../../runtime"

export type ExportNotice = { tone: "ok" | "warn"; message: string }

/** What an `.mrpack` export says when it finishes, in the `packDetail`
 *  namespace. A withdrawn Modrinth version leaves the pack broken for anyone
 *  who installs it, so that warning leads; the success line follows only when
 *  it adds something (left-out files). */
export function exportNotices(report: MrpackExportReport, t: Translate): ExportNotice[] {
  const notices: ExportNotice[] = []
  const withdrawn = report.withdrawn ?? []
  if (withdrawn.length === 1) {
    const name = withdrawn[0].split("/").pop() ?? withdrawn[0]
    notices.push({ tone: "warn", message: t("exportWithdrawnOne", { name }) })
  } else if (withdrawn.length > 1) {
    notices.push({ tone: "warn", message: t("exportWithdrawn", { count: withdrawn.length }) })
  }

  const clientOnly = report.clientOnly ?? 0
  const others = report.skipped.length - clientOnly
  if (clientOnly > 0)
    notices.push({
      tone: "ok",
      message:
        others > 0
          ? t("exportSkippedClientOnlyAndOthers", { clientOnly, count: others })
          : t("exportClientOnly", { count: clientOnly }),
    })
  else if (others > 0) notices.push({ tone: "ok", message: t("exportSkipped", { count: others }) })
  else if (notices.length === 0) notices.push({ tone: "ok", message: t("exportSuccess") })
  return notices
}

/** A warning stays up long enough to read the file name it carries. */
export function showExportNotices(report: MrpackExportReport, t: Translate) {
  for (const notice of exportNotices(report, t)) {
    if (notice.tone === "warn") toast.warn(notice.message, { duration: 12000 })
    else toast.success(notice.message)
  }
}
