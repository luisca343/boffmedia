"use client";

/**
 * Teambuilder kit — the presentational pieces the builder screens share.
 *
 * Built on the same vocabulary as `bx-kit` (cut geometry, token colours, the
 * three faces) and on the same helpers (`tyColor`, `spriteUrl`), but kept
 * apart from it: the HUD kit's `BxSlot` is one `<button>`, and a builder slot
 * needs its own actions BESIDE the selectable area — a button inside a button
 * is invalid HTML and unreachable by keyboard. `TbSlotRow` is that variant.
 */

import * as React from "react";
import { calcStat } from "@boffmedia/battle-core";
import { CAPTION, Chip, cn, Icon, Input, type InputProps } from "@boffmedia/ui";
import { DkSprite } from "@boffmedia/ui/datakit";
import { itemIconStyle, spriteUrl, handleSpriteError } from "@boffmedia/tools-pokemon";

export { itemIconStyle } from "@boffmedia/tools-pokemon";

import { BSIM_FOCUS, BSIM_FOCUS_CUT, BsimChip, BsimKicker, type BsimChipTone } from "../components/bsim-kit";
import { BxCat, useBxLabels } from "../components/bx-kit";
import { tyColor } from "../lib/bx-helpers";
import type { TbSyncState } from "./useTeamDraft";

/* ── Helpers ─────────────────────────────────────────────────────────────── */

export const speciesSprite = (name: string) => spriteUrl(name);

/**
 * The item icon out of Showdown's sprite sheet, as inline style. `null` when
 * the dex does not know the item, so the caller falls back to text.
 */
/**
 * The "pop" a chip does when its value lands: scale 0.96 → 1 over 140 ms.
 * A transition rather than a keyframe so it needs nothing from the host's CSS;
 * `motion-reduce:transition-none` turns it into a plain swap.
 */
export function usePop(dep: unknown): string {
  const [popping, setPopping] = React.useState(false);
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (dep == null || dep === "") return;
    setPopping(true);
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setPopping(false)));
    return () => cancelAnimationFrame(raf);
  }, [dep]);
  return cn("transition-transform duration-fast motion-reduce:transition-none", popping ? "scale-[0.96]" : "scale-100");
}

/* ── Labels ──────────────────────────────────────────────────────────────── */

/**
 * Mono kicker: the small uppercase label above a control or a column.
 *
 * An alias rather than a second definition — it drifted to 0.12em tracking
 * while the hub's label sat at 0.14em and the section kicker at 0.1em, and the
 * three met on the team editor. The builder keeps the name; the recipe is the
 * tool's one kicker.
 */
export const TbKicker = BsimKicker;

/* ── Validity chip ───────────────────────────────────────────────────────── */

export type TbValidity = "ok" | "bad" | "neutral" | "checking";

const VALIDITY_TONE: Record<TbValidity, BsimChipTone> = {
  ok: "ok",
  bad: "bad",
  neutral: "neutral",
  // "Still checking" is a neutral chip whose dot pulses (TbValidityChip passes `pulse`).
  checking: "neutral",
};

/**
 * The team's legality, as a pill. A thin wrapper over the tool's one chip so
 * the builder, the lobby and the PvP queue draw the SAME object — they used to
 * draw three, at two heights and two corner radii, one screen apart.
 */
export function TbValidityChip({
  state,
  children,
  onClick,
  className,
  title,
  size = "sm",
}: {
  state: TbValidity;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  title?: string;
  size?: "xs" | "sm" | "md";
}) {
  return (
    <BsimChip tone={VALIDITY_TONE[state]} size={size} pulse={state === "checking"} onClick={onClick} title={title} className={className}>
      {children}
    </BsimChip>
  );
}

/* ── Sync chip ───────────────────────────────────────────────────────────── */

