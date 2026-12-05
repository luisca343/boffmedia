"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useToolT } from "../../../i18n";
import { Button } from "@boffmedia/ui";
import type { SchGame } from "../ui/sch-tokens";

const FMT_KEYS: Record<SchGame, [string, string][]> = {
  minecraft: [
    ["export.formatSchem2", "schem"],
    ["export.formatSchem3", "schem3"],
    ["export.formatLitematic", "litematic"],
    ["export.formatNbt", "nbt"],
  ],
  hytale: [["export.formatPrefab", "prefab"]],
};

/** Footer: meter · target-game (rule import/export live in the tool bar) format list · export. */
export function ExportBarUI({
  targetGame,
  canExport,
  exporting,
  onExport,
  meter,
}: {
  targetGame: SchGame;
  canExport: boolean;
  exporting: boolean;
  onExport: (format: string) => void;
  meter?: ReactNode;
}) {
  const t = useToolT("tools.schematicCompat");
  const formats = (FMT_KEYS[targetGame] || FMT_KEYS.minecraft).map(([key, val]) => [t(key), val] as [string, string]);
  const [fmt, setFmt] = useState(formats[0][1]);
  useEffect(() => {
    if (!formats.some((f) => f[1] === fmt)) setFmt(formats[0][1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetGame]);

  return (
    <footer className="shrink-0 flex items-center flex-wrap gap-3.5 py-2.5 px-4 bg-base-deep border-t-2 border-line">
      {meter}

      <div className="flex-1" />

      {exporting ? (
        <span className="inline-flex items-center gap-2 font-mono text-11 text-accent-bright">
          <span className="w-[0.8125rem] h-[0.8125rem] rounded-full border-2 border-line-2 border-t-accent animate-spin shrink-0" />
          {t("export.exporting")}
        </span>
      ) : null}

      <select
        value={fmt}
        disabled={exporting}
        onChange={(e) => setFmt(e.target.value)}
        aria-label={t("export.title")}
        className="h-[2.125rem] min-w-[8rem] bg-panel border border-solid border-line px-2 font-mono text-12 text-txt-muted cursor-pointer focus:outline-none focus:border-accent-line"
      >
        {formats.map(([lbl, v]) => (
          <option key={v} value={v}>
            {lbl}
          </option>
        ))}
      </select>

      <Button variant="pri" size="sm" icon="download" disabled={!canExport || exporting} onClick={() => onExport(fmt)}>
        {t("export.exportSchematic")}
      </Button>
    </footer>
  );
}
