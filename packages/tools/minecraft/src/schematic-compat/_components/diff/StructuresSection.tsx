"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { useToolT } from "../../../i18n";
import { cn } from "@boffmedia/ui/cn";
import { Badge, CAPTION_11, CARD_HIT, Icon, type Tone } from "@boffmedia/ui";
import { useToolStore } from "../../_store/tool.store";
import { structureSupport } from "../../../engine/loader/littletiles-support";
import type { LittleTilesStructure } from "../../../engine/types";

interface TypeGroup {
  type: string;
  /** Indexes into the store's `littleTileStructures`, in document order. */
  indexes: number[];
  instances: LittleTilesStructure[];
}

type Verdict = "converts" | "flattens-warn" | "flattens-bad";

/** An orphan instance always flattens, whatever its type's table verdict says. */
function verdictOf(type: string): Verdict {
  if (type === "unknown") return "flattens-bad";
  const support = structureSupport(type);
  if (support === "behavior") return "converts";
  return support === "flatten-unsupported" ? "flattens-warn" : "flattens-bad";
}

const BADGE_TONE: Record<Verdict, Tone> = {
  converts: "ok",
  "flattens-warn": "warn",
  "flattens-bad": "bad",
};

/**
 * LittleTiles structure instances of the loaded document, grouped by type.
 * Selecting a row highlights its geometry in the 3D preview (all instances via
 * the type row, one via an expanded instance row) — mutually exclusive with
 * block selection, which the viewer slice enforces.
 */
function TypeRow({
  type,
  allSelected,
  isExpanded,
  onToggle,
  onExpand,
  expandLabel,
  badge,
  countLabel,
}: {
  type: string;
  allSelected: boolean;
  isExpanded: boolean;
  onToggle: () => void;
  onExpand: () => void;
  expandLabel: string;
  badge: ReactNode;
  countLabel: string;
}) {
  const titleId = useId();
  return (
    <div
      className={cn(
        "relative isolate flex items-center gap-2 p-2.5 border border-solid transition-[background,border-color] duration-fast ease-std",
        allSelected
          ? "border-accent bg-accent-soft shadow-[inset_0_0_0_1px_var(--accent-line)]"
          : "border-line bg-panel hover:bg-panel-2",
      )}
    >
      <button type="button" className={CARD_HIT} aria-labelledby={titleId} aria-pressed={allSelected} onClick={onToggle} />
      <button
        type="button"
        aria-label={expandLabel}
        aria-expanded={isExpanded}
        onClick={onExpand}
        className="relative z-local-2 shrink-0 grid place-items-center size-6 border-0 bg-transparent cursor-pointer text-txt-dim hover:text-txt focus-ring"
      >
        <Icon name={isExpanded ? "chevronDown" : "chevronRight"} size={14} />
      </button>
      <span id={titleId} className="font-mono text-12 text-txt truncate">{type}</span>
      <span className="font-mono text-11 text-txt-dim">{countLabel}</span>
      <span className="flex-1" />
      {badge}
    </div>
  );
}

function InstanceRow({
  label,
  tiles,
  selected,
  onToggle,
}: {
  label: string;
  tiles: string;
  selected: boolean;
  onToggle: () => void;
}) {
  const titleId = useId();
  return (
    <div
      className={cn(
        "relative isolate flex items-center gap-2 py-1.5 pl-[2.375rem] pr-2.5 transition-[background] duration-fast ease-std",
        selected
          ? "bg-accent-soft text-accent-bright shadow-[inset_0_0_0_1px_var(--accent-line)]"
          : "text-txt-muted hover:bg-panel-2",
      )}
    >
      <button type="button" className={CARD_HIT} aria-labelledby={titleId} aria-pressed={selected} onClick={onToggle} />
      <span id={titleId} className="font-mono text-11 truncate">{label}</span>
      <span className="flex-1" />
      <span className="font-mono text-11 text-txt-dim">{tiles}</span>
    </div>
  );
}

export function StructuresSection() {
  const t = useToolT("tools.schematicCompat.structures");
  const structures = useToolStore((s) => s.littleTileStructures);
  const selectedIdx = useToolStore((s) => s.selectedStructureIdx);
  const setSelectedIdx = useToolStore((s) => s.setSelectedStructureIdx);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const groups = useMemo(() => {
    const byType = new Map<string, TypeGroup>();
    structures.forEach((s, i) => {
      const g = byType.get(s.type) ?? { type: s.type, indexes: [], instances: [] };
      g.indexes.push(i);
      g.instances.push(s);
      byType.set(s.type, g);
    });
    return [...byType.values()];
  }, [structures]);

  if (structures.length === 0) return null;

  const selected = new Set(selectedIdx ?? []);

  const toggleType = (g: TypeGroup) => {
    const allSelected = g.indexes.every((i) => selected.has(i));
    const next = allSelected
      ? (selectedIdx ?? []).filter((i) => !g.indexes.includes(i))
      : [...new Set([...(selectedIdx ?? []), ...g.indexes])];
    setSelectedIdx(next.length > 0 ? next : null);
  };

  const toggleInstance = (idx: number) => {
    const next = selected.has(idx)
      ? (selectedIdx ?? []).filter((i) => i !== idx)
      : [...(selectedIdx ?? []), idx];
    setSelectedIdx(next.length > 0 ? next : null);
  };

  const badgeFor = (verdict: Verdict) => (
    <span
      title={
        verdict === "flattens-warn"
          ? t("flattensUnsupportedHint")
          : verdict === "flattens-bad"
            ? t("flattensUnknownHint")
            : undefined
      }
      className="shrink-0"
    >
      <Badge tone={BADGE_TONE[verdict]}>{verdict === "converts" ? t("badgeConverts") : t("badgeFlattens")}</Badge>
    </span>
  );

  return (
    <section className="flex flex-col gap-[0.4375rem]">
      <div className={cn(CAPTION_11, "flex items-center gap-2 text-txt-muted")}>
        {t("header")}
        <span className="grid place-items-center min-w-[1.125rem] h-4 px-1 bg-panel-2 text-txt-dim font-semibold">
          {structures.length}
        </span>
      </div>
      <div className="flex flex-col gap-[0.5rem]">
        {groups.map((g) => {
          const verdict = verdictOf(g.type);
          const allSelected = g.indexes.every((i) => selected.has(i));
          const isExpanded = !!expanded[g.type];
          return (
            <div key={g.type} className="min-w-0">
              <TypeRow
                type={g.type}
                allSelected={allSelected}
                isExpanded={isExpanded}
                onToggle={() => toggleType(g)}
                onExpand={() => setExpanded((m) => ({ ...m, [g.type]: !m[g.type] }))}
                expandLabel={isExpanded ? t("collapse") : t("expand")}
                badge={badgeFor(verdict)}
                countLabel={t("instances", { count: g.instances.length })}
              />
              {isExpanded ? (
                <div className="flex flex-col border border-t-0 border-solid border-line">
                  {g.indexes.map((idx, k) => {
                    const s = g.instances[k];
                    const isSel = selected.has(idx);
                    const label = s.name ?? `${s.mainPos.x}, ${s.mainPos.y}, ${s.mainPos.z}`;
                    return (
                      <InstanceRow
                        key={idx}
                        label={label}
                        tiles={t("tiles", { count: s.tileCount })}
                        selected={isSel}
                        onToggle={() => toggleInstance(idx)}
                      />
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
