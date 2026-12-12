"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { NoteFolder, NoteTag } from "@boffmedia/shared";
import { BulkBar } from "./BulkBar";
import { EmptyList, ErrorState, ListSkeleton } from "./StateViews";
import { Button, ContextMenu, Dab, Icon, IconButton, PlayerHead, isMenuKey, menuAnchor } from "./ui";
import { MARKERS, MARKER_STROKE, markerOfType } from "../_utils/colors";
import { timeAgo, toMs } from "../_utils/format";
import type { NoteVM, SortKey } from "../_types";

/** `shared` = Compartidas: what other players gave this one access to. */
export type ListKind = "all" | "folder" | "tag" | "shared";

interface NoteListProps {
  /** Already filtered for the view and sorted; pinned notes are grouped here. */
  notes: NoteVM[];
  kind: ListKind;
  title: string;
  folders: NoteFolder[];
  tags: NoteTag[];
  status: "loading" | "error" | "ready";
  onRetry: () => void;
  sort: SortKey;
  onSort: (s: SortKey) => void;
  activeId: number | null;
  onOpen: (id: number) => void;
  onNew: () => void;
  newBusy?: boolean;
  /** Row menu (right click, the ... button, Shift+F10): the page builds the items. */
  onMenu: (n: NoteVM, pos: { x: number; y: number }) => void;
  /** Options of the open folder or tag (rename, delete...); omit when the view has none. */
  onKindMenu?: (pos: { x: number; y: number }) => void;
  /** Phone only: opens the library drawer. */
  onOpenDrawer: () => void;
  onBulkMove: (ids: number[]) => void;
  onBulkPin: (ids: number[], pinned: boolean) => Promise<void>;
  onBulkTrash: (ids: number[]) => Promise<void>;
  /** The list floats over the page (compact, or a crowded wide layout): ink edge instead of the hairline. */
  overlay?: boolean;
  /** Bumped by the page when a bulk action that left the list (move) finished. */
  selectionResetKey?: number;
}

const SORTS: SortKey[] = ["updated", "created", "title"];