const SYNC_TONE: Record<TbSyncState, BsimChipTone> = {
  synced: "ok",
  syncing: "neutral",
  queued: "warn",
  // The teambuilder cannot currently REACH these three: it flushes one team at
  // a time and reads the result, so it never sees the queue's own retry ladder
  // and has nothing to merge. They are listed because the map is exhaustive
  // over the shared vocabulary (T5) -- which is what turned this file's rename
  // into a compile error rather than a silent fall-through -- and because a
  // tone that only appears when something is wrong should be decided calmly,
  // not in the commit that first makes it reachable.
  retrying: "warn",
  stuck: "bad",
  conflict: "warn",
  rejected: "bad",
  "local-only": "neutral",
};

/**
 * `undefined` leaves `BsimChip`'s pulsing dot in place, which is the right
 * glyph for "still working"; every settled state gets a real icon instead.
 */
const SYNC_ICON: Record<TbSyncState, "check" | "clock" | "alert" | "database" | undefined> = {
  synced: "check",
  syncing: undefined,
  queued: "clock",
  retrying: "clock",
  stuck: "alert",
  conflict: "alert",
  rejected: "alert",
  "local-only": "database",
};

/**
 * Where the team's work currently IS — on this device, in the queue, or on the
 * account. It replaced a Guardar button, so it carries the weight that button
 * used to: if it says the wrong thing, a player loses a team believing it was
 * safe. Every state it can show is something the store or the outbox reported.
 *
 * Same object as `TbValidityChip` on purpose: the two sit side by side in the
 * editor header, and two pill shapes there would read as two kinds of fact.
 */
export function TbSyncChip({
  state,
  children,
  title,
  className,
}: {
  state: TbSyncState;
  children: React.ReactNode;
  title?: string;
  className?: string;
}) {
  return (
    <BsimChip
      tone={SYNC_TONE[state]}
      icon={SYNC_ICON[state]}
      pulse={state === "syncing"}
      title={title}
      className={className}
    >
      <span aria-live="polite">{children}</span>
    </BsimChip>
  );
}

/* ── Sprites ─────────────────────────────────────────────────────────────── */

/** A team-card thumbnail: the sprite, or a dashed square for an empty slot. */
export function TbSpriteThumb({ name, size = 40, className }: { name?: string; size?: number; className?: string }) {
  if (!name) {
    return (
      <span
        aria-hidden
        style={{ width: size, height: size }}
        className={cn("inline-grid flex-none place-items-center border border-dashed border-line-2 bg-base", className)}
      >
        <i className="h-1 w-1 bg-line-2" />
      </span>
    );
  }
  return <DkSprite src={speciesSprite(name)} alt={name} size={size} onError={handleSpriteError} className={className} />;
}

/* ── Type tag (slot rows, set panel, coverage table) ─────────────────────── */

/** `#rrggbb` -> relative luminance, or null for a CSS-variable fallback. */
function hexLuminance(hex: string): number | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The label colour that reads best on a type's solid fill: white or near-black,
 * whichever contrasts more. Every type reaches 4.5:1 with one of the two (the
 * dull hues, Dark / Ghost / Steel / Normal / Rock, included), which a fixed
 * accent ink does not: it left Dark at 2.9:1.
 */
export function tbTypeInk(colour: string): string {
  const l = hexLuminance(colour);
  if (l === null) return "#ffffff";
  const inkL = hexLuminance("#0b0d12") ?? 0;
  const withWhite = 1.05 / (l + 0.05);
  const withInk = (l + 0.05) / (inkL + 0.05);
  return withWhite >= withInk ? "#ffffff" : "#0b0d12";
}

/**
 * A type label: the type colour as a solid fill with a legible label. No dot (a
 * dot means "live" in this design system) and no tint, so it reads the same on
 * the resting and the selected (orange-tinted) slot row.
 */
export function TbTypeTag({ type, small = false, className }: { type: string; small?: boolean; className?: string }) {
  const L = useBxLabels();
  const colour = tyColor(type);
  return (
    <span
      style={{ background: colour, color: tbTypeInk(colour) }}
      className={cn(CAPTION, "cut-tag chamfer-4 inline-flex flex-none items-center whitespace-nowrap", small ? "px-1.5 py-[3px]" : "px-2 py-1", className)}
    >
      {L.type(type)}
    </span>
  );
}

