import * as React from "react";

import { cn } from "../cn";
import { CAPTION } from "../primitives/caption";
import { StatusTag } from "../primitives/tag";
import type { Tone } from "../primitives/tone";
import { useRoving } from "../primitives/roving";
import { Spinner } from "../primitives/spinner";
import { ToggleTrack } from "../primitives/toggle";
import type { OptionalFeature, OptionalGroup } from "./types";

// The player's side of optional content: named groups of features, each a
// switch or a radio.
//
// The unit is a FEATURE, never a file. "Shaders" is Iris + Sodium + a config +
// the `.zip`, and a UI that offered four switches would let a player build a
// crash. So a feature owns its paths, the host toggles the feature, and the
// backend decides what that means on disk.
//
// Host-agnostic like the rest of `@boffmedia/ui`: `t` is a prop rather than
// `useT()`, for the reason ModBrowser gives — the ui runtime's translator is
// bound to the primitives namespace and these strings live in each host's own.
// `readOnly` is what lets the same component render a pack's public page, where
// there is nothing to toggle and the question is only "what does this offer?".
//
// Each feature is a ROW in a ruled list, the grammar of the mod list beside it:
// name and description on the left, size and a switch on the right, the whole
// row the click target. The switch alone carries the on/off state. Cards with
// an accent border and tint did it before, and a pack that ships everything on
// turned the screen into one orange wash where "on" no longer meant anything.

export type OptionalChooserLabels =
  | "optionalTitle"
  | "optionalEmpty"
  | "optionalRecommended"
  | "optionalDefaultOn"
  | "optionalDefaultOff"
  | "optionalNone"
  | "optionalNeedsDownload"
  | "optionalDeferred"
  | "optionalRequires"
  | "optionalPickOne"
  | "optionalPickAny"
  | "optionalPickAtMostOne"
  | "optionalGroupCount"
  | "optionalAll"
  | "optionalClear"
  | "optionalBreaks"
  | "optionalUsesLibrary"
  | "kindResourcepack"
  | "kindShaderpack"
  | "kindDatapack";

export type OptionalChooserProps = {
  groups: OptionalGroup[];
  /** Called with the feature the player touched. The HOST re-renders from what
   *  its backend returns rather than patching the row optimistically: a toggle
   *  is rarely one feature, since a radio group turns its siblings off and
   *  `requires` pulls dependencies on or takes dependents down. */
  onToggle?: (featureId: string, enabled: boolean) => void;
  /** Feature ids currently mid-flight, rendered non-interactive. */
  busy?: string[];
  /** Turn a whole `any` group on or off in one gesture.
   *
   *  Absent means no bulk control is drawn, which is the right default: on a
   *  two-feature group the button costs more attention than the two clicks it
   *  saves. It only appears from BULK_THRESHOLD features up, and never on an
   *  exclusive group — "all" is precisely what a radio cannot do.
   *
   *  The host decides what one gesture means against its backend; the chooser
   *  only reports which group and which direction. */
  onBulkToggle?: (groupId: string, enabled: boolean) => void;
  /** Per-feature consequences read off the jars (`instanceModGraph`).
   *
   *  `breaks` names the OTHER features that stop working if this one is turned
   *  off — the reverse of `requires`, which the card already renders forwards.
   *  A player looking at Sodium has no way to know Iris needs it; the manifest
   *  cannot tell them, because the fact lives inside the jar.
   *
   *  `libraries` names the always-installed files this feature leans on, which
   *  is the answer to "why is that 7 MB Kotlin jar in my pack". */
  consequences?: Record<string, { breaks?: string[]; libraries?: string[] }>;
  /** Feature ids whose choice is saved but waits for the next launch (D3). */
  deferred?: string[];
  /** No switches, no radios — just what the pack offers. What a public pack
   *  page and the pre-install preview both want. */
  readOnly?: boolean;
  /** How the groups themselves are laid out.
   *
   *  `stack` is the default because the chooser's usual home is a column inside
   *  something else — a pack's public page, the pre-install step in a sidebar —
   *  where there is no width to spend.
   *
   *  `grid` is for a surface that owns the page. Three groups stacked is three
   *  screens of scrolling for a decision that fits on one, and a group is a
   *  self-contained block with a heading, so side by side reads as well as it
   *  reads down. Single column below 720px either way. */
  layout?: "stack" | "grid";
  t: (key: string, values?: Record<string, string | number | Date>) => string;
  formatSize?: (bytes: number) => string;
  className?: string;
};

