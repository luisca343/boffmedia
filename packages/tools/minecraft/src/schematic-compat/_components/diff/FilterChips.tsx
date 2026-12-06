"use client";

import { Chip, ToolFilterRow } from "@boffmedia/ui";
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
        const toneName = STATUS_META[c.key].tone;
        const tone = TONE[toneName];
        return (
          <Chip
            key={c.key}
            selected={on}
            tone={toneName === "ok" || toneName === "warn" || toneName === "bad" ? toneName : "accent"}
            // A chip with nothing behind it is a plain label, not a control: Chip
            // has no `disabled`, and a click on an empty filter would hide everything.
            onClick={c.count === 0 ? undefined : () => onToggle(c.key)}
            className={cn(c.count === 0 && "opacity-disabled", dim && "opacity-60")}
          >
            <span className={cn("size-[0.4375rem] shrink-0", tone.dot)} />
            <span className={cn("tabular-nums", tone.fg)}>{c.count}</span>
            <span>{c.label}</span>
          </Chip>
        );
      })}
    </ToolFilterRow>
  );
}
