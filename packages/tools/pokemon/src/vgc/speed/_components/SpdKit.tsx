"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useVgcT } from "../../i18n";
import { cn } from "@boffmedia/ui/cn";
import { CAPTION, Chip, Icon, IconButton, Input, Panel, SearchInput, type IconName, type Tone } from "@boffmedia/ui"
import { DkSprite } from "@boffmedia/ui/datakit";
import { spriteUrl, handleSpriteError } from "../../tracker-core/types";
import type { SpeedTierEntry } from "../../service";
import { Modifiers, hasModifiers } from "../../speedCalc";
import type { Comparison } from "../../speedCalc";

/** Card panel for the speed tools: the kit Panel with this tool's header slots. */
export function SpdPanel({
  title,
  icon,
  aside,
  bodyClassName,
  children,
}: {
  title: React.ReactNode;
  icon?: IconName;
  aside?: React.ReactNode;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Panel
      title={title}
      media={icon ? <Icon name={icon} size={14} className="flex-none text-accent" /> : undefined}
      aside={aside}
      className="min-w-0"
      bodyClassName={cn("p-4", bodyClassName)}
    >
      {children}
    </Panel>
  );
}

/** Datakit-styled text/number input (cut corner, mono for numbers). */
export function SpdInput({
  value,
  onChange,
  placeholder,
  type = "text",
  icon,
  onClear,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: "text" | "number";
  icon?: IconName;
  onClear?: () => void;
  className?: string;
}) {
  const t = useVgcT("speed");
  return (
    // The kit Input is the box; icon and clear button overlay it the way
    // SearchInput does, so the compound keeps the chassis (cut, stroke, focus)
    // without re-declaring it here.
    <div className={cn("relative inline-flex min-w-0", className)}>
      {icon && (
        <Icon name={icon} size={15} className="pointer-events-none absolute left-[0.625rem] top-1/2 -translate-y-1/2 text-txt-dim" />
      )}
      <Input
        size="sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        type={type}
        min={type === "number" ? 1 : undefined}
        max={type === "number" ? 999 : undefined}
        className={cn(
          type === "number" ? "font-mono tabular-nums" : "font-body",
          icon && "pl-8",
          onClear && "pr-8",
        )}
      />
      {onClear && value && (
        <button
          type="button"
          aria-label={t("clearInput")}
          onClick={onClear}
          className="focus-ring absolute right-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center text-txt-dim transition-colors duration-fast ease-std hover:text-txt"
        >
          <Icon name="x" size={14} />
        </button>
      )}
    </div>
  );
}

