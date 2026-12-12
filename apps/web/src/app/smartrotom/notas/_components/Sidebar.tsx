"use client";

import { useMemo, useState, type DragEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { NoteFolder, NoteTag } from "@boffmedia/shared";
import {
  Button,
  ConfirmDialog,
  ContextMenu,
  Dab,
  Icon,
  IconButton,
  Kbd,
  MODAL_PANEL,
  Overlay,
  isMenuKey,
  menuAnchor,
  type IconName,
  type MenuState,
} from "./ui";
import { MoveDialog } from "./overlays/MoveDialog";
import { MARKERS, MARKER_KEYS, toMarkerKey, type MarkerKey } from "../_utils/colors";
import { buildFolderTree, stepTree, type FolderNode } from "../_utils/tree";
import type { NoteVM, View } from "../_types";

export type SyncState = "ok" | "offline" | "saving" | "error";

interface FolderActions {
  create: (name: string, color: string, parentId: number | null) => Promise<boolean>;
  update: (id: number, data: { name?: string; color?: string; parentId?: number | null }) => Promise<boolean>;
  remove: (id: number) => Promise<boolean>;
}

interface TagActions {
  create: (label: string, color: string) => Promise<boolean>;
  update: (id: number, data: { label?: string; color?: string }) => Promise<boolean>;
  remove: (id: number) => Promise<boolean>;
}

interface SidebarProps {
  folders: NoteFolder[];
  tags: NoteTag[];
  notes: NoteVM[];
  trashCount: number;
  /** Captures waiting in the Bandeja. */
  inboxCount: number;
  view: View;
  go: (v: View) => void;
  /** The library opened over the page (from the rail's folder button, or the phone). */
  drawer: boolean;
  onOpenDrawer: () => void;
  onCloseDrawer: () => void;
  onNew: () => void;
  newBusy?: boolean;
  onSearch: () => void;
  onSettings: () => void;
  settingsOpen: boolean;
  onMoveNote: (id: number, folderId: number) => void;
  folderActions: FolderActions;
  tagActions: TagActions;
  sync: SyncState;
}

type Dialog =
  | { kind: "folder"; folder?: NoteFolder; parentId: number | null }
  | { kind: "tag"; tag?: NoteTag }
  | { kind: "moveFolder"; folder: NoteFolder }
  | { kind: "deleteFolder"; folder: NoteFolder }
  | { kind: "deleteTag"; tag: NoteTag };

const NAV =
  "flex h-[34px] w-full min-w-0 items-center gap-2.5 rounded-lg px-[9px] text-left text-sm font-[550] text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink m-phone:h-11";
const BAND =
  "-mx-[3px] bg-[linear-gradient(transparent_var(--nt-band),rgb(var(--nt-mk))_var(--nt-band))] px-[3px]";

export function Sidebar(props: SidebarProps) {
  const t = useTranslations("notas");
  const { folders, tags, notes, view, drawer } = props;
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);

  // At the rail modes everything but the icons hides; the open drawer shows it all again.
  const rail = (c: string) => (drawer ? "" : c);

  // Folders, tags and «Todas las notas» count what the player owns; what others shared lives in Compartidas.
  const owned = useMemo(() => notes.filter((n) => n.role === "owner"), [notes]);
  const sharedCount = notes.length - owned.length;
  const tree = useMemo(() => buildFolderTree(folders, owned), [folders, owned]);
  const tagCount = useMemo(() => {
    const m = new Map<number, number>();
    for (const n of owned) for (const id of n.tags) m.set(id, (m.get(id) ?? 0) + 1);
    return m;
  }, [owned]);

  const isHome = view.type === "smart" && view.id === "home";
  const isInbox = view.type === "smart" && view.id === "inbox";
  const isAll = view.type === "smart" && view.id === "all";
  const isShared = view.type === "smart" && view.id === "shared";
  const isMap = view.type === "smart" && view.id === "map";
  const isTemplates = view.type === "smart" && view.id === "templates";
  const isTrash = view.type === "trash";

  const openMenu = (items: MenuState["items"], pos: { x: number; y: number }) => setMenu({ ...pos, items });
  const menuAt = (e: MouseEvent<HTMLElement>, items: MenuState["items"]) => {
    e.preventDefault();
    e.stopPropagation();
    openMenu(items, { x: e.clientX, y: e.clientY });
  };
  const menuBtn = (e: MouseEvent<HTMLElement>, items: MenuState["items"]) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    openMenu(items, { x: r.left, y: r.bottom + 4 });
  };

  const folderItems = (f: NoteFolder): MenuState["items"] => [
    { icon: "pencil", label: t("folders.editColor"), onClick: () => setDialog({ kind: "folder", folder: f, parentId: f.parentId ?? null }) },
    {
      icon: "plus",
      label: t("folders.newSub"),
      onClick: () => {
        setExpanded((s) => new Set(s).add(f.id));
        setDialog({ kind: "folder", parentId: f.id });
      },
    },
    { icon: "folder", label: t("folders.moveInto"), onClick: () => setDialog({ kind: "moveFolder", folder: f }) },
    { sep: true },
    { icon: "trash", label: t("folders.delete"), danger: true, onClick: () => setDialog({ kind: "deleteFolder", folder: f }) },
  ];

  const tagItems = (g: NoteTag): MenuState["items"] => [
    { icon: "pencil", label: t("tags.editColor"), onClick: () => setDialog({ kind: "tag", tag: g }) },
    { sep: true },
    { icon: "trash", label: t("tags.delete"), danger: true, onClick: () => setDialog({ kind: "deleteTag", tag: g }) },
  ];

  // Left/Right fold and unfold the tree (WAI-ARIA tree pattern); focus follows to the parent/child row.
  const folderKey = (e: KeyboardEvent<HTMLElement>, f: NoteFolder) => {
    if (isMenuKey(e)) {
      e.preventDefault();
      openMenu(folderItems(f), menuAnchor(e.currentTarget));
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const r = stepTree(tree, expanded, f.id, e.key === "ArrowRight" ? "Right" : "Left");
    setExpanded(r.expanded);
    if (r.focusId !== f.id) {
      document.querySelector<HTMLElement>(`[data-folder-row="${r.focusId}"]`)?.focus();
    }
  };

  const toggle = (id: number) =>
    setExpanded((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });

  const onDrop = (e: DragEvent<HTMLElement>, folderId: number) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/note");
    setDropTarget(null);
    if (id) props.onMoveNote(Number(id), folderId);
  };

  const navBtn = (opts: {
    icon: IconName;
    label: string;
    on: boolean;
    onClick: () => void;
    count?: number;
  }): ReactNode => (
    <button
      type="button"
      onClick={opts.onClick}
      aria-label={opts.label}
      title={opts.label}
      aria-current={opts.on ? "page" : undefined}
      className={`${NAV} ${rail("m-rail:justify-center m-rail:px-0 m-narrow:h-10 m-compact:h-8")} ${
        opts.on
          ? `!font-bold !text-nt-ink ${rail("m-rail:!bg-nt-mk m-rail:!text-[#141B2D]")}`
          : ""
      }`}
    >
      <Icon name={opts.icon} size={18} />
      <span className={`min-w-0 truncate ${opts.on ? BAND : ""} ${rail("m-rail:hidden")}`}>{opts.label}</span>
      {!!opts.count && (
        <span className={`ml-auto text-xs tabular-nums text-nt-ink3 ${rail("m-rail:hidden")}`}>{opts.count}</span>
      )}
    </button>
  );

  const folderRow = (f: FolderNode): ReactNode => {
    const open = expanded.has(f.id);
    const hasKids = f.children.length > 0;
    const on = view.type === "folder" && view.id === f.id;
    return (
      <div key={f.id}>
        <div className="group/fr relative flex items-center" style={{ paddingLeft: f.depth * 14 }}>
          {hasKids ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => toggle(f.id)}
              aria-label={open ? t("folders.collapseNamed", { name: f.name }) : t("folders.expandNamed", { name: f.name })}
              className="inline-flex h-7 w-6 flex-none items-center justify-center rounded-[5px] text-nt-ink3 hover:bg-nt-press m-phone:-ml-2.5 m-phone:h-11 m-phone:w-11"
            >
              <Icon name={open ? "chevron-down" : "chevron-right"} size={15} />
            </button>
          ) : (
            <span className="w-6 flex-none" aria-hidden="true" />
          )}
          <button
            type="button"
            data-folder-row={f.id}
            onClick={() => props.go({ type: "folder", id: f.id })}
            onKeyDown={(e) => folderKey(e, f)}
            onContextMenu={(e) => menuAt(e, folderItems(f))}
            onDragOver={(e) => {
              e.preventDefault();
              if (dropTarget !== f.id) setDropTarget(f.id);
            }}
            onDragLeave={() => dropTarget === f.id && setDropTarget(null)}
            onDrop={(e) => onDrop(e, f.id)}
            aria-expanded={hasKids ? open : undefined}
            aria-current={on ? "page" : undefined}
            aria-keyshortcuts="Shift+F10"
            className={`${NAV} pr-[30px] m-phone:pr-11 ${on ? "!font-bold !text-nt-ink" : ""} ${
              dropTarget === f.id ? "bg-nt-pen-soft shadow-[inset_0_0_0_2px_rgb(var(--nt-pen))]" : ""
            }`}
          >
            <Dab color={f.color} />
            <span className={`min-w-0 flex-1 truncate ${on ? BAND : ""}`}>{f.name}</span>
            <span className="text-xs tabular-nums text-nt-ink3">{f.total || ""}</span>
          </button>
          <IconButton
            size="sm"
            tabIndex={-1}
            aria-label={t("folders.options", { name: f.name })}
            onClick={(e) => menuBtn(e, folderItems(f))}
            className="absolute right-0.5 top-[3px] opacity-0 focus-visible:opacity-100 group-hover/fr:opacity-100 m-phone:!top-px m-phone:opacity-100"
          >
            <Icon name="more" size={15} />
          </IconButton>
        </div>
        {open && f.children.map((c) => folderRow(c))}
      </div>
    );
  };

  const header = (label: string, addLabel: string, onAdd: () => void) => (
    <div className={`flex items-center justify-between px-[9px] pb-1 pt-4 ${rail("m-rail:hidden")}`}>
      <h2 className="m-0 font-nt-display text-sm font-bold text-nt-ink2 [font-variation-settings:'wdth'_84]">{label}</h2>
      <IconButton size="sm" aria-label={addLabel} title={addLabel} onClick={onAdd}>
        <Icon name="plus" size={15} />
      </IconButton>
    </div>
  );

  const syncText =
    props.sync === "offline"
      ? t("shell.syncOffline")
      : props.sync === "saving"
        ? t("shell.syncSaving")
        : props.sync === "error"
          ? t("shell.syncError")
          : t("shell.syncOk");
  // Status by shape and colour: filled dot (ok), hollow ring (offline / saving), square (error).
  const syncDot =
    props.sync === "ok"
      ? "rounded-full bg-nt-ok"
      : props.sync === "error"
        ? "rounded-[2px] bg-nt-bad"
        : `rounded-full shadow-[inset_0_0_0_2px_rgb(var(${props.sync === "offline" ? "--nt-bad" : "--nt-ink3"}))]`;

  return (
    <>
      {drawer && (
        <button
          type="button"
          aria-label={t("shell.closeLibrary")}
          onClick={props.onCloseDrawer}
          className="absolute inset-0 z-[60] border-0 bg-[rgb(12_16_28/.42)]"
        />
      )}
      <div className="relative z-30 w-[252px] flex-none m-narrow:w-[60px] m-compact:w-[52px] m-phone:w-0">
        <aside
          aria-label={t("shell.library")}
          className={`flex min-h-0 flex-col border-r border-nt-line bg-nt-side ${
            drawer
              ? "absolute inset-y-0 left-0 z-[70] w-[272px] overflow-y-auto shadow-[var(--nt-shadow)] m-phone:w-full m-phone:border-0"
              : "h-full m-phone:hidden"
          }`}
        >
          <div
            className={`flex flex-col gap-2.5 px-3.5 pb-2 pt-3.5 ${rail("m-rail:items-center m-rail:px-2 m-rail:pb-1 m-rail:pt-2.5 m-compact:gap-[5px] m-compact:px-1.5 m-compact:pb-0.5 m-compact:pt-2")}`}
          >
            <div className={`px-0.5 pb-1 pt-0.5 font-nt-display text-[25px] font-extrabold leading-none [font-variation-settings:'wdth'_82] ${rail("m-rail:hidden")}`}>
              <span className={BAND}>{t("shell.tabNotes")}</span>
            </div>
            <Button
              variant="accent"
              onClick={props.onNew}
              loading={props.newBusy}
              aria-label={t("shell.newNote")}
              title={t("shell.newNoteHint")}
              className={`w-full ${rail("m-narrow:size-10 m-narrow:px-0 m-compact:h-[34px] m-compact:w-9 m-compact:px-0")}`}
            >
              <Icon name="plus" size={18} />
              <span className={rail("m-rail:hidden")}>{t("shell.newNote")}</span>
            </Button>
            <button
              type="button"
              onClick={props.onSearch}
              className={`flex h-[38px] w-full items-center gap-2 rounded-lg border border-nt-line2 bg-nt-raise px-[11px] text-left text-nt-ink3 hover:bg-nt-hover-strong m-phone:h-11 ${rail("m-rail:hidden")}`}
            >
              <Icon name="search" size={15} />
              <span className="min-w-0 flex-1 truncate">{t("shell.search")}</span>
              <Kbd>Ctrl K</Kbd>
            </button>
            {!drawer && (
              <div className="hidden flex-col items-center gap-2.5 m-rail:flex m-compact:gap-[5px]">
                <IconButton
                  aria-label={t("shell.search")}
                  title={t("shell.searchHint")}
                  onClick={props.onSearch}
                >
                  <Icon name="search" size={18} />
                </IconButton>
                <IconButton
                  aria-label={t("shell.foldersAndTags")}
                  title={t("shell.foldersAndTags")}
                  onClick={props.onOpenDrawer}
                >
                  <Icon name="folder" size={18} />
                </IconButton>
              </div>
            )}
          </div>

          <nav
            aria-label={t("shell.sections")}
            className={`nt-scroll min-h-0 flex-1 px-2 pb-2.5 pt-1 m-compact:px-1.5 m-compact:pb-1 m-compact:pt-0.5 ${
              drawer ? "m-compact:flex-none" : "overflow-y-auto"
            }`}
          >
            {navBtn({ icon: "home", label: t("shell.home"), on: isHome, onClick: () => props.go({ type: "smart", id: "home" }) })}
            {navBtn({
              icon: "inbox",
              label: t("shell.inbox"),
              on: isInbox,
              onClick: () => props.go({ type: "smart", id: "inbox" }),
              count: props.inboxCount,
            })}
            {navBtn({
              icon: "file",
              label: t("shell.all"),
              on: isAll,
              onClick: () => props.go({ type: "smart", id: "all" }),
              count: owned.length,
            })}
            {navBtn({
              icon: "users",
              label: t("shell.shared"),
              on: isShared,
              onClick: () => props.go({ type: "smart", id: "shared" }),
              count: sharedCount,
            })}
            {navBtn({ icon: "network", label: t("shell.map"), on: isMap, onClick: () => props.go({ type: "smart", id: "map" }) })}

            {header(t("folders.title"), t("folders.new"), () => setDialog({ kind: "folder", parentId: null }))}
            <div className={rail("m-rail:hidden")}>
              {tree.map((f) => folderRow(f))}
              {tree.length === 0 && <p className="m-0 px-[9px] py-1 text-[13px] text-nt-ink3">{t("folders.empty")}</p>}
            </div>

            {header(t("tags.title"), t("tags.new"), () => setDialog({ kind: "tag" }))}
            <div className={rail("m-rail:hidden")}>
              {tags.map((g) => {
                const on = view.type === "tag" && view.id === g.id;
                return (
                  <div key={g.id} className="group/fr relative flex items-center">
                    <button
                      type="button"
                      onClick={() => props.go({ type: "tag", id: g.id })}
                      onKeyDown={(e) => {
                        if (!isMenuKey(e)) return;
                        e.preventDefault();
                        openMenu(tagItems(g), menuAnchor(e.currentTarget));
                      }}
                      onContextMenu={(e) => menuAt(e, tagItems(g))}
                      aria-current={on ? "page" : undefined}
                      aria-keyshortcuts="Shift+F10"
                      className={`${NAV} pr-[30px] m-phone:pr-11 ${on ? "!font-bold !text-nt-ink" : ""}`}
                    >
                      <Dab color={g.color} />
                      <span className={`min-w-0 flex-1 truncate ${on ? BAND : ""}`}>#{g.label}</span>
                      <span className="text-xs tabular-nums text-nt-ink3">{tagCount.get(g.id) || ""}</span>
                    </button>
                    <IconButton
                      size="sm"
                      tabIndex={-1}
                      aria-label={t("tags.options", { name: g.label })}
                      onClick={(e) => menuBtn(e, tagItems(g))}
                      className="absolute right-0.5 top-[3px] opacity-0 focus-visible:opacity-100 group-hover/fr:opacity-100 m-phone:!top-px m-phone:opacity-100"
                    >
                      <Icon name="more" size={15} />
                    </IconButton>
                  </div>
                );
              })}
              {tags.length === 0 && <p className="m-0 px-[9px] py-1 text-[13px] text-nt-ink3">{t("tags.empty")}</p>}
            </div>
          </nav>

          <div className="border-t border-nt-line p-2 m-compact:px-1.5 m-compact:py-1">
            {navBtn({
              icon: "layers",
              label: t("templates.title"),
              on: isTemplates,
              onClick: () => props.go({ type: "smart", id: "templates" }),
            })}
            {navBtn({
              icon: "trash",
              label: t("shell.trash"),
              on: isTrash,
              onClick: () => props.go({ type: "trash", id: "trash" }),
              count: props.trashCount,
            })}
            {navBtn({ icon: "settings", label: t("shell.settings"), on: props.settingsOpen, onClick: props.onSettings })}
            <div
              role="status"
              title={syncText}
              className={`flex items-center gap-2 px-[9px] pb-1 pt-2 text-xs ${
                props.sync === "offline" || props.sync === "error" ? "font-bold text-nt-bad" : "text-nt-ink3"
              } ${rail("m-rail:justify-center")}`}
            >
              <i aria-hidden="true" className={`size-2 flex-none ${syncDot} ${rail("m-rail:size-2.5")}`} />
              <span className={rail("m-rail:sr-only")}>{syncText}</span>
            </div>
          </div>
        </aside>
      </div>

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}

      {dialog?.kind === "folder" && (
        <NameColorDialog
          title={dialog.folder ? t("folders.dialogEdit") : dialog.parentId != null ? t("folders.newSub") : t("folders.new")}
          initialName={dialog.folder?.name ?? ""}
          initialColor={toMarkerKey(dialog.folder?.color) ?? "m1"}
          submitLabel={dialog.folder ? t("common.save") : t("folders.createAction")}
          placeholder={t("folders.namePlaceholder")}
          maxLength={80}
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={async (name, color) => {
            setBusy(true);
            const ok = dialog.folder
              ? await props.folderActions.update(dialog.folder.id, { name, color })
              : await props.folderActions.create(name, color, dialog.parentId);
            setBusy(false);
            if (ok) setDialog(null);
          }}
        />
      )}
      {dialog?.kind === "tag" && (
        <NameColorDialog
          title={dialog.tag ? t("tags.dialogEdit") : t("tags.new")}
          initialName={dialog.tag?.label ?? ""}
          initialColor={toMarkerKey(dialog.tag?.color) ?? "m1"}
          submitLabel={dialog.tag ? t("common.save") : t("tags.createAction")}
          placeholder={t("tags.namePlaceholder")}
          maxLength={64}
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={async (name, color) => {
            setBusy(true);
            const clean = name.replace(/^#/, "").trim();
            const ok = dialog.tag
              ? await props.tagActions.update(dialog.tag.id, { label: clean, color })
              : await props.tagActions.create(clean, color);
            setBusy(false);
            if (ok) setDialog(null);
          }}
        />
      )}
      {dialog?.kind === "moveFolder" && (
        <MoveDialog
          folders={folders}
          subject={dialog.folder.name}
          currentFolderId={dialog.folder.parentId ?? null}
          movingFolderId={dialog.folder.id}
          busy={busy}
          onClose={() => setDialog(null)}
          onPick={async (parentId) => {
            setBusy(true);
            const ok = await props.folderActions.update(dialog.folder.id, { parentId });
            setBusy(false);
            if (ok) {
              if (parentId != null) setExpanded((s) => new Set(s).add(parentId));
              setDialog(null);
            }
          }}
        />
      )}
      {dialog?.kind === "deleteFolder" && (
        <ConfirmDialog
          kind="folder"
          name={dialog.folder.name}
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            setBusy(true);
            const ok = await props.folderActions.remove(dialog.folder.id);
            setBusy(false);
            if (ok) setDialog(null);
          }}
        />
      )}
      {dialog?.kind === "deleteTag" && (
        <ConfirmDialog
          kind="tag"
          name={dialog.tag.label}
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            setBusy(true);
            const ok = await props.tagActions.remove(dialog.tag.id);
            setBusy(false);
            if (ok) setDialog(null);
          }}
        />
      )}
    </>
  );
}