/** Below this a bulk control is noise: the gesture it replaces is two clicks,
 *  and a group header that always carries a pair of buttons stops reading as a
 *  heading. A catalogue with an eleven-mod performance group is what makes it
 *  earn its place. */
const BULK_THRESHOLD = 5;

const defaultFormatSize = (bytes: number): string => {
  if (bytes <= 0) return "";
  const mb = bytes / 1_000_000;
  return mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : `${Math.round(mb)} MB`;
};

export function OptionalChooser({
  groups,
  onToggle,
  onBulkToggle,
  consequences,
  busy = [],
  deferred = [],
  readOnly = false,
  layout = "stack",
  t,
  formatSize = defaultFormatSize,
  className,
}: OptionalChooserProps) {
  if (groups.length === 0) return null;

  return (
    <div
      className={cn(
        layout === "grid"
          ? // `auto-fit` rather than a column count, and `items-start` so a
            // two-feature group does not stretch to match a ten-feature one
            // sitting next to it — the gap would then read as a missing card.
            "grid items-start gap-x-8 gap-y-9 [grid-template-columns:repeat(auto-fit,minmax(min(30rem,100%),1fr))]"
          : "flex flex-col gap-9",
        className,
      )}
    >
      {groups.map((group) => (
        <GroupBlock
          key={group.id}
          group={group}
          onToggle={onToggle}
          onBulkToggle={onBulkToggle}
          consequences={consequences}
          busy={busy}
          deferred={deferred}
          readOnly={readOnly}
          t={t}
          formatSize={formatSize}
        />
      ))}
    </div>
  );
}

function GroupBlock({
  group,
  onToggle,
  onBulkToggle,
  consequences,
  busy,
  deferred,
  readOnly,
  t,
  formatSize,
}: {
  group: OptionalGroup;
  onToggle?: (featureId: string, enabled: boolean) => void;
  onBulkToggle?: (groupId: string, enabled: boolean) => void;
  consequences?: Record<string, { breaks?: string[]; libraries?: string[] }>;
  busy: string[];
  deferred: string[];
  readOnly: boolean;
  t: OptionalChooserProps["t"];
  formatSize: (bytes: number) => string;
}) {
  const exclusive = group.select === "one" || group.select === "atMostOne";
  const hint =
    group.select === "one"
      ? t("optionalPickOne")
      : group.select === "atMostOne"
        ? t("optionalPickAtMostOne")
        : t("optionalPickAny");

  // A radio group is ONE control: one accessible name, one tab stop, and arrow
  // keys that move the selection. An `any` group is a list of independent
  // switches and must not pretend otherwise — every switch stays tabbable and
  // there is no arrow-key behaviour to implement.
  const groupId = `optional-group-${group.id}`;
  const rovingActive = exclusive && !readOnly;
  const roving = useRoving(
    group.features.length,
    (i) => !!group.features[i]?.enabled,
    (i) => !rovingActive || busy.includes(group.features[i]?.id ?? ""),
  );

  const on = group.features.filter((f) => f.enabled).length;
  const total = group.features.length;
  // A bulk control only makes sense where "all of them at once" is a state the
  // group can actually hold, so exclusive groups never get one however long
  // they grow. Anything mid-flight hides it too: the counts it is drawn from
  // are about to change, and a button that acts on a stale count is worse than
  // no button.
  const bulk =
    !readOnly &&
    !exclusive &&
    !!onBulkToggle &&
    total >= BULK_THRESHOLD &&
    busy.length === 0;

  return (
    <section aria-labelledby={groupId} className="flex flex-col">
      <header className="flex flex-col gap-1 border-b border-solid border-line px-3 pb-2.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3
            id={groupId}
            className="min-w-0 font-display text-16 font-extrabold uppercase leading-none tracking-text text-txt"
          >
            {group.name}
          </h3>
          {/* "8 / 11" answers "have I already been through this one?" without
              reading eleven rows. Exclusive groups say nothing: "1 / 3" is the
              rule restated, not information. */}
          {!exclusive && total > 1 && (
            <span className="font-mono text-11 tabular-nums tracking-caps text-txt-dim">
              {t("optionalGroupCount", { on, total })}
            </span>
          )}
          <span className="ml-auto flex shrink-0 items-baseline gap-3 text-13 text-txt-muted">
            {hint}
            {bulk && (
              <>
                <BulkButton
                  label={t("optionalAll")}
                  disabled={on === total}
                  onClick={() => onBulkToggle?.(group.id, true)}
                />
                <BulkButton
                  label={t("optionalClear")}
                  disabled={on === 0}
                  onClick={() => onBulkToggle?.(group.id, false)}
                />
              </>
            )}
          </span>
        </div>
        {group.description && (
          <p className="max-w-[72ch] text-13 leading-[1.45] text-txt-muted">{group.description}</p>
        )}
      </header>

      <ul
        role={rovingActive ? "radiogroup" : "list"}
        aria-labelledby={rovingActive ? groupId : undefined}
        className="flex flex-col"
      >
        {group.features.map((feature, i) => (
          <FeatureRow
            key={feature.id}
            feature={feature}
            index={i}
            exclusive={exclusive}
            readOnly={readOnly}
            busy={busy.includes(feature.id)}
            deferred={deferred.includes(feature.id)}
            group={group}
            onToggle={onToggle}
            consequence={consequences?.[feature.id]}
            roving={rovingActive ? roving : null}
            t={t}
            formatSize={formatSize}
          />
        ))}
      </ul>
    </section>
  );
}

