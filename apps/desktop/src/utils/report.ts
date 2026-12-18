import { translate } from "../i18n"
import { scrubString } from "../services/crashReports"
import type { GameState, LogLine, PackEntry, Settings } from "../services/types"
import type { RuntimeInfo } from "../runtime"
import { formatClock } from "./format"

// A copy-paste support bundle. The raw log alone loses the one thing whoever
// reads it needs first — which
// launcher, which pack, which Java, and what the crash classifier already
// concluded. This assembles all of that above a bounded log tail so a player
// can paste ONE block into a chat instead of a screenshot of a wall of text.

/** How many trailing log lines the bundle carries. The store keeps ~2000; a
 *  paste that large is unreadable, and the diagnosis evidence already points at
 *  the lines that matter. The tail is context around them, not the whole run. */
const TAIL_LINES = 300

function diagnosticText(game: GameState) {
  if (game.kind !== "crashed") return []
  const d = game.diagnosis
  const lines = [translate("packDetail", "crashCode", { code: game.exitCode })]
  if (!d) return [...lines, translate("crash", "unrecognized")]
  const message = (field: "title" | "explanation" | "action") => {
    const key = d.id + "." + field
    const text = translate("crash", key)
    return text === key || text === "crash." + key ? d[field] : text
  }
  return [
    ...lines,
    d.kind,
    message("title"),
    message("explanation"),
    message("action"),
    translate("desktopShell", "evidence"),
    ...d.evidence,
  ]
}

export function buildSupportReport(input: {
  runtime: RuntimeInfo | null
  pack: PackEntry | null
  game: GameState
  settings: Settings
  logs: LogLine[]
}): string {
  const { runtime, pack, game, settings, logs } = input

  const ui = (key: string) => translate("desktopShell", key)
  const details = game.details
  const tail = logs.filter((l) => (game.runId ? l.runId === game.runId : !l.runId)).slice(-TAIL_LINES)
  return [
    "Boffmedia · " + ui("report") + " · " + new Date().toISOString(),
    runtime
      ? [runtime.appVersion, runtime.platform, runtime.arch, "Tauri " + runtime.tauri].join(" · ")
      : ui("localMode"),
    pack?.pack.name ?? ui("noPack"),
    ...(details
      ? [
          [details.version, details.minecraft, details.loader ?? "vanilla"].join(" · "),
          "Java " + details.java.split(/[\\/]/).pop() + " · " + details.heap + " MiB",
        ]
      : game.runId
        ? []
        : [
            settings.memoryAuto ? ui("automatic") : settings.memoryMib + " MiB",
            "Java " + (settings.javaPath?.split(/[\\/]/).pop() ?? ui("automatic")),
          ]),
    ...diagnosticText(game),
    "",
    translate("shell", "navLogs") + " (" + tail.length + ")",
    ...tail.map((l) => [formatClock(l.ts), "[" + l.level + "]", l.source, l.text].join(" ")),
  ]
    .map(scrubString)
    .join("\n")
}