export function TbTypeTagRow({ types, small = false }: { types: string[]; small?: boolean }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {types.map((ty) => (
        <TbTypeTag key={ty} type={ty} small={small} />
      ))}
    </span>
  );
}

/* ── Type chip (tera picker, filter chips) ───────────────────────────────── */

export function TbTypeChip({
  type,
  label,
  selected,
  small = false,
  onClick,
  "aria-label": ariaLabel,
  className,
}: {
  type: string;
  label: string;
  selected?: boolean;
  small?: boolean;
  onClick?: () => void;
  "aria-label"?: string;
  className?: string;
}) {
  const isSel = selected ?? false;
  const colour = tyColor(type);
  // The type colour is game identity, not a tone: it re-points the accent
  // family on a wrapper, so the chip's bar, label and fill follow it.
  const scope = {
    ["--accent" as string]: colour,
    ["--accent-fg" as string]: colour,
    ["--accent-tint" as string]: `color-mix(in srgb, ${colour} 14%, transparent)`,
    ["--tyc" as string]: colour,
  } as React.CSSProperties;
  const text = ariaLabel ? (
    <>
      <span aria-hidden>{label}</span>
      <span className="sr-only">{ariaLabel}</span>
    </>
  ) : (
    label
  );
  if (onClick) {
    return (
      <span style={scope} className="contents">
        <Chip selected={isSel} size="sm" onClick={onClick} className={cn(!isSel && "text-[var(--tyc)]", className)}>
          {text}
        </Chip>
      </span>
    );
  }
  // A static label (a coverage-table cell) is the solid type tag, not a control.
  return <TbTypeTag type={type} small={small} className={className} />;
}

/* ── Meters and bars ─────────────────────────────────────────────────────── */

