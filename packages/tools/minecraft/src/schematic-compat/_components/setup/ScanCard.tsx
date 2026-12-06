"use client";

import { useToolT } from "../../../i18n";
import { cn } from "@boffmedia/ui/cn";
import { Button, CAPTION, Icon, Select, Seg } from "@boffmedia/ui";
import type { SchEnvMode, SchGame, SchRegistry } from "../ui/sch-tokens";

const GAMES_LIST: { id: SchGame; labelKey: string; icon: "cube" | "gamepad" }[] = [
  { id: "minecraft", labelKey: "game.minecraft", icon: "cube" },
  { id: "hytale", labelKey: "game.hytale", icon: "gamepad" },
];

/** Environment capture: game toggle · folder pick or vanilla version · result. */
export function ScanCard({
  role,
  roleLabel,
  game,
  onGame,
  registry,
  scanning = false,
  progress = 0,
  onPick,
  mode = "instance",
  onMode,
  versions,
  version,
  onVersion,
}: {
  role: "source" | "target";
  roleLabel: string;
  game: SchGame;
  onGame: (id: SchGame) => void;
  registry?: SchRegistry | null;
  scanning?: boolean;
  progress?: number;
  onPick: () => void;
  /** "instance" scans a game folder; "vanilla" uses a bundled registry. */
  mode?: SchEnvMode;
  /** Omit to hide the mode toggle entirely (games with no bundled registries). */
  onMode?: (m: SchEnvMode) => void;
  versions?: readonly string[];
  version?: string;
  onVersion?: (v: string) => void;
}) {
  const t = useToolT("tools.schematicCompat");
  const vanilla = mode === "vanilla";
  return (
    <div
      className={cn(
        "flex flex-col gap-2 p-2.5 bg-panel border border-solid transition-[border-color] duration-fast ease-std",
        "border-l-[3px]",
        role === "target" ? "border-l-info" : "border-l-accent",
        registry ? "border-[color-mix(in_srgb,var(--ok)_40%,var(--line))]" : "border-line",
      )}
    >
      {/* top: role + game toggle */}
      <div className="flex items-center gap-2">
        <span className={cn(CAPTION, "flex min-w-0 items-center gap-1.5 text-txt-muted")}>
          <span className={cn("w-1.5 h-1.5 shrink-0", role === "target" ? "bg-info" : "bg-accent")} />
          <span className="truncate">{roleLabel}</span>
        </span>
        <Seg
          size="sm"
          className="ml-auto shrink-0"
          aria-label={t("game.title")}
          value={game}
          onChange={(v) => onGame(v as SchGame)}
          options={GAMES_LIST.map((g) => ({
            value: g.id,
            label: (
              <>
                <Icon name={g.icon} size={12} />
                {t(g.labelKey)}
              </>
            ),
            disabled: scanning,
          }))}
        />
      </div>

      {/* environment source: scan a folder, or pick a bundled vanilla version */}
      {onMode && (
        <Seg
          size="sm"
          className="w-full"
          aria-label={t("setup.vanillaVersion")}
          value={mode}
          onChange={(v) => onMode(v as SchEnvMode)}
          options={(["instance", "vanilla"] as const).map((m) => ({
            value: m,
            label: (
              <>
                <Icon name={m === "vanilla" ? "cube" : "folder"} size={12} />
                {m === "vanilla" ? t("setup.modeVanilla") : t("setup.modeInstance")}
              </>
            ),
            disabled: scanning,
          }))}
        />
      )}

      {/* pick */}
      {vanilla ? (
        <Select
          label={t("setup.vanillaVersion")}
          size="sm"
          value={version ?? ""}
          disabled={scanning}
          onChange={(v) => onVersion?.(v)}
          options={(versions ?? []).map((v) => ({ value: v, label: v }))}
        />
      ) : (
        <Button
          voice="quiet"
          size="sm"
          icon="folder"
          disabled={scanning}
          onClick={onPick}
          className="w-full"
        >
          {scanning ? t("setup.scanningShort") : game === "hytale" ? t("setup.pickHytaleShort") : t("setup.pickInstanceShort")}
        </Button>
      )}

      {scanning && (
        <div className="h-1 bg-line overflow-hidden">
          <div className="h-full bg-accent transition-[width] duration-fast ease-linear" style={{ width: progress + "%" }} />
        </div>
      )}

      {/* result */}
      <div className="flex items-start gap-2 text-12 leading-[1.5] min-h-[1.125rem]">
        <span
          className={cn(
            "w-2 h-2 rounded-full shrink-0 mt-1",
            registry ? "bg-ok shadow-[0_0_0_3px_var(--ok-soft)]" : "bg-line-dim",
          )}
        />
        {registry ? (
          <span className="min-w-0 text-txt-muted">
            {registry.name ? (
              <>
                <b className="text-txt font-semibold">{registry.name}</b> ·{" "}
              </>
            ) : null}
            <code className="font-mono text-11 text-accent-bright">{registry.version}</code>
            {registry.loader ? " · " + registry.loader : ""}
            <br />
            {registry.bundled
              ? t("setup.vanillaRegistry")
              : `${registry.mods} ${t("setup.modsLabel")}`}{" "}
            · {registry.blocks.toLocaleString()} {t("setup.blocksLabel")}
          </span>
        ) : (
          <span className="text-txt-dim">{scanning ? progress + "% · " + t("setup.reading") : t("setup.noEnv")}</span>
        )}
      </div>
    </div>
  );
}