/** Pokémon search box with a live results dropdown; calls onSelect with the entry. */
export function SpdMonSearch({
  speedTiers,
  selectedName,
  onSelect,
  onClear,
  placeholder,
  loading,
}: {
  speedTiers: SpeedTierEntry[];
  selectedName: string;
  onSelect: (entry: SpeedTierEntry) => void;
  onClear: () => void;
  placeholder: string;
  loading?: boolean;
}) {
  const t = useVgcT("speedTiers");
  const [query, setQuery] = useState(selectedName);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => setQuery(selectedName), [selectedName]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || query === selectedName) return [];
    return speedTiers.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 8);
  }, [speedTiers, query, selectedName]);

  return (
    <div className="relative" ref={boxRef}>
      <SearchInput
        size="sm"
        value={query}
        onChange={(v) => {
          setQuery(v);
          setOpen(true);
          if (!v) onClear();
        }}
        placeholder={placeholder}
        className="w-full"
      />
      {open && results.length > 0 && (
        <div className="absolute z-dropdown mt-1 w-full border border-solid border-line-2 bg-base shadow-xl">
          {loading ? (
            <div className="px-3 py-2 font-mono text-12 text-txt-dim">{t("loading")}</div>
          ) : (
            results.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  onSelect(p);
                  setQuery(p.name);
                  setOpen(false);
                }}
                className="focus-inset flex w-full items-center gap-2 border-0 bg-transparent px-3 py-2 text-left transition-colors duration-fast ease-std hover:bg-panel-2"
              >
                <DkSprite src={spriteUrl(p.name)} alt={p.name} size={24} onError={handleSpriteError} />
                <span className="text-13 text-txt">{p.name}</span>
                <span className="ml-auto font-mono text-11 text-txt-dim">{p.baseSpeed}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const BOOST_STEPS = [-2, -1, 1, 2, 3] as const;

/** One pressed-or-not modifier: a 32px Chip, its long name as tooltip and screen-reader text. */
function ModChip({
  selected,
  tone,
  title,
  onClick,
  children,
}: {
  selected: boolean;
  tone?: Tone;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <span title={title} className="inline-flex">
      <Chip selected={selected} tone={tone} onClick={onClick}>
        {children}
        <span className="sr-only">{title}</span>
      </Chip>
    </span>
  );
}

/** Speed modifier row: stat-stage steps + Tailwind/Scarf/Paralysis flags + clear. */
export function SpdModifiers({ modifiers, onChange }: { modifiers: Modifiers; onChange: (m: Modifiers) => void }) {
  const t = useVgcT("speed.modifiers");
  const toggleBoost = (n: number) => onChange({ ...modifiers, boost: modifiers.boost === n ? 0 : n });
  const toggleFlag = (key: "tailwind" | "scarf" | "paralysis") => onChange({ ...modifiers, [key]: !modifiers[key] });
  const active = hasModifiers(modifiers);

  const flag = (key: "tailwind" | "scarf" | "paralysis", label: string, title: string, tone?: Tone) => (
    <ModChip selected={modifiers[key]} tone={tone} title={title} onClick={() => toggleFlag(key)}>
      {label}
    </ModChip>
  );

  return (
    <div className="flex flex-wrap items-center gap-2 border border-solid border-line bg-base-2 px-2.5 py-2">
      <span className={cn(CAPTION, "text-txt-dim")}>{t("title")}</span>
      <div className="flex flex-wrap items-center gap-1">
        {BOOST_STEPS.map((n) => (
          <ModChip key={n} selected={modifiers.boost === n} tone={n > 0 ? "ok" : "bad"} title={t("boostTitle", { n })} onClick={() => toggleBoost(n)}>
            {n > 0 ? `+${n}` : n}
          </ModChip>
        ))}
      </div>
      <span aria-hidden="true" className="hidden h-4 w-px bg-line-2 sm:block" />
      <div className="flex flex-wrap items-center gap-1">
        {flag("tailwind", t("tailwindShort"), t("tailwind"), "info")}
        {flag("scarf", t("scarfShort"), t("scarf"))}
        {flag("paralysis", t("paralysisShort"), t("paralysis"), "warn")}
      </div>
      {active && (
        <IconButton
          name="x"
          size="sm"
          voice="quiet"
          variant="ghost"
          aria-label={t("clear")}
          onClick={() => onChange({ boost: 0, tailwind: false, scarf: false, paralysis: false })}
          className="ml-auto hover:text-bad"
        />
      )}
    </div>
  );
}

// ── Zone (faster / tie / slower) presentation helpers ────────────────────────
export const ZONE_TEXT: Record<Comparison, string> = {
  faster: "text-bad",
  tie: "text-warn",
  slower: "text-ok",
};

export const ZONE_LEFT: Record<Comparison, string> = {
  faster: "border-l-bad",
  tie: "border-l-warn",
  slower: "border-l-ok",
};

export const ZONE_CHIP: Record<Comparison, string> = {
  faster: "border-bad/40 bg-bad/10 text-bad",
  tie: "border-warn/40 bg-warn/10 text-warn",
  slower: "border-ok/40 bg-ok/10 text-ok",
};

export const ZONE_MARK: Record<Comparison, string> = { faster: "▲", tie: "=", slower: "▼" };
