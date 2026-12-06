"use client";

import { Chip, type Tone } from "@boffmedia/ui";

export interface SpeedFlagChip {
  key: string;
  label: string;
  title?: string;
  active: boolean;
  /** Status tone of the pressed chip (default accent). */
  tone?: Tone;
}

interface Props {
  chips: SpeedFlagChip[];
  onToggle: (key: string) => void;
  className?: string;
}

/** A row of pressed-or-not flags (Tailwind, Trick Room, scarf): one Chip each, 32px tall. */
export function SpeedFlagChips({ chips, onToggle, className }: Props) {
  if (chips.length === 0) return null;

  return (
    <div className={className ?? "flex flex-wrap items-center gap-1.5"}>
      {chips.map(({ key, label, title, active, tone }) => (
        <span key={key} title={title} className="inline-flex">
          <Chip selected={active} tone={tone} onClick={() => onToggle(key)}>
            {label}
            {title && title !== label && <span className="sr-only">{title}</span>}
          </Chip>
        </span>
      ))}
    </div>
  );
}