export function NoteList(props: NoteListProps) {
  const t = useTranslations("notas");
  const locale = useLocale();
  const { notes, kind, folders, tags, status, sort } = props;
  const [sortMenu, setSortMenu] = useState<{ x: number; y: number } | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const closeSort = useCallback(() => setSortMenu(null), []);

  const tagById = useMemo(() => new Map(tags.map((x) => [x.id, x])), [tags]);
  const folderById = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const sortLabel = t(`sort.${sort}`);

  // A note that left the list (moved, trashed, restored elsewhere) leaves the selection too.
  useEffect(() => {
    setSelected((s) => {
      const live = new Set(notes.map((n) => n.id));
      const next = new Set([...s].filter((id) => live.has(id)));
      return next.size === s.size ? s : next;
    });
  }, [notes]);
  useEffect(() => {
    setSelecting(false);
    setSelected(new Set());
  }, [props.selectionResetKey, kind, props.title]);

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const ids = [...selected];
  const allPinned = ids.length > 0 && ids.every((id) => notes.find((n) => n.id === id)?.pinned);

  const bulk = async (run: () => Promise<void>) => {
    setBulkBusy(true);
    try {
      await run();
    } finally {
      setBulkBusy(false);
    }
  };

  const row = (n: NoteVM): ReactNode => {
    const active = props.activeId === n.id;
    const sel = selected.has(n.id);
    const marker = markerOfType((n as { type?: number | null }).type);
    const noteTags = n.tags.map((id) => tagById.get(id)).filter(Boolean) as NoteTag[];
    const folder = n.folderId != null && kind !== "folder" ? folderById.get(n.folderId) : undefined;
    const when = timeAgo(n.updatedMs, { locale });
    // Shared notes: whose they are and what this player may do; pin, tags and folder are the owner's.
    const mine = n.role === "owner";
    return (
      <div key={n.id} role="listitem" className="group/row relative">
        <button
          type="button"
          draggable={!selecting && mine}
          aria-current={active ? "true" : undefined}
          aria-pressed={selecting ? sel : undefined}
          aria-keyshortcuts="Shift+F10"
          onDragStart={(e) => {
            e.dataTransfer.setData("text/note", String(n.id));
            e.dataTransfer.effectAllowed = "move";
          }}
          onClick={() => {
            if (!selecting) return props.onOpen(n.id);
            setSelected((s) => {
              const next = new Set(s);
              if (!next.delete(n.id)) next.add(n.id);
              return next;
            });
          }}
          onKeyDown={(e) => {
            if (!isMenuKey(e)) return;
            e.preventDefault();
            props.onMenu(n, menuAnchor(e.currentTarget));
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            props.onMenu(n, { x: e.clientX, y: e.clientY });
          }}
          className={`block w-full rounded-[10px] border py-2.5 pl-2.5 pr-9 text-left m-compact:py-[7px] m-compact:pr-[34px] ${
            selecting && sel
              ? "border-nt-pen bg-nt-pen-soft"
              : active && !selecting
                ? "border-nt-line2 bg-nt-raise shadow-[0_1px_0_var(--nt-line)]"
                : "border-transparent hover:bg-nt-hover-strong"
          }`}
        >
          <span className="flex items-center gap-2 text-[14.5px] font-[650]">
            {selecting && (
              <span
                aria-hidden="true"
                className={`inline-flex size-[17px] flex-none items-center justify-center rounded-[5px] border-[1.6px] ${
                  sel ? "border-nt-pen bg-nt-pen text-white [[data-theme=dark]_&]:text-[#101217]" : "border-nt-line2 text-transparent"
                }`}
              >
                <Icon name="check" size={12} />
              </span>
            )}
            {marker && <Dab color={marker} />}
            <span
              className={`min-w-0 flex-1 truncate ${marker ? MARKER_STROKE : ""}`}
              style={marker ? { ["--dc" as string]: `rgb(${MARKERS[marker].rgb})` } : undefined}
            >
              {n.title || t("list.untitled")}
            </span>
            {!!n.pinned && mine && (
              <span role="img" aria-label={t("page.pinned")} className="flex-none text-nt-ink2">
                <Icon name="pin" size={15} />
              </span>
            )}
          </span>
          <span className="mb-1.5 mt-[3px] line-clamp-2 text-[13px] text-nt-ink2 m-compact:mb-[3px] m-compact:mt-px m-compact:line-clamp-1">
            {(n as { snippet?: string }).snippet || t("list.emptyNote")}
          </span>
          <span className="flex flex-wrap items-center gap-[7px] text-xs text-nt-ink3">
            {!mine && (
              <>
                <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-nt-ink2">
                  <PlayerHead uuid={n.ownerUuid} name={n.ownerName ?? ""} size={18} decorative />
                  <span className="truncate">{n.ownerName ?? t("share.unknownOwner")}</span>
                </span>
                <span className="inline-flex h-5 flex-none items-center gap-1 rounded-[10px] bg-nt-hover-strong px-[7px] text-[11.5px] font-semibold text-nt-ink2">
                  <Icon name={n.role === "editor" ? "pencil" : "eye"} size={11} />
                  {t(n.role === "editor" ? "share.canEdit" : "share.canView")}
                </span>
              </>
            )}
            <span>
              {when}
              {folder && mine ? ` · ${folder.name}` : ""}
            </span>
            {(mine ? noteTags : []).slice(0, 2).map((g) => (
              <span key={g.id} className="font-semibold text-nt-ink2">
                #{g.label}
              </span>
            ))}
            {mine && noteTags.length > 2 && <span>+{noteTags.length - 2}</span>}
          </span>
        </button>
        {!selecting && (
          <IconButton
            size="sm"
            aria-label={t("list.rowActions", { title: n.title || t("list.untitled") })}
            onClick={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              props.onMenu(n, { x: r.left, y: r.bottom + 4 });
            }}
            className="absolute right-[5px] top-[7px] opacity-0 focus-visible:opacity-100 group-hover/row:opacity-100 m-phone:opacity-100"
          >
            <Icon name="more" size={15} />
          </IconButton>
        )}
      </div>
    );
  };

  const label = (text: string) => (
    <h3 className="m-0 px-2 pb-1 pt-3 font-nt-display text-sm font-bold text-nt-ink2 [font-variation-settings:'wdth'_84]">{text}</h3>
  );

  const pinned = kind === "shared" ? [] : notes.filter((n) => n.pinned);
  const rest = kind === "shared" ? notes : notes.filter((n) => !n.pinned);

  let body: ReactNode;
  if (status === "loading") body = <ListSkeleton />;
  else if (status === "error") body = <ErrorState onRetry={props.onRetry} />;
  else if (notes.length === 0) {
    body = (
      <EmptyList
        title={t(kind === "folder" ? "list.emptyFolder" : kind === "tag" ? "list.emptyTag" : kind === "shared" ? "list.emptyShared" : "list.emptyAll")}
        body={t(
          kind === "folder"
            ? "list.emptyFolderBody"
            : kind === "tag"
              ? "list.emptyTagBody"
              : kind === "shared"
                ? "list.emptySharedBody"
                : "list.emptyAllBody",
        )}
        onNew={kind === "shared" ? undefined : props.onNew}
        busy={props.newBusy}
      />
    );
  } else {
    body = (
      <>
        {pinned.length > 0 && label(t("list.pinned"))}
        {pinned.length > 0 && <div role="list">{pinned.map(row)}</div>}
        {pinned.length > 0 && rest.length > 0 && label(t("list.other"))}
        {rest.length > 0 && <div role="list">{rest.map(row)}</div>}
      </>
    );
  }

  return (
    <section
      aria-label={t("list.listLabel")}
      className={`flex min-h-0 w-[340px] flex-none flex-col bg-nt-paper m-narrow:w-[300px] m-compact:w-[300px] m-phone:w-full m-phone:border-r-0 ${
        props.overlay ? "border-r-[1.5px] border-nt-ink" : "border-r border-nt-line"
      }`}
    >
      {selecting ? (
        <BulkBar
          count={selected.size}
          allPinned={allPinned}
          busy={bulkBusy}
          onClear={stopSelecting}
          onMove={() => props.onBulkMove(ids)}
          onPin={() => void bulk(async () => props.onBulkPin(ids, !allPinned))}
          onTrash={() => void bulk(async () => props.onBulkTrash(ids))}
        />
      ) : (
        <div className="flex h-14 flex-none items-center gap-1 border-b border-nt-line pl-4 pr-2.5 m-compact:h-11 m-phone:pl-2">
          <IconButton className="hidden m-phone:inline-flex" onClick={props.onOpenDrawer} aria-label={t("shell.foldersAndTags")}>
            <Icon name="folder" size={18} />
          </IconButton>
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-xl font-[750] [font-variation-settings:'wdth'_82]">
            {props.title}
          </h2>
          <IconButton
            aria-label={t("list.sort", { label: sortLabel })}
            title={t("list.sort", { label: sortLabel })}
            aria-haspopup="menu"
            aria-expanded={!!sortMenu}
            onClick={(e) => {
              // Keep the click off the menu's window listener so opening does not close it.
              e.stopPropagation();
              if (sortMenu) return setSortMenu(null);
              const r = e.currentTarget.getBoundingClientRect();
              setSortMenu({ x: r.right - 200, y: r.bottom + 4 });
            }}
          >
            <Icon name="sort" size={18} />
          </IconButton>
          <IconButton
            aria-label={t("list.selectMany")}
            title={t("list.selectMany")}
            disabled={status !== "ready" || notes.length === 0 || kind === "shared"}
            onClick={() => setSelecting(true)}
          >
            <Icon name="check" size={18} />
          </IconButton>
          {props.onKindMenu && (
            <IconButton
              aria-label={t("list.options", { name: props.title })}
              aria-haspopup="menu"
              onClick={(e) => {
                e.stopPropagation();
                const r = e.currentTarget.getBoundingClientRect();
                props.onKindMenu?.({ x: r.right - 220, y: r.bottom + 4 });
              }}
            >
              <Icon name="more" size={18} />
            </IconButton>
          )}
        </div>
      )}

      <div className="flex min-h-[45px] items-center gap-2 border-b border-nt-line py-2 pl-4 pr-3 text-[12.5px] text-nt-ink3">
        {status === "loading" ? t("list.loading") : t("list.subline", { count: notes.length, sort: sortLabel })}
        {selecting && (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={stopSelecting}>
            {t("list.exitSelect")}
          </Button>
        )}
      </div>

      <div className="nt-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-5 pt-1.5">{body}</div>

      {sortMenu && (
        <ContextMenu
          x={sortMenu.x}
          y={sortMenu.y}
          onClose={closeSort}
          items={SORTS.map((k) => ({
            label: t(`sort.${k}`),
            on: sort === k,
            onClick: () => props.onSort(k),
          }))}
        />
      )}
    </section>
  );
}