// Name + marker colour for a folder or a tag (`.dlg` with `.field` and `.swatch`). The colour is a
// radio group of the six markers; the name field is the first focus so Enter creates.
function NameColorDialog({
  title,
  initialName,
  initialColor,
  submitLabel,
  placeholder,
  maxLength,
  busy,
  onSubmit,
  onClose,
}: {
  title: string;
  initialName: string;
  initialColor: MarkerKey;
  submitLabel: string;
  placeholder: string;
  /** Column length on the server: folder names 255 (capped at 80 here), tag labels 64. */
  maxLength: number;
  busy: boolean;
  onSubmit: (name: string, color: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState<MarkerKey>(initialColor);
  const clean = name.trim();
  return (
    <Overlay onClose={onClose} label={title} align="center">
      <form
        className={`${MODAL_PANEL} w-full max-w-[520px]`}
        onSubmit={(e) => {
          e.preventDefault();
          if (clean && !busy) onSubmit(clean, color);
        }}
      >
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {title}
          </h2>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">
          <label className="mb-[5px] block text-xs font-semibold text-nt-ink2" htmlFor="nt-name-field">
            {t("folders.nameLabel")}
          </label>
          <input
            id="nt-name-field"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            className="h-[38px] w-full rounded-lg border border-nt-line2 bg-nt-raise px-[11px] text-nt-ink outline-none placeholder:text-nt-ink3 focus:border-nt-pen focus:shadow-[0_0_0_3px_rgb(var(--nt-pen-soft))]"
          />
          <div className="mb-[5px] mt-4 text-xs font-semibold text-nt-ink2" id="nt-color-label">
            {t("colors.label")}
          </div>
          <div role="radiogroup" aria-labelledby="nt-color-label" className="flex flex-wrap gap-2.5">
            {MARKER_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={color === k}
                aria-label={t(`colors.${k}`)}
                title={t(`colors.${k}`)}
                onClick={() => setColor(k)}
                className={`size-[30px] -rotate-[4deg] rounded-[9px_12px_10px_13px] border-2 m-phone:size-11 ${
                  color === k ? "border-nt-ink shadow-[inset_0_0_0_2px_rgb(var(--nt-paper))]" : "border-transparent"
                }`}
                style={{ background: `rgb(${MARKERS[k].rgb})` }}
              />
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="neutral" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant="accent" type="submit" disabled={!clean} loading={busy}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Overlay>
  );
}
