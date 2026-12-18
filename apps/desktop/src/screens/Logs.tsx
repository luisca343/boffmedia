import { useEffect, useState } from "react"

import { Button, ToolHeader, Modal, CopyButton } from "@boffmedia/ui"

import { useT } from "../i18n"
import { CrashDiagnosisCard } from "../components/CrashDiagnosis"
import { LogPanel } from "../components/pack/LogPanel"
import { getRuntimeInfo, type RuntimeInfo } from "../runtime"
import { useApp } from "../state/app"
import { buildSupportReport } from "../utils/report"

export function Logs() {
  const t = useT("logs")
  const { logs, clearLogs, game, packs, settings } = useApp()
  const [runtime, setRuntime] = useState<RuntimeInfo | null>(null)
  const ui = useT("desktopShell")
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    void getRuntimeInfo().then(setRuntime)
  }, [])

  // After restart the last run can still have retained lines, without a live JVM.
  const retained =
    game.kind === "idle" && !game.runId ? [...logs].reverse().find((line) => line.runId) : undefined
  const reportGame = retained ? { ...game, runId: retained.runId, packId: retained.packId } : game
  const copyReport = () =>
    setPreview(
      buildSupportReport({
        runtime,
        pack: packs.find((p) => p.pack.id === reportGame.packId) ?? null,
        game: reportGame,
        settings,
        logs,
      }),
    )

  return (
    <div className="flex h-full min-h-0 flex-col px-8 py-7">
      {/* §9 — one paste with the launcher/pack/Java context on top, so a report
          is a block of text a player can send, not a screenshot of scrollback. */}
      <ToolHeader
        className="mb-6"
        title={t("title")}
        actions={
          <Button size="sm" icon="copy" onClick={() => void copyReport()} disabled={logs.length === 0}>
            {ui("preview")}
          </Button>
        }
      />

      {/* §9 — above the log, not inside it: the whole point is that the player
          never has to read the 4000 lines below to know what happened. */}
      {game.kind === "crashed" && (
        <div className="mb-4">
          <CrashDiagnosisCard diagnosis={game.diagnosis} onCopyReport={() => void copyReport()} />
        </div>
      )}

      <Modal open={preview !== null} title={ui("preview")} onClose={() => setPreview(null)}>
        <pre className="scroll mb-4 max-h-[50vh] select-text whitespace-pre-wrap break-all font-mono text-12">
          {preview}
        </pre>
        <CopyButton text={preview ?? ""} label={t("copyReportButton")} />
      </Modal>
      <LogPanel lines={logs} onClear={clearLogs} className="flex min-h-0 flex-1 flex-col" />
    </div>
  )
}
