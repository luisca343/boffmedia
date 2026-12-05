"use client";

import { useToolT } from "../../../i18n";
import { ExportBarUI } from "./ExportBarUI";
import { CompatMeter } from "./CompatMeter";
import { selectEnv, useToolStore } from "../../_store/tool.store";
import type { CompatDiff } from "../../../engine/types";
import type { ExportFormat } from "../../../engine/types";

interface ExportBarProps {
  onExport: (format: ExportFormat) => void;
}

/**
 * Readiness = entries that will land resolved on export: `safe` (unchanged),
 * anything with a manual resolution, and renamed / state-changed blocks (they
 * carry an automatic candidate the exporter applies). Mirrors the export
 * resolution map in useToolActions.
 */
function readiness(diff: CompatDiff | undefined, resolutions: Record<string, unknown>) {
  if (!diff) return { resolved: 0, total: 0, blocked: 0 };
  let resolved = 0;
  for (const e of diff.entries) {
    if (e.status === "safe" || resolutions[e.block.id] || e.autoCandidate) resolved++;
  }
  return { resolved, total: diff.entries.length, blocked: diff.entries.length - resolved };
}

export function ExportBar({ onExport }: ExportBarProps) {
  const t = useToolT("tools.schematicCompat");
  const schematic = useToolStore((s) => s.schematic);
  const isExporting = useToolStore((s) => s.isExporting);
  const resolutions = useToolStore((s) => s.resolutions);
  const diff = useToolStore((s) => s.diff);
  const targetGame = useToolStore(selectEnv("target")).game;

  const { resolved, total, blocked } = readiness(diff, resolutions);

  // Unresolved blocks don't stop an export — they're written as-is (same game)
  // or dropped to air (cross-game, see stripForeignBlocks). Both are silent data
  // loss, so confirm rather than let it happen unannounced.
  const handleExport = (fmt: ExportFormat) => {
    if (blocked > 0 && !window.confirm(t("export.blockedWarning", { count: blocked }))) return;
    onExport(fmt);
  };

  return (
    <ExportBarUI
        targetGame={targetGame}
        canExport={!!schematic}
        exporting={isExporting}
        onExport={(fmt) => handleExport(fmt as ExportFormat)}
        meter={diff ? <CompatMeter resolved={resolved} total={total} blocked={blocked} /> : undefined}
    />
  );
}