/** The EV budget: spent over allowed, red past the limit. */
export function TbMeter({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = Math.min(100, (value / max) * 100);
  const over = value > max;
  return (
    <span
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn("block h-[0.375rem] w-full overflow-hidden border border-solid border-line bg-base", className)}
    >
      <i
        className={cn("block h-full transition-[width,background] duration-fast", over ? "bg-bad" : pct === 100 ? "bg-ok" : "bg-accent")}
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}

/** A base-stat bar, coloured by band the way every dex does it. */
export function TbStatBar({ value, max = 255, className }: { value: number; max?: number; className?: string }) {
  const pct = Math.max(2, Math.min(100, (value / max) * 100));
  const tone = value >= 120 ? "bg-ok" : value >= 90 ? "bg-info" : value >= 60 ? "bg-warn" : "bg-bad";
  return (
    <span aria-hidden className={cn("block h-[0.375rem] w-full overflow-hidden border border-solid border-line bg-base", className)}>
      <i className={cn("block h-full", tone)} style={{ width: `${pct}%` }} />
    </span>
  );
}

/* ── Segmented choice (abilities, gender) ────────────────────────────────── */

export interface TbSegOption {
  value: string;
  label: React.ReactNode;
  sub?: React.ReactNode;
}

/**
 * A one-of-N choice as a WRAPPING group of `Chip`s. Not a `Seg`: a `Seg` never
 * wraps, so three long ability names overflowed the 280px column and scrolled
 * sideways. The selected option is the filled chip (`aria-pressed` comes from
 * `Chip`).
 */
export function TbSegChoice({
  options,
  value,
  onChange,
  "aria-label": ariaLabel,
  className,
}: {
  options: TbSegOption[];
  value: string;
  onChange: (value: string) => void;
  "aria-label": string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className={cn("flex flex-wrap gap-1.5", className)}>
      {options.map((o) => (
        <Chip key={o.value} selected={o.value === value} size="sm" onClick={() => onChange(o.value)}>
          {o.sub ? (
            <>
              <span className="truncate">{o.label}</span>
              <small className="font-mono text-10 font-semibold tracking-caps opacity-70">{o.sub}</small>
            </>
          ) : (
            o.label
          )}
        </Chip>
      ))}
    </div>
  );
}

/* ── Number input ────────────────────────────────────────────────────────── */

export const TbNumInput = React.forwardRef<HTMLInputElement, InputProps>(function TbNumInput({ className, ...props }, ref) {
  return (
    <Input
      ref={ref}
      type="number"
      inputMode="numeric"
      size="sm"
      className={cn("w-[4rem] px-2 text-right font-mono text-13 tabular-nums", className)}
      {...props}
    />
  );
});

/* ── Move row (BxKey-lite) ───────────────────────────────────────────────── */

export interface TbMoveInfo {
  name: string;
  type: string;
  /** `phys` | `spec` | `status` — the HUD kit's category keys. */
  cat: string;
  power: number;
  accuracy: number | true;
  pp: number;
}

/**
 * The builder's move row: the battle HUD's `BxKey` at rest — type stripe,
 * name, type + category, power / accuracy / PP — with the hotkey slot reused
 * for the move number. Empty rows are the dashed "add" shape.
 */
export function TbMoveRow({
  index,
  move,
  label,
  onClick,
  onClear,
  clearLabel,
  figures,
  selected,
  popKey,
  illegal,
  illegalLabel,
}: {
  index: number;
  move: TbMoveInfo | null;
  /** The empty-row label and the button's accessible name. */
  label: string;
  onClick: () => void;
  onClear?: () => void;
  clearLabel?: string;
  /** Power / accuracy / PP as already-formatted strings. */
  figures?: { power: string; accuracy: string; pp: string };
  selected?: boolean;
  popKey?: unknown;
  /** This move is not legal here. Marked, never blocked — see `Picker`'s header. */
  illegal?: boolean;
  /** The word for `illegal`, from the catalog (this kit takes no translator). */
  illegalLabel?: string;
}) {
  const pop = usePop(popKey);
  // `move.name` is the English name the set stores; only what is PRINTED moves.
  const L = useBxLabels();
  if (!move) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={cn(
          CAPTION,
          "cut-tag cut-tag-edge chamfer-8 [--cut-line:var(--line)] flex min-h-[3.375rem] w-full items-center gap-[0.5625rem] border border-dashed border-line bg-panel px-[0.625rem] py-2 text-left text-txt-dim transition-[border-color,color] duration-fast hover:border-accent-line hover:[--cut-line:var(--accent-line)] hover:text-txt focus-edge",
          BSIM_FOCUS_CUT,
        )}
      >
        <kbd className="grid h-[1.125rem] min-w-[1.125rem] flex-none place-items-center border border-solid border-line-2 bg-base px-1 font-mono text-10 font-semibold not-italic leading-none text-txt-muted">
          {index + 1}
        </kbd>
        <Icon name="plus" size={14} />
        <span>{label}</span>
      </button>
    );
  }
  return (
    <div className={cn("relative flex w-full min-w-0 items-stretch", pop)}>
      <button
        type="button"
        onClick={onClick}
        aria-label={`${label}: ${L.move(move.name)}`}
        style={{ ["--tyc" as string]: tyColor(move.type) } as React.CSSProperties}
        className={cn(
          "cut-tag cut-tag-edge chamfer-8 [--cut-line:var(--line)] flex min-h-[3.375rem] w-full min-w-0 items-center gap-[0.5625rem] border border-solid border-line border-l-[3px] border-l-[var(--tyc)] bg-panel py-2 pl-[0.625rem] text-left transition-[background,border-color,transform] duration-fast hover:border-[color-mix(in_srgb,var(--tyc)_55%,var(--line))] hover:[--cut-line:color-mix(in_srgb,var(--tyc)_55%,var(--line))] hover:bg-panel-2 focus-edge",
          onClear ? "pr-10" : "pr-[0.625rem]",
          selected && "border-accent [--cut-line:var(--accent)]",
          BSIM_FOCUS_CUT,
        )}
      >
        <kbd className="grid h-[1.125rem] min-w-[1.125rem] flex-none place-items-center border border-solid border-line-2 bg-base px-1 font-mono text-10 font-semibold not-italic leading-none text-txt-muted">
          {index + 1}
        </kbd>
        <span className="grid min-w-0 flex-1 gap-[0.3125rem]">
          <span className="truncate font-display text-13 font-bold uppercase leading-[1.05] tracking-text text-txt">{L.move(move.name)}</span>
          <span className="flex flex-wrap items-center gap-[0.4375rem]">
            <TbTypeTag type={move.type} small />
            <BxCat cat={move.cat} />
            {illegal && illegalLabel && (
              <b className={cn(CAPTION, "cut cut-edge-slant slant-4 flex-none border border-solid border-[color-mix(in_srgb,var(--bad)_45%,transparent)] bg-bad-soft px-1 py-[3px] font-bold text-bad")}>
                {illegalLabel}
              </b>
            )}
          </span>
        </span>
        {figures && (
          <span className="grid flex-none justify-items-end gap-[3px] font-mono text-10/none font-semibold text-txt-dim">
            <span>{figures.power}</span>
            <span>{figures.accuracy}</span>
            <span>{figures.pp}</span>
          </span>
        )}
      </button>
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label={clearLabel}
          className={cn(
            "absolute right-1 top-1/2 grid size-control-sm -translate-y-1/2 place-items-center border-0 bg-transparent text-txt-dim transition-colors duration-fast hover:text-bad",
            BSIM_FOCUS,
          )}
        >
          <Icon name="x" size={14} />
        </button>
      )}
    </div>
  );
}

