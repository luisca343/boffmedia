"use client";

import { ToolFilterRow } from "@boffmedia/ui";
import { cn } from "@boffmedia/ui/cn";
import { STATUS_META, TONE, type FilterChip, type SchStatus } from "../ui/sch-tokens";

/** Count chips that filter the diff by status. */
export function FilterChips({
  chips,
  active,
  onToggle,
  label,
}: {
  chips: FilterChip[];
  active: SchStatus | null;
  onToggle: (key: SchStatus) => void;
  label: string;
}) {
  return (
    <ToolFilterRow label={label} className="gap-[0.4375rem]">
      {chips.map((c) => {
        const on = active === c.key;
        const dim = active !== null && !on;
        const tone = TONE[STATUS_META[c.key].tone];
        return (
          <button
            key={c.key}
            type="button"
            title={c.label}
            disabled={c.count === 0}
            aria-pressed={on}
            onClick={() => onToggle(c.key)}
            className={cn(
              "flex items-center gap-[0.4375rem] py-[0.3125rem] px-2.5 bg-panel border border-solid text-12 cursor-pointer",
              "transition-[opacity,border-color,background] duration-[140ms] disabled:opacity-[0.32] disabled:cursor-default",
              on ? cn(tone.bd, tone.soft) : "border-line enabled:hover:border-line-2",
              dim && "opacity-[0.42]",
            )}
          >
            <span className={cn("w-[0.4375rem] h-[0.4375rem] shrink-0", tone.dot)} />
            <span className={cn("font-mono text-12 font-bold tabular-nums", tone.fg)}>{c.count}</span>
            <span className={on ? "text-txt" : "text-txt-dim"}>{c.label}</span>
          </button>
        );
      })}
    </ToolFilterRow>
  );
}