/** A text button, not the `Button` primitive: it sits on the group's heading
 *  line beside the rule, and a boxed control there would outweigh the name. */
function BulkButton({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        CAPTION,
        "focus-ring transition-colors duration-fast ease-std",
        disabled ? "cursor-default text-txt-dim opacity-disabled" : "cursor-pointer text-accent hover:text-txt",
      )}
    >
      {label}
    </button>
  );
}

function FeatureRow({
  feature,
  index,
  group,
  exclusive,
  readOnly,
  busy,
  deferred,
  onToggle,
  consequence,
  roving,
  t,
  formatSize,
}: {
  feature: OptionalFeature;
  index: number;
  group: OptionalGroup;
  exclusive: boolean;
  readOnly: boolean;
  busy: boolean;
  deferred: boolean;
  onToggle?: (featureId: string, enabled: boolean) => void;
  consequence?: { breaks?: string[]; libraries?: string[] };
  /** Present only in a radio group — see `useRoving`. */
  roving: ReturnType<typeof useRoving> | null;
  t: OptionalChooserProps["t"];
  formatSize: (bytes: number) => string;
}) {
  const size = formatSize(feature.size);
  // `?? []` for the same reason as in the editor: the manifest omits `requires`
  // when empty, and a read-only render of an AUTHORED catalogue (a pack's public
  // page, before any instance has resolved it) hands that document straight in.
  const requiredNames = (feature.requires ?? [])
    .map((id) => group.features.find((f) => f.id === id)?.name ?? id)
    .join(", ");

  // In an `atMostOne` group clicking the selected row clears it; in a `one`
  // group it cannot, because the group must always hold exactly one. Handing
  // the same click through either way and letting the backend decide would make
  // the row look broken in the `one` case, so the UI declines it up front.
  const canClear = group.select !== "one";
  const interactive =
    !readOnly && !busy && (!exclusive || !feature.enabled || canClear);

  const click = () => {
    if (!interactive) return;
    onToggle?.(feature.id, !feature.enabled);
  };

  const on = !!feature.enabled;

  // Tags sit on the name line as sentence-case tags, not boxed badges: a pack
  // where every option is recommended would otherwise draw a box per row.
  const tags: { label: string; tone: Tone }[] = [];
  if (feature.default) tags.push({ label: t("optionalRecommended"), tone: "accent" });
  if (feature.activate) {
    tags.push({
      label: t(
        feature.activate.kind === "resourcepack"
          ? "kindResourcepack"
          : feature.activate.kind === "shaderpack"
            ? "kindShaderpack"
            : "kindDatapack",
      ),
      tone: "neutral",
    });
  }
  // Two states worth surfacing before the click, not after: a feature declined
  // at install has no bytes on disk, and a config edit made while the game is
  // open cannot take effect until it closes.
  if (on && !feature.installed && !readOnly) tags.push({ label: t("optionalNeedsDownload"), tone: "warn" });
  if (deferred) tags.push({ label: t("optionalDeferred"), tone: "warn" });

  // Facts, quietest last: what it needs, then the always-installed files it
  // leans on (the answer to "why is that 7 MB Kotlin jar in my pack").
  const facts = [
    requiredNames && t("optionalRequires", { names: requiredNames }),
    consequence?.libraries?.length && t("optionalUsesLibrary", { names: consequence.libraries.join(", ") }),
  ].filter(Boolean) as string[];

  const content = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
        <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className="min-w-0 text-14 font-bold leading-snug text-txt">{feature.name}</span>
          {tags.map((tag) => (
            <StatusTag key={tag.label} tone={tag.tone} className="shrink-0">
              {tag.label}
            </StatusTag>
          ))}
        </span>
        {feature.description && (
          <span className="text-13 leading-[1.45] text-txt-muted">{feature.description}</span>
        )}
        {/* Only while the feature is ON: "turning this off breaks X" is advice
            about an action still available. */}
        {on && consequence?.breaks?.length ? (
          <span className="text-13 leading-[1.45] text-warn">
            {t("optionalBreaks", { names: consequence.breaks.join(", ") })}
          </span>
        ) : null}
        {facts.length > 0 && (
          <span className="text-12 leading-[1.45] text-txt-dim">{facts.join(" · ")}</span>
        )}
      </span>

      {size && (
        <span className="w-16 shrink-0 text-right font-mono text-11 tabular-nums tracking-display text-txt-dim">
          {size}
        </span>
      )}

      {readOnly ? (
        // A fixed width so the size column lines up whichever label follows it.
        <StatusTag tone="neutral" className={cn("w-56 shrink-0 justify-end", on ? "text-txt-muted" : "text-txt-dim")}>
          {t(feature.default ? "optionalDefaultOn" : "optionalDefaultOff")}
        </StatusTag>
      ) : busy ? (
        <span aria-hidden className="grid h-5 w-10 shrink-0 place-items-center text-accent">
          <Spinner size={14} />
        </span>
      ) : (
        <ToggleTrack on={on} className="shrink-0" />
      )}
    </>
  );

  const shell = "flex w-full items-center gap-4 border-b border-solid border-line px-3 py-3 text-left";

  if (readOnly) {
    return <li className={shell}>{content}</li>;
  }

  // One clickable element per row, so the whole row is the target rather than
  // a 40px switch. `role="switch"`/`role="radio"` carries the state to a screen
  // reader; the drawn switch is decorative and marked so.
  //
  // `role="none"` on the <li> in a radiogroup: a radiogroup may only own radios,
  // and an <li>'s implicit `listitem` role in between breaks that ownership.
  return (
    <li role={roving ? "none" : undefined}>
      <button
        type="button"
        ref={roving?.setRef(index)}
        role={exclusive ? "radio" : "switch"}
        aria-checked={on}
        aria-disabled={!interactive}
        aria-busy={busy || undefined}
        // A radio group is one tab stop: Tab enters and leaves it, arrows move
        // within. Switches keep the default, since each is its own control.
        tabIndex={roving?.tabIndex(index)}
        onKeyDown={
          roving
            ? (e) =>
                roving.onKeyDown(e, index, (next) => {
                  const target = group.features[next];
                  if (target) onToggle?.(target.id, true);
                })
            : undefined
        }
        onClick={click}
        className={cn(
          shell,
          "focus-ring transition-colors duration-fast ease-std",
          interactive ? "cursor-pointer hover:bg-panel-2" : "cursor-default",
          busy && "opacity-70",
        )}
      >
        {content}
      </button>
    </li>
  );
}