/* ── Slot rail row ───────────────────────────────────────────────────────── */

export interface TbSlotMon {
  name: string;
  types: string[];
  item?: string;
}

/**
 * One rail row: order · sprite · name · types · item, with a selected state.
 * Structurally a `div` holding the selectable `button` — see the header for
 * why not `BxSlot`.
 *
 * The row has ONE child and no per-state extras on purpose: the rail is a list
 * the eye tracks down, so selecting a row must not change its height. Controls
 * that belong to the selected slot live outside the rail.
 */
export function TbSlotRow({
  order,
  mon,
  selected = false,
  onSelect,
  addLabel,
  "aria-label": ariaLabel,
  flag,
  className,
}: {
  order: number;
  mon: TbSlotMon | null;
  selected?: boolean;
  onSelect: () => void;
  addLabel: string;
  "aria-label": string;
  /** A problem marker (validity) drawn on the row's left edge. */
  flag?: boolean;
  className?: string;
}) {
  const L = useBxLabels();
  const shape = cn(
    "cut-tag cut-tag-edge chamfer-8 relative flex w-full min-w-0 items-center gap-[0.625rem] border border-solid px-[0.625rem] py-2 text-left transition-[border-color,background] duration-fast",
    selected
      ? "border-accent [--cut-line:var(--accent)] bg-accent-soft"
      : "border-line [--cut-line:var(--line)] bg-panel hover:border-accent-line hover:[--cut-line:var(--accent-line)] hover:bg-panel-2",
    BSIM_FOCUS_CUT,
  );
  return (
    <div className={cn("grid gap-[0.375rem]", className)}>
      {mon ? (
        <button type="button" onClick={onSelect} aria-pressed={selected} aria-label={ariaLabel} className={cn(shape, "min-h-[3.625rem]")}>
          {flag && <i aria-hidden className="absolute bottom-[0.375rem] left-0 top-[0.375rem] w-[3px] bg-bad" />}
          <b className="flex-none font-mono text-11/none font-extrabold text-accent-bright">{order}</b>
          <DkSprite src={speciesSprite(mon.name)} alt="" size={40} onError={handleSpriteError} />
          <span className="grid min-w-0 flex-1 gap-[3px]">
            <b className="truncate font-display text-13/none font-bold uppercase tracking-text text-txt">{mon.name}</b>
            <TbTypeTagRow types={mon.types} small />
            {mon.item && <small className="truncate font-mono text-10 leading-[1.2] text-txt-dim">{L.item(mon.item)}</small>}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          aria-label={ariaLabel}
          className={cn(
            shape,
            CAPTION,
            "min-h-[3.625rem] justify-center border-dashed",
            selected ? "text-txt" : "text-txt-dim hover:text-txt",
          )}
        >
          <b className="absolute left-[0.625rem] top-1/2 -translate-y-1/2 font-mono text-11/none font-extrabold text-txt-dim">{order}</b>
          <Icon name="plus" size={15} />
          <span>{addLabel}</span>
        </button>
      )}
    </div>
  );
}