const DAY_MS = 86_400_000;

/** Days until the server purges a trashed note; null when the purge is off (no `purgeAt`). */
export function daysLeft(n: Pick<NoteVM, "purgeAt">, now = Date.now()): number | null {
  const at = n.purgeAt ? toMs(n.purgeAt) : 0;
  return at ? Math.max(0, Math.ceil((at - now) / DAY_MS)) : null;
}

/** How long a note stays in the trash, read off the server's own dates; null when the purge is off or unknown. */
export function trashDays(trash: readonly NoteVM[]): number | null {
  for (const n of trash) {
    const at = n.purgeAt ? toMs(n.purgeAt) : 0;
    const from = toMs(n.deletedAt);
    if (at && from && at > from) return Math.round((at - from) / DAY_MS);
  }
  return null;
}

// Papelera (RF-11, RF-45): deleted notes, each with Restaurar and Borrar para siempre. The days left and
// the "se borran solas" line show only for notes the server will purge (purgeAt set); with the purge off
// nothing promises an automatic deletion.
export function TrashView({
  notes,
  retentionDays,
  folders,
  status,
  onRetry,
  onRestore,
  onPurge,
}: {
  notes: NoteVM[];
  /** The server's window (RETENTION_NOTE_TRASH_DAYS); 0 = never purged, null/undefined = not known yet. */
  retentionDays?: number | null;
  folders: NoteFolder[];
  status: "loading" | "error" | "ready";
  onRetry: () => void;
  onRestore: (n: NoteVM) => void;
  onPurge: (n: NoteVM) => void;
}) {
  const t = useTranslations("notas");
  const locale = useLocale();
  const folderById = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  // The window comes from the server (RETENTION_NOTE_TRASH_DAYS); an empty Papelera still states it.
  // Offline of that answer, the dates on trashed notes. Never a number the server did not give: with an
  // empty Papelera and no answer, the line says only that notes go away after a while.
  const days = retentionDays ?? trashDays(notes);
  const vague = days == null && status === "ready" && notes.length === 0;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-nt-paper">
      <div className="mx-auto max-w-[820px] px-9 pb-[60px] pt-[30px] m-compact:px-[18px] m-compact:pb-[30px] m-compact:pt-3.5 m-phone:px-4 m-phone:pt-[18px]">
        <h1 className="m-0 font-nt-display text-[38px] font-extrabold leading-[1.08] [font-variation-settings:'wdth'_82] m-compact:text-[25px] m-phone:text-[28px]">
          {t("trash.title")}
        </h1>
        <p className="mb-[18px] mt-2 text-nt-ink2">
          {t("trash.note")}
          {days === 0 ? <> {t("trash.noPurge")}</> : days != null ? <> {t("trash.autoNote", { days })}</> : vague && <> {t("trash.autoNoteNoDays")}</>}
        </p>
        {status === "loading" && <ListSkeleton />}
        {status === "error" && <ErrorState onRetry={onRetry} />}
        {status === "ready" && notes.length === 0 && <EmptyList title={t("trash.empty")} body={t("trash.emptyBody")} />}
        {status === "ready" &&
          notes.map((n) => {
            const folder = n.folderId != null ? folderById.get(n.folderId) : undefined;
            const name = n.title || t("list.untitled");
            const left = daysLeft(n);
            return (
              <div key={n.id} className="flex flex-wrap items-center gap-3 border-b border-nt-line px-1 py-3">
                <span className="min-w-40 flex-1">
                  <b className="block">{name}</b>
                  <span className="text-[12.5px] text-nt-ink3">
                    {t("trash.deleted", { when: timeAgo(n.deletedAt ?? n.updatedMs, { locale }) })} ·{" "}
                    {folder ? t("trash.wasIn", { name: folder.name }) : t("trash.noFolder")}
                  </span>
                </span>
                {left != null && (
                  <span
                    className={`inline-flex h-6 items-center rounded-xl px-[9px] text-xs font-semibold ${
                      left <= 3 ? "bg-nt-warn-soft text-nt-ink" : "bg-nt-hover-strong text-nt-ink2"
                    }`}
                  >
                    {t("trash.purgeIn", { days: left })}
                  </span>
                )}
                <Button variant="neutral" size="sm" className="m-phone:!h-11" onClick={() => onRestore(n)} aria-label={t("trash.restoreNamed", { name })}>
                  {t("trash.restore")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="!text-nt-bad m-phone:!h-11"
                  onClick={() => onPurge(n)}
                  aria-label={t("trash.purgeNamed", { name })}
                >
                  {t("trash.purge")}
                </Button>
              </div>
            );
          })}
      </div>
    </div>
  );
}
