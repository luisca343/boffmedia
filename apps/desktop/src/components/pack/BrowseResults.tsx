import { type ReactNode } from "react";

import {
  Button,
  CatalogIcon,
  Spinner,
  StatusTag,
  cn,
  toSummaryText,
  type ModSearchHit,
} from "@boffmedia/ui";

import { type Age, type SideKind, sideKind } from "./browseModel";

// One row of the «Añadir contenido» list, and the list around it. The row is
// the mod list's grammar (icon · name + author · summary · meta) with the one
// extra thing this page needs: an inline action on the right.

/** What the right-hand side of a row offers. */
export type RowAction =
  /** Not in the pack: one click adds the newest compatible file + dependencies. */
  | { kind: "add" }
  /** In the pack at an older version. */
  | { kind: "update"; have: string }
  /** Added during this visit: confirmation and the undo. */
  | { kind: "added" }
  /** In the pack and current (only visible with the hide switch off). */
  | { kind: "inPack" };

export type RowText = {
  add: string;
  update: string;
  youHave: (version: string) => string;
  addedNow: string;
  undo: string;
  inPack: string;
  newVersion: string;
  needs: (name: string) => string;
  age: (age: Age) => string;
  side: Record<SideKind, string>;
};

const SIDE_TONE = { client: "warn", server: "info", both: "info" } as const;

export function ResultRow({
  hit,
  action,
  selected,
  busy,
  locked,
  downloads,
  age,
  needs,
  newer,
  text,
  onSelect,
  onAdd,
  onUpdate,
  onUndo,
}: {
  hit: ModSearchHit;
  action: RowAction;
  selected: boolean;
  /** This row's own action is running. */
  busy: boolean;
  /** Another action is running: every button is inert, none shows a spinner. */
  locked: boolean;
  downloads: string;
  age: Age | null;
  /** Required dependencies, ONLY when already known (the detail was opened). */
  needs: string[];
  /** The pack holds this project at an older version. */
  newer: boolean;
  text: RowText;
  onSelect: () => void;
  onAdd: () => void;
  onUpdate: () => void;
  onUndo: () => void;
}) {
  const side = sideKind(hit);
  return (
    <li
      className={cn(
        "relative flex items-start gap-3.5 border-b border-solid border-line py-3 pl-2.5 pr-5",
        selected && "bg-panel-2",
      )}
    >
      {selected && (
        <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-accent" />
      )}
      {/* The whole text area selects; the action sits OUTSIDE it, because a
          button cannot hold a button. */}
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="focus-inset flex min-w-0 flex-1 items-start gap-3.5 text-left"
      >
        <CatalogIcon src={hit.iconUrl} size={44} className="shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-baseline gap-x-2.5">
            <b className="text-15 font-bold text-txt">{hit.name}</b>
            {hit.author && (
              <span className="text-13 text-txt-dim">{hit.author}</span>
            )}
          </span>
          <span className="mt-0.5 line-clamp-2 max-w-[38.75rem] text-13 text-txt-muted">
            {toSummaryText(hit.summary)}
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-13 text-txt-dim">
            <span>↓ {downloads}</span>
            {age && <span>{text.age(age)}</span>}
            {side && (
              <StatusTag tone={SIDE_TONE[side]}>{text.side[side]}</StatusTag>
            )}
            {newer && (
              <StatusTag tone="accent" dot>
                {text.newVersion}
              </StatusTag>
            )}
            {needs.length > 0 && (
              <StatusTag tone="neutral">{text.needs(needs.join(", "))}</StatusTag>
            )}
          </span>
        </span>
      </button>

      <div className="flex shrink-0 flex-col items-end gap-1.5 pt-1">
        {action.kind === "add" && (
          <Button
            size="sm"
            icon="plus"
            loading={busy}
            disabled={locked}
            onClick={onAdd}
          >
            {text.add}
          </Button>
        )}
        {action.kind === "update" && (
          <>
            <Button
              size="sm"
              loading={busy}
              disabled={locked}
              onClick={onUpdate}
            >
              {text.update}
            </Button>
            <span className="text-13 text-txt-dim">
              {text.youHave(action.have)}
            </span>
          </>
        )}
        {action.kind === "added" && (
          <>
            <StatusTag tone="ok" icon="check">
              {text.addedNow}
            </StatusTag>
            <button
              type="button"
              onClick={onUndo}
              disabled={locked}
              className="focus-ring text-13 text-accent-bright hover:underline disabled:opacity-disabled"
            >
              {text.undo}
            </button>
          </>
        )}
        {action.kind === "inPack" && (
          <StatusTag tone="ok" icon="check">
            {text.inPack}
          </StatusTag>
        )}
      </div>
    </li>
  );
}

/** The scrolling column: the results line, the rows, and the load-more sentinel.
 *  `rootRef`/`sentinelRef` come from `useLoadMoreSentinel` so this list pages
 *  exactly as the shared browser's grid does. */
export function ResultsList({
  head,
  hint,
  loading,
  empty,
  emptyText,
  rootRef,
  sentinelRef,
  children,
}: {
  head: ReactNode;
  hint: string;
  loading: boolean;
  empty: boolean;
  emptyText: string;
  rootRef: React.RefObject<HTMLDivElement | null>;
  sentinelRef: React.RefObject<HTMLLIElement | null>;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col pl-8">
      <div className="flex shrink-0 items-center justify-between py-2.5 pr-5 text-13 text-txt-dim">
        <span className="flex items-center gap-2">
          {head}
          {loading && <Spinner size={13} />}
        </span>
        <span>{hint}</span>
      </div>
      <div ref={rootRef} className="bm-scroll min-h-0 flex-1 overflow-auto">
        {empty && !loading ? (
          <p className="py-4 pr-5 text-13 text-txt-dim">{emptyText}</p>
        ) : (
          <ul>
            {children}
            <li ref={sentinelRef} aria-hidden className="h-px" />
          </ul>
        )}
      </div>
    </div>
  );
}