/** The ≤900px rail: one chip per slot, sprite over a short name. */
export function TbSlotChip({
  order,
  name,
  selected = false,
  onSelect,
  "aria-label": ariaLabel,
  flag,
  compact = false,
}: {
  order: number;
  name?: string;
  selected?: boolean;
  onSelect: () => void;
  "aria-label": string;
  flag?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={ariaLabel}
      className={cn(
        "cut-tag cut-tag-edge chamfer-8 relative grid min-w-0 place-items-center gap-[2px] border border-solid px-1 transition-[border-color,background] duration-fast focus-edge",
        compact ? "h-[3.375rem]" : "h-[4rem]",
        name ? "" : "border-dashed",
        selected
          ? "border-accent [--cut-line:var(--accent)] bg-accent-soft"
          : "border-line [--cut-line:var(--line)] bg-panel hover:border-accent-line hover:[--cut-line:var(--accent-line)]",
        BSIM_FOCUS_CUT,
      )}
    >
      {flag && <i aria-hidden className="absolute left-1 top-1 h-[0.375rem] w-[0.375rem] bg-bad" />}
      <b className="absolute right-[0.3125rem] top-[3px] font-mono text-10/none font-extrabold text-txt-dim">{order}</b>
      {name ? (
        <DkSprite src={speciesSprite(name)} alt="" size={compact ? 32 : 36} onError={handleSpriteError} />
      ) : (
        <Icon name="plus" size={16} className="text-txt-dim" />
      )}
      {!compact && (
        <span className={cn(CAPTION, "w-full truncate text-center text-txt-muted")}>
          {name ?? "—"}
        </span>
      )}
    </button>
  );
}

/* ── Small icon action (rail aside) ──────────────────────────────────────── */

export function TbIconAction({
  name,
  label,
  onClick,
  disabled,
  danger,
  size = "sm",
  flip,
}: {
  name: Parameters<typeof Icon>[0]["name"];
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** `md` matches a 40px field; `sm` matches a 32px control row. */
  size?: "sm" | "md";
  /**
   * Turn the glyph half a turn. `chevron` and `chevronDown` are the SAME path
   * in the icon set, so a move-up / move-down pair drawn straight from it is
   * two identical arrows — the direction has to come from here.
   */
  flip?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn(
        "cut-tag cut-tag-edge chamfer-8 [--cut-line:var(--line)] grid flex-none place-items-center border border-solid border-line bg-base text-txt-muted transition-[color,border-color,background] duration-fast disabled:cursor-not-allowed disabled:opacity-disabled focus-edge",
        size === "md" ? "size-control-md" : "size-control-sm",
        danger
          ? "hover:border-bad hover:[--cut-line:var(--bad)] hover:bg-bad-soft hover:text-bad"
          : "hover:border-accent-line hover:[--cut-line:var(--accent-line)] hover:bg-panel-2 hover:text-txt",
        BSIM_FOCUS_CUT,
      )}
    >
      <Icon name={name} size={14} className={cn(flip && "rotate-180")} />
    </button>
  );
}


/* ── SP bar (Champions Stat Points allocator) ────────────────────────────── */

/** One segment's state: three allocation states, plus the bump flag. */
export interface TbSpSegment {
  /** This point is taken. */
  spent: boolean;
  /** Not taken, and the remaining budget can still reach it. */
  affordable: boolean;
  /** Not taken, and beyond what the remaining budget can reach. */
  unreachable: boolean;
  /** Taking this point raises the final stat by +2 instead of +1. */
  bump: boolean;
}

/**
 * The Champions Stat Points allocator: one segment per point, and the segments
 * ARE the control.
 *
 * SEGMENT i IS THE STEP FROM SP i TO SP i+1. Taking it costs a point, so the
 * value the bar carries runs 0…perStat — 33 states for 32 segments — while the
 * segments are indexed 0…perStat-1. Conflating the two is how the control ends
 * up unable to reach 32 at all.
 *
 * TAKEN vs NOT TAKEN OWNS THE CONTRAST; BUMPS ARE A FOOTNOTE ON TOP OF IT.
 * That ordering is the design, and it took several passes to get right — every
 * version where the bump treatment competed with the fill made the bar harder
 * to read, because the question the control exists for is how many points you
 * have spent.
 *
 * A bump is a step worth +2 instead of +1: Champions multiplies a
 * nature-boosted stat by 110/100 with a 16-bit truncation, so roughly every
 * tenth point lands one extra. It is marked because it is the whole reason a
 * Champions spread is not linear — you stop ON a bump, not next to it.
 *
 * ONE NATURE TREATMENT, NOT TWO. The mirror case (a lowered stat's ×90/100
 * swallowing some points entirely) is deliberately NOT marked. Two different
 * nature marks on an ~8px sliver read as clutter, and the wasted-point case is
 * already visible where it counts: the final-stat column beside the bar does
 * not move when you buy one.
 *
 * SEMANTICS: the container is the slider — one focus stop, arrows, Home/End,
 * PageUp/PageDown — and the segments are decoration. They are deliberately not
 * buttons. Thirty-two tab stops per stat and six stats to a Pokémon is not
 * navigable, and a `role="slider"` may not contain focusable children anyway.
 *
 * Words arrive as props; this file stays presentational like the rest of the kit.
 */
export function TbSpBar({
  stat,
  currentSp,
  perStat = 32,
  remainingBudget,
  nature,
  base,
  format,
  onChange,
  "aria-label": ariaLabel,
  valueText,
  bumpHint,
}: {
  stat: string;
  currentSp: number;
  perStat?: number;
  /** Points left in the pool. Negative when the spread is over budget. */
  remainingBudget: number;
  nature: string;
  /** The species' base stat, or 0 when the slot has no species yet. */
  base: number;
  format: string;
  onChange: (nextSp: number) => void;
  "aria-label": string;
  /** Spoken value for the current allocation. */
  valueText: (sp: number) => string;
  /** Spoken gloss for how many bumps this stat has. Omitted when it has none. */
  bumpHint: (n: number) => string;
}) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const segments = React.useMemo<TbSpSegment[]>(() => {
    // Segment `i` costs a point to take, so the last one the budget can reach
    // is `currentSp + remainingBudget - 1`. Off by one here reads as one more
    // point than the pool holds — and "how much may I still put into this
    // stat" is exactly the question the bar is answering.
    const lastAffordable = currentSp + remainingBudget - 1;
    return Array.from({ length: perStat }, (_, i) => ({
      spent: i < currentSp,
      affordable: i >= currentSp && i <= lastAffordable,
      unreachable: i > lastAffordable,
      // Computed, never a table of positions, so the marks move when the
      // nature does. 31 IVs and level 50 are fixed in Champions and `calcStat`
      // ignores both for an "sp" format; passing them keeps the call honest.
      bump:
        base > 0 &&
        calcStat(format, stat as never, base, 31, i + 1, 50, nature) -
          calcStat(format, stat as never, base, 31, i, 50, nature) >=
          2,
    }));
  }, [currentSp, remainingBudget, perStat, base, format, stat, nature]);

  const bumpCount = React.useMemo(() => segments.filter((s) => s.bump).length, [segments]);

  /** Pointer x → the SP value that fills the segment under the cursor. */
  const valueAt = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return currentSp;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return currentSp;
    return Math.max(0, Math.min(perStat, Math.ceil(((clientX - rect.left) / rect.width) * perStat)));
  };

  const commit = (next: number) => {
    if (next !== currentSp) onChange(next);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const next = valueAt(e.clientX);
    // Clicking the point that is already the last one taken gives it back.
    // Without this there is no way to reach 0 with the pointer.
    commit(next === currentSp ? next - 1 : next);
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) commit(valueAt(e.clientX));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const jump = (to: number) => {
      e.preventDefault();
      commit(Math.max(0, Math.min(perStat, to)));
    };
    switch (e.key) {
      case "ArrowLeft":
      case "ArrowDown": return jump(currentSp - 1);
      case "ArrowRight":
      case "ArrowUp": return jump(currentSp + 1);
      case "Home": return jump(0);
      case "End": return jump(perStat);
      case "PageDown": return jump(currentSp - 5);
      case "PageUp": return jump(currentSp + 5);
      default: return;
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={perStat}
      aria-valuenow={currentSp}
      aria-valuetext={bumpCount > 0 ? `${valueText(currentSp)}. ${bumpHint(bumpCount)}` : valueText(currentSp)}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={handleKeyDown}
      className={cn(
        // The slab-and-inset parallelogram the rest of the tool uses. A CSS
        // border cannot survive a clip-path — it slices the vertical edges off
        // and leaves the diagonals unstroked — so the stroke is geometry: this
        // element is the line colour, the child insets over it as the track.
        "cut relative flex h-[1.625rem] w-full cursor-pointer touch-none select-none bg-line slant-8",
        BSIM_FOCUS_CUT,
        "transition-[background] duration-fast hover:bg-line-2",
        dragging && "bg-accent-line",
      )}
    >
      <div className="cut absolute inset-[1px_2px] flex gap-[2px] overflow-hidden bg-base px-[2px] slant-8">
        {segments.map((seg, i) => (
          <span
            key={i}
            aria-hidden
            className={cn(
              // Each point is a slanted sliver, parallel to the bar's own
              // edges: the house shape and the Champions read in one move.
              "relative min-w-0 flex-1 -skew-x-[17deg] transition-[background,box-shadow,opacity] duration-fast",

              /* TAKEN vs NOT TAKEN is the whole vocabulary, so it gets the
               * whole contrast: a lit gradient against an outlined socket.
               *
               * Every untaken point is OUTLINED rather than flat. A socket you
               * can see is the difference between reading "32 points, 12 taken"
               * at a glance and seeing an orange smear that trails off into the
               * background — and the outline costs nothing, because there is no
               * longer anything else competing for the pill's edge.
               */
              seg.spent
                ? "bg-[linear-gradient(180deg,color-mix(in_srgb,white_30%,var(--accent-bright))_0%,var(--accent-bright)_58%,color-mix(in_srgb,black_14%,var(--accent-bright))_100%)] [box-shadow:inset_0_0_0_1px_color-mix(in_srgb,black_28%,var(--accent-bright))]"
                : seg.unreachable
                  ? // Out of budget: still a visible socket, just clearly a
                    // closed one. Dimming it to nothing lost the count.
                    "bg-panel opacity-60 [box-shadow:inset_0_0_0_1px_var(--line)]"
                  : "bg-panel-2 [box-shadow:inset_0_0_0_1px_var(--line-2)]",
            )}
          >
            {/*
             * The bump mark: a stripe along the FOOT of the pill.
             *
             * At the foot rather than around it or across the top, because it
             * has to annotate without competing — the pill's fill is already
             * saying the thing the bar is for, and every version that wrapped
             * or capped the pill fought that. A footer reads as a marginal
             * note, and it reads the same taken or not, which is the property a
             * bump needs: it describes the STEP, not the current spread.
             *
             * Accent family in both states, never a foreign hue. Three were
             * tried on this ~8px sliver and all three failed — `--bad` was mud
             * against `--accent` (two reds a few degrees apart) and backwards
             * besides, near-white read as glare, `--ok` green looked like a
             * rendering bug. So: solid accent on a dark pill, and the same
             * orange struck down toward black on a lit one.
             */}
            {seg.bump && (
              <i
                className={cn(
                  "absolute inset-x-0 bottom-0 h-[0.25rem]",
                  seg.spent ? "bg-[color-mix(in_srgb,black_50%,var(--accent-bright))]" : "bg-accent",
                )}
              />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
