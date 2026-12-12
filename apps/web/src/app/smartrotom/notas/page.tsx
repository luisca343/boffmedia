"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid";
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import { useNotesData } from "./_hooks/useNotesData";
import { openCardLinkInPlace } from "./_utils/cardLinkInPlace";
import type { NoteCapture } from "@boffmedia/shared";
import { useNotesTheme } from "./_hooks/useNotesTheme";
import { useLayoutMode } from "./_hooks/useLayoutMode";
import { useRecents } from "./_hooks/useRecents";
import { useLinkIndex } from "./_hooks/useLinkIndex";
import { useShortcuts } from "./_hooks/useShortcuts";
import { descendants } from "./_utils/tree";
import { MARKER_KEYS, markerOfType, type MarkerKey } from "./_utils/colors";
import type { BulkResult } from "./_utils/bulk";
import { toast, ToastHost, ContextMenu, ConfirmDialog, type MenuItem, type MenuState } from "./_components/ui";
import { Sidebar, type SyncState } from "./_components/Sidebar";
import { NoteList, TrashView, trashDays, type ListKind } from "./_components/NoteList";
import { EditorColumn } from "./_components/EditorColumn";
import { HomeView } from "./_components/HomeView";
import { MapView } from "./_components/MapView";
import { AppendPicker, InboxView, useInbox } from "./_components/InboxView";
import { TemplatesView, TemplateNameDialog, useNoteTemplates } from "./_components/TemplatesView";
import type { LinksData } from "./_components/ContextPanel";
import { TabBar } from "./_components/TopNav";
import { DeniedState, OfflineBand, SessionEndedState } from "./_components/StateViews";
import type { SaveState } from "./_components/NotePane";
import { CommandPalette, type Command } from "./_components/overlays/CommandPalette";
import { TemplatePicker } from "./_components/overlays/TemplatePicker";
import { TweaksPanel } from "./_components/overlays/TweaksPanel";
import { TagPicker } from "./_components/overlays/TagPicker";
import { MoveDialog } from "./_components/overlays/MoveDialog";
import { ShareDialog } from "./_components/overlays/ShareDialog";
import { SendToChat } from "./_components/overlays/SendToChat";
import { QuickCaptureHost } from "./_components/overlays/QuickCapture";
import type { NoteVM, View, SortKey, ModalKind } from "./_types";

type Pos = { x: number; y: number };

const LEAVE_UNDO_MS = 6000;

export default function NotesPage() {
  const t = useTranslations("notas");
  const data = useNotesData();
  const { notes, trash, trashRetentionDays, folders, tags, actions, bulk, states } = data;
  // Shared notes the player chose to stop seeing and may still undo: out of the lists now, the request goes out later.
  const [leaving, setLeaving] = useState<ReadonlySet<number>>(new Set());
  const pendingLeave = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const listNotes = useMemo(() => (leaving.size ? notes.filter((n) => !leaving.has(n.id)) : notes), [notes, leaving]);
  const theme = useNotesTheme();
  const recents = useRecents();
  const name = useRotomUsername();
  const { mode, rootRef, size } = useLayoutMode();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const setRootEl = useCallback(
    (el: HTMLElement | null) => {
      rootRef(el);
      setRoot(el);
    },
    [rootRef],
  );

  const [view, setView] = useState<View>({ type: "smart", id: "home" });
  const [openId, setOpenId] = useState<number | null>(null);
  const [sort, setSort] = useState<SortKey>("updated");
  const [panel, setPanel] = useState(false);
  const [listOn, setListOn] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [modal, setModal] = useState<ModalKind | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [tagPick, setTagPick] = useState<{ noteId: number; pos: Pos } | null>(null);
  const [moveDlg, setMoveDlg] = useState<{ ids: number[]; subject: string; current?: number | null } | null>(null);
  const [moveBusy, setMoveBusy] = useState(false);
  const [shareId, setShareId] = useState<number | null>(null);
  const [purge, setPurge] = useState<NoteVM | null>(null);
  const [purgeBusy, setPurgeBusy] = useState(false);
  const [selectTitleId, setSelectTitleId] = useState<number | null>(null);
  const [selectionKey, setSelectionKey] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const saveStateRef = useRef<SaveState>("saved");
  saveStateRef.current = saveState;
  const [mapFocus, setMapFocus] = useState<number | null>(null);
  const templates = useNoteTemplates();
  const inbox = useInbox();
  const inMinecraft = useIsMinecraft();
  const router = useRouter();
  const [appendFor, setAppendFor] = useState<NoteCapture | null>(null);
  // Bumped when a capture is appended to the note that is open: the column remounts and reads it again.
  const [reloadTick, setReloadTick] = useState(0);
  const [saveTpl, setSaveTpl] = useState<NoteVM | null>(null);
  const [sendId, setSendId] = useState<number | null>(null);
  // Bumped when the share dialog closes, so «Enviar a un chat» reads who holds the note again.
  const [shareTick, setShareTick] = useState(0);
  // A card opened from ChatApp (?nota=<id>) for a note this player does not hold: «Sin acceso».
  const [deniedNota, setDeniedNota] = useState(false);
  const [deniedId, setDeniedId] = useState<number | null>(null);
  const pendingNota = useRef<number | null>(null);
  const replaceUrlNext = useRef(false);

  const phone = mode === "m-phone";
  const isHome = view.type === "smart" && view.id === "home";
  const isMap = view.type === "smart" && view.id === "map";
  const isInbox = view.type === "smart" && view.id === "inbox";
  const isTemplates = view.type === "smart" && view.id === "templates";
  const isTrash = view.type === "trash";
  const active = openId != null ? notes.find((n) => n.id === openId) ?? null : null;
  // Wide layout with the details panel open and not much room: the list becomes an overlay.
  const crowd = mode === "m-wide" && panel && !!active && !isHome && !isMap && !isInbox && !isTemplates && !isTrash && size.w < 1400;
  const drawerOpen = drawer && mode !== "m-wide";
  const listIsOverlay = !!active && (mode === "m-compact" || crowd) && !isHome && !isMap && !isInbox && !isTemplates && !isTrash;

  // Drop the drawer / list overlay when the layout stops needing them.
  useEffect(() => {
    if (mode === "m-wide") setDrawer(false);
  }, [mode]);

  const status: "loading" | "error" | "ready" =
    data.isLoading && notes.length === 0 ? "loading" : states.error && notes.length === 0 ? "error" : "ready";

  // One link index for the whole library (RF-20): feeds the panel's Enlaces tab and the Mapa.
  const noteIds = useMemo(() => notes.map((n) => n.id), [notes]);
  const linkIdx = useLinkIndex(noteIds);

  // ---- navigation ----
  const go = useCallback(
    (v: View) => {
      setView(v);
      setMapFocus(null);
      setDrawer(false);
      setListOn(false);
      setMenu(null);
      if (mode === "m-phone" && v.type !== "smart") setOpenId(null);
      if (mode === "m-phone" && v.type === "smart" && (v.id === "all" || v.id === "shared")) setOpenId(null);
    },
    [mode],
  );

  // A note opened from Inicio, the Mapa or the Papelera lands in the list that holds it: Compartidas for
  // what someone else owns, Todas las notas for the rest. A note opened from Compartidas stays there.
  const listFor = useCallback(
    (id: number, v: View): View => {
      const shared = notes.find((n) => n.id === id)?.role !== "owner" && notes.some((n) => n.id === id);
      if (v.type === "trash" || (v.type === "smart" && (v.id === "home" || v.id === "map" || v.id === "inbox"))) {
        return { type: "smart", id: shared ? "shared" : "all" };
      }
      if (shared && v.type !== "smart") return { type: "smart", id: "shared" };
      if (!shared && v.type === "smart" && v.id === "shared") return { type: "smart", id: "all" };
      return v;
    },
    [notes],
  );

  const openNote = useCallback(
    (id: number, fresh = false) => {
      setDeniedNota(false);
      setOpenId(id);
      setSelectTitleId(fresh ? id : null);
      recents.visit(id);
      setListOn(false);
      setDrawer(false);
      setView((v) => listFor(id, v));
    },
    [listFor, recents],
  );

  const stepRecent = useCallback(
    (to: number | null) => {
      if (to == null) return;
      replaceUrlNext.current = true;
      setOpenId(to);
      setSelectTitleId(null);
      setView((v) => listFor(to, v));
    },
    [listFor],
  );

  const openMapFor = useCallback(
    (id: number) => {
      go({ type: "smart", id: "map" });
      setMapFocus(id);
    },
    [go],
  );

  const closePage = useCallback(() => {
    setDeniedNota(false);
    setOpenId(null);
    setListOn(false);
  }, []);

  // The open note lives in the URL as ?nota=<id>, so Back/Forward move between notes and a note can be
  // bookmarked or shared. ChatApp cards link here the same way. The param is read once on mount and
  // resolved when the list loads (a note the player does not hold shows «Sin acceso»).
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("nota");
    if (raw == null) return;
    const id = Number.parseInt(raw, 10);
    if (Number.isInteger(id) && id > 0) {
      pendingNota.current = id;
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("nota");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  // Keep ?nota in step with the open note. push when a different note opens from another state,
  // replace when it closes or when stepping through recents (that has its own back/forward: one history).
  const urlNote = openId ?? (deniedNota ? deniedId : null);
  useEffect(() => {
    if (pendingNota.current != null) return; // deep link not resolved yet
    const raw = new URLSearchParams(window.location.search).get("nota");
    const cur = raw == null ? null : Number.parseInt(raw, 10) || null;
    if (cur === urlNote) {
      replaceUrlNext.current = false;
      return;
    }
    const url = new URL(window.location.href);
    if (urlNote == null) url.searchParams.delete("nota");
    else url.searchParams.set("nota", String(urlNote));
    const href = url.pathname + url.search + url.hash;
    if (urlNote == null || replaceUrlNext.current) {
      window.history.replaceState(window.history.state, "", href);
    } else {
      window.history.pushState(window.history.state, "", href);
    }
    replaceUrlNext.current = false;
  }, [urlNote]);

  // Back/Forward: the URL already changed, so reopen (or close) to match; the effect above then finds
  // nothing to write.
  const popRef = useRef({ notes, openNote, closePage });
  popRef.current = { notes, openNote, closePage };
  useEffect(() => {
    const onPop = () => {
      const raw = new URLSearchParams(window.location.search).get("nota");
      const id = raw == null ? null : Number.parseInt(raw, 10);
      const { notes: ns, openNote: open, closePage: close } = popRef.current;
      if (id == null || !Number.isInteger(id) || id <= 0) return close();
      if (ns.some((n) => n.id === id)) return open(id);
      setOpenId(null);
      setDeniedId(id);
      setDeniedNota(true);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const id = pendingNota.current;
    if (id == null || status !== "ready" || data.isLoading) return;
    pendingNota.current = null;
    if (notes.some((n) => n.id === id)) {
      openNote(id);
      return;
    }
    // Not in the list: the player does not hold it (the server answers 403/404 for strangers).
    go({ type: "smart", id: "all" });
    setOpenId(null);
    setDeniedId(id);
    setDeniedNota(true);
  }, [data.isLoading, go, notes, openNote, status]);

  // ---- creating ----
  const { submit: newNote, isPending: creatingNote } = useGuardedSubmit(async () => {
    const id = await actions.newNote({ folderId: view.type === "folder" ? Number(view.id) : null });
    if (id != null) {
      openNote(id, true);
      toast(t("toast.created"));
    }
  });

  const { submit: openTitle } = useGuardedSubmit(async (title: string) => {
    const found = notes.find((n) => n.title === title);
    if (found) return openNote(found.id);
    const id = await actions.newNote({ title, content: `<h1>${escapeHtml(title)}</h1><p><br></p>` });
    if (id != null) openNote(id);
  });

  // Creating from the link picker must not steal the writer's cursor: the note is made in the
  // background instead of being opened like `openTitle` does.
  const { submit: createLinked } = useGuardedSubmit(async (title: string) => {
    const id = await actions.newNote({ title, content: `<h1>${escapeHtml(title)}</h1><p><br></p>` });
    if (id != null) toast(t("editor.createLinked", { title }));
  });

  const { submit: pickTemplate } = useGuardedSubmit(async (tpl: { name: string; content: string }) => {
    const id = await actions.newNote({ title: tpl.name, content: tpl.content });
    if (id != null) openNote(id);
  });

  const captureNote = useCallback(
    async (init: { title: string; content: string }) => {
      const id = await actions.newNote(init);
      if (id == null) return false;
      openNote(id);
      toast(t("toast.created"));
      return true;
    },
    [actions, openNote, t],
  );

  // ---- Bandeja (RF-60, RF-61) ----
  // One entry for the capture box on Inicio and the Bandeja and for the in-game quick capture.
  const addCapture = useCallback(
    async (text: string, withLocation: boolean) => {
      const ok = await inbox.add(text, withLocation);
      if (ok) {
        toast(
          t("capture.savedToInbox"),
          "success",
          4000,
          isHome || isInbox ? undefined : { action: { label: t("inbox.seeAll"), onAction: () => go({ type: "smart", id: "inbox" }) } },
        );
      }
      return ok;
    },
    [go, inbox, isHome, isInbox, t],
  );

  const convertCapture = useCallback(
    async (c: NoteCapture) => {
      const id = await inbox.convert(c);
      if (id == null) return;
      await actions.refetchNotes();
      toast(t("inbox.converted"));
      openNote(id);
    },
    [actions, inbox, openNote, t],
  );

  const appendCapture = useCallback(
    async (documentId: number) => {
      if (!appendFor) return;
      if (openId === documentId) {
        // The open note remounts after the append. Opening the picker blurred the editor, which
        // sent its pending text; wait for that save to land so no keystroke is lost.
        for (let i = 0; i < 40 && saveStateRef.current === "saving"; i++)
          await new Promise((r) => setTimeout(r, 200));
        if (saveStateRef.current !== "saved") {
          toast(t("inbox.appendWaitSave"), "warn");
          return;
        }
      }
      const result = await inbox.append(appendFor, documentId);
      if (result === "error") return;
      // «conflict»: the note moved, the capture stays in the picker's list for another try.
      await actions.refetchNotes();
      if (result !== "ok") return;
      setAppendFor(null);
      if (openId === documentId) setReloadTick((k) => k + 1);
      const title = notes.find((n) => n.id === documentId)?.title || t("list.untitled");
      toast(t("inbox.appended", { title }), "success", 6000, {
        action: { label: t("inbox.open"), onAction: () => openNote(documentId) },
      });
    },
    [actions, appendFor, inbox, notes, openId, openNote, t],
  );

  // ---- note actions ----
  const reportBulk = useCallback(
    (r: BulkResult<number>) => {
      if (r.failed.length || r.skipped.length) {
        toast(t("bulk.resultFailed", { done: r.done.length, total: r.total, failed: r.failed.length }), "warn");
      } else if (r.total) {
        toast(t("bulk.result", { done: r.done.length, total: r.total }));
      }
    },
    [t],
  );

  const trashNote = useCallback(
    async (n: NoteVM) => {
      const ok = await actions.deleteNote(n.id);
      if (!ok) return;
      recents.forget(n.id);
      if (openId === n.id) closePage();
      toast(t("toast.trashed"), "success", 6000, {
        action: { label: t("common.restore"), onAction: () => void actions.restoreNote(n.id) },
      });
    },
    [actions, closePage, openId, recents, t],
  );

  // «Dejar de ver esta nota»: a sharee drops the note. The owner's copy is untouched.
  // Undoable: the row leaves Compartidas now, the request goes out when the toast lapses unless
  // Deshacer was pressed. A failed request puts the row back (the data layer shows the error toast).
  const latest = useRef({ openId, closePage, forget: recents.forget, leaveNote: actions.leaveNote });
  latest.current = { openId, closePage, forget: recents.forget, leaveNote: actions.leaveNote };
  const unhideLeaving = useCallback((id: number) => {
    setLeaving((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);
  const leave = useCallback(
    (n: NoteVM) => {
      if (pendingLeave.current.has(n.id)) return;
      setLeaving((prev) => new Set(prev).add(n.id));
      const timer = setTimeout(async () => {
        const cur = latest.current;
        const ok = await cur.leaveNote(n.id);
        pendingLeave.current.delete(n.id);
        unhideLeaving(n.id);
        if (!ok) return;
        cur.forget(n.id);
        if (latest.current.openId === n.id) latest.current.closePage();
      }, LEAVE_UNDO_MS);
      pendingLeave.current.set(n.id, timer);
      toast(t("share.left", { title: n.title || t("list.untitled") }), "info", LEAVE_UNDO_MS, {
        action: {
          label: t("share.undo"),
          onAction: () => {
            const pending = pendingLeave.current.get(n.id);
            if (pending === undefined) return;
            clearTimeout(pending);
            pendingLeave.current.delete(n.id);
            unhideLeaving(n.id);
          },
        },
      });
    },
    [t, unhideLeaving],
  );

  const duplicate = useCallback(
    async (n: NoteVM) => {
      const res = await DocumentsService.getDocument(n.id);
      // Falling back to an empty body would copy the note with its text silently dropped.
      if (!res.success || !res.data) {
        toast(res.userMessage ?? t("toast.duplicateError"), "error");
        return;
      }
      const id = await actions.newNote({
        title: t("page.copyTitle", { title: n.title }),
        content: res.data.content ?? `<h1>${escapeHtml(n.title)}</h1><p><br></p>`,
        // The folder is the owner's: a copy of someone else's note starts at the root.
        folderId: n.role === "owner" ? n.folderId : null,
      });
      if (id != null) toast(t("toast.duplicated"));
    },
    [actions, t],
  );

  const colorItems = useCallback(
    (cur: MarkerKey | null, apply: (m: MarkerKey | null) => void): MenuState["items"] => [
      { head: true, label: t("page.color") },
      { label: t("colors.none"), dab: "none", on: cur === null, onClick: () => apply(null) },
      ...MARKER_KEYS.map((k) => ({ label: t(`colors.${k}`), dab: k, on: cur === k, onClick: () => apply(k) })),
    ],
    [t],
  );

  const colorMenu = useCallback(
    (n: NoteVM, pos: Pos) => {
      const cur = markerOfType((n as { type?: number | null }).type);
      setMenu({ ...pos, items: colorItems(cur, (m) => void actions.setMarker(n.id, m)) });
    },
    [actions, colorItems],
  );

  const noteMenu = useCallback(
    (n: NoteVM, pos: Pos, extra: MenuItem[] = []) => {
      if (n.role !== "owner") {
        // A sharee keeps a copy, reads, or leaves: pin, move, colour, tags and the trash are the owner's.
        setMenu({
          ...pos,
          items: [
            { icon: "file-text", label: t("contextMenu.open"), onClick: () => openNote(n.id) },
            { icon: "user-plus", label: t("common.share"), onClick: () => setShareId(n.id) },
            { icon: "share", label: t("sendChat.menu"), onClick: () => setSendId(n.id) },
            { sep: true },
            { icon: "copy", label: t("contextMenu.duplicate"), onClick: () => void duplicate(n) },
            { icon: "layers", label: t("templates.saveAs"), onClick: () => setSaveTpl(n) },
            ...(extra.length ? [{ sep: true }, ...extra] : []),
            { sep: true },
            { icon: "log-out", label: t("share.leave"), danger: true, onClick: () => void leave(n) },
          ],
        });
        return;
      }
      const cur = markerOfType((n as { type?: number | null }).type);
      setMenu({
        ...pos,
        items: [
          { icon: "file-text", label: t("contextMenu.open"), onClick: () => openNote(n.id) },
          { icon: "user-plus", label: t("common.share"), onClick: () => setShareId(n.id) },
          { icon: "share", label: t("sendChat.menu"), onClick: () => setSendId(n.id) },
          { sep: true },
          {
            icon: "pin",
            label: n.pinned ? t("contextMenu.unpin") : t("contextMenu.pin"),
            onClick: () => void actions.setPinned(n.id, !n.pinned),
          },
          {
            icon: "folder",
            label: t("page.moveTo"),
            onClick: () => setMoveDlg({ ids: [n.id], subject: n.title || t("list.untitled"), current: n.folderId ?? null }),
          },
          {
            icon: "tag",
            label: t("page.tag"),
            onClick: () => setTagPick({ noteId: n.id, pos }),
          },
          {
            icon: "swatch",
            label: t("page.color"),
            hint: t(`colors.${cur ?? "none"}`),
            // Reopen as the colour menu once this one has closed itself.
            onClick: () => window.setTimeout(() => colorMenu(n, pos), 0),
          },
          { sep: true },
          { icon: "copy", label: t("contextMenu.duplicate"), onClick: () => void duplicate(n) },
          { icon: "layers", label: t("templates.saveAs"), onClick: () => setSaveTpl(n) },
          ...(extra.length ? [{ sep: true }, ...extra] : []),
          { sep: true },
          { icon: "trash", label: t("page.moveToTrash"), danger: true, onClick: () => void trashNote(n) },
        ],
      });
    },
    [actions, colorMenu, duplicate, leave, openNote, t, trashNote],
  );

  // ---- derived lists ----
  const viewNotes = useMemo(() => {
    // Todas las notas, folders and tags hold what the player owns; Compartidas holds the rest, never both.
    const isSharedView = view.type === "smart" && view.id === "shared";
    let arr = listNotes.filter((n) => (n.role === "owner") !== isSharedView);
    if (view.type === "folder") {
      const set = descendants(folders, Number(view.id));
      arr = arr.filter((n) => n.folderId != null && set.has(n.folderId));
    } else if (view.type === "tag") {
      arr = arr.filter((n) => n.tags.includes(Number(view.id)));
    }
    if (sort === "updated") arr.sort((a, b) => b.updatedMs - a.updatedMs);
    else if (sort === "created") arr.sort((a, b) => b.createdMs - a.createdMs);
    else arr.sort((a, b) => a.title.localeCompare(b.title));
    return arr;
  }, [listNotes, folders, view, sort]);

  const listKind: ListKind =
    view.type === "folder" ? "folder" : view.type === "tag" ? "tag" : view.type === "smart" && view.id === "shared" ? "shared" : "all";
  const listTitle =
    view.type === "folder"
      ? folders.find((f) => f.id === Number(view.id))?.name ?? t("folders.title")
      : view.type === "tag"
        ? `#${tags.find((x) => x.id === Number(view.id))?.label ?? ""}`
        : listKind === "shared"
          ? t("shell.shared")
          : t("shell.all");

  // ---- commands + keys ----
  const commands: Command[] = [
    { id: "new", label: t("commands.newNote"), icon: "plus", kbd: "Ctrl Alt N", run: () => void newNote() },
    { id: "tpl", label: t("commands.fromTemplate"), icon: "layers", run: () => setModal("templates") },
    {
      id: "theme",
      label: t("commands.toggleTheme"),
      icon: theme.theme === "dark" ? "sun" : "moon",
      run: theme.toggleTheme,
    },
    ...(active
      ? [
          // Pinning is the owner's; the details panel is for anyone who can read the note.
          ...(active.role === "owner"
            ? [
                {
                  id: "pin",
                  label: t("commands.togglePin"),
                  icon: "pin" as const,
                  run: () => void actions.setPinned(active.id, !active.pinned),
                },
              ]
            : []),
          { id: "panel", label: t("commands.toggleDetails"), icon: "info" as const, kbd: "Ctrl \\", run: () => setPanel((p) => !p) },
        ]
      : []),
    // Navigation: the same calls the sidebar makes.
    { id: "go-home", label: t("shell.home"), icon: "home", run: () => go({ type: "smart", id: "home" }) },
    { id: "go-inbox", label: t("shell.inbox"), icon: "inbox", run: () => go({ type: "smart", id: "inbox" }) },
    { id: "go-all", label: t("shell.all"), icon: "file", run: () => go({ type: "smart", id: "all" }) },
    { id: "go-shared", label: t("shell.shared"), icon: "users", run: () => go({ type: "smart", id: "shared" }) },
    { id: "go-map", label: t("shell.map"), icon: "network", run: () => go({ type: "smart", id: "map" }) },
    { id: "go-templates", label: t("templates.title"), icon: "layers", run: () => go({ type: "smart", id: "templates" }) },
    { id: "go-trash", label: t("shell.trash"), icon: "trash", run: () => go({ type: "trash", id: "trash" }) },
    {
      id: "go-settings",
      label: t("shell.settings"),
      icon: "settings",
      run: () => {
        setDrawer(false);
        setModal("settings");
      },
    },
  ];

  useShortcuts(root, {
    search: () => setModal((m) => (m === "cmdk" ? null : "cmdk")),
    newNote: () => void newNote(),
    splitToggle: () => active && setPanel((p) => !p),
    back: () => stepRecent(recents.back()),
    forward: () => stepRecent(recents.forward()),
    escape: () => {
      if (drawer) setDrawer(false);
      else if (listOn) setListOn(false);
    },
  });

  const skipToMain = () => {
    const main = document.getElementById("nt-main");
    const all = main?.querySelectorAll<HTMLElement>('textarea,input,button,a[href],[contenteditable="true"]') ?? [];
    for (const el of Array.from(all)) {
      if ((el as HTMLButtonElement).disabled || el.offsetParent === null) continue;
      el.focus();
      return;
    }
  };

  const sync: SyncState = states.offline
    ? "offline"
    : saveState === "saving"
      ? "saving"
      : saveState === "error" || saveState === "toolarge" || saveState === "conflict"
        ? "error"
        : "ok";

  const folderActions = useMemo(
    () => ({
      create: async (n: string, color: string, parentId: number | null) => {
        const ok = await actions.createFolder(n, color, parentId);
        if (ok) toast(t("toast.folderCreated"), "info");
        return ok;
      },
      update: (id: number, d: { name?: string; color?: string; parentId?: number | null }) => actions.updateFolder(id, d),
      remove: async (id: number) => {
        const gone = descendants(folders, id);
        const ok = await actions.deleteFolder(id);
        if (ok) {
          if (view.type === "folder" && gone.has(Number(view.id))) go({ type: "smart", id: "all" });
          toast(t("toast.folderDeleted"), "info");
        }
        return ok;
      },
    }),
    [actions, folders, go, t, view],
  );

  const tagActions = useMemo(
    () => ({
      create: async (label: string, color: string) => {
        const ok = await actions.createTag(label, color);
        if (ok) toast(t("toast.tagCreated"), "info");
        return ok;
      },
      update: (id: number, d: { label?: string; color?: string }) => actions.updateTag(id, d),
      remove: async (id: number) => {
        const ok = await actions.deleteTag(id);
        if (ok) {
          if (view.type === "tag" && Number(view.id) === id) go({ type: "smart", id: "all" });
          toast(t("toast.tagDeleted"), "info");
        }
        return ok;
      },
    }),
    [actions, go, t, view],
  );

  const linksData: LinksData = {
    index: linkIdx.index,
    loading: linkIdx.loading,
    failed: linkIdx.failed,
    onRetry: () => void linkIdx.refresh(),
    notes,
    onOpenNote: (id) => openNote(id),
    onCreate: (title) => void createLinked(title),
    onOpenMap: openMapFor,
  };

  const shareNote = shareId != null ? notes.find((n) => n.id === shareId) : undefined;
  const sendNote = sendId != null ? notes.find((n) => n.id === sendId) : undefined;
  const tagNote = tagPick ? notes.find((n) => n.id === tagPick.noteId) : undefined;
  const rootCls = [
    "nt-app relative flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 overflow-hidden bg-nt-desk font-nt text-[14px] leading-[1.45] text-nt-ink outline-none",
    mode,
    phone ? "flex-col" : "",
    crowd ? "crowd" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const showList = !isHome && !isMap && !isInbox && !isTemplates && !isTrash && !states.sessionEnded;
  const showDenied = deniedNota && !active;
  const hasPage = showList && (!!active || showDenied);

  return (
    <div
      ref={setRootEl}
      className={rootCls}
      data-theme={theme.theme}
      style={theme.rootStyle}
      tabIndex={-1}
      onClickCapture={(e) => openCardLinkInPlace(e, inMinecraft, router.push)}
    >
      <button
        type="button"
        onClick={skipToMain}
        className="absolute left-3 top-2 z-[300] h-9 rounded-lg bg-nt-btn px-3.5 font-bold text-nt-btn-ink opacity-0 pointer-events-none focus:pointer-events-auto focus:opacity-100"
      >
        {t("shell.skip")}
      </button>

      <Sidebar
        folders={folders}
        tags={tags}
        notes={listNotes}
        trashCount={trash.length}
        inboxCount={inbox.count}
        view={view}
        go={go}
        drawer={drawerOpen}
        onOpenDrawer={() => setDrawer(true)}
        onCloseDrawer={() => setDrawer(false)}
        onNew={() => void newNote()}
        newBusy={creatingNote}
        onSearch={() => {
          setDrawer(false);
          setModal("cmdk");
        }}
        onSettings={() => {
          setDrawer(false);
          setModal("settings");
        }}
        settingsOpen={modal === "settings"}
        onMoveNote={(id, folderId) => {
          void actions.moveNote(id, folderId).then((ok) => ok && toast(t("move.done")));
        }}
        folderActions={folderActions}
        tagActions={tagActions}
        sync={sync}
      />

      <div id="nt-main" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        {states.offline && <OfflineBand onRetry={states.retry} />}
        <div className="relative flex min-h-0 flex-1">
          {states.sessionEnded ? (
            <div className="min-h-0 flex-1 overflow-y-auto bg-nt-paper">
              <SessionEndedState onRelogin={() => void signIn("boffmedia")} />
            </div>
          ) : isHome ? (
            <HomeView
              notes={notes}
              folders={folders}
              name={name}
              status={status}
              busy={creatingNote}
              onRetry={states.retry}
              onOpen={openNote}
              onCreate={captureNote}
              onNew={() => void newNote()}
              onTemplates={() => setModal("templates")}
              onGoAll={() => go({ type: "smart", id: "all" })}
              onGoShared={() => go({ type: "smart", id: "shared" })}
              inbox={inbox}
              onAddCapture={addCapture}
              onConvertCapture={(c) => void convertCapture(c)}
              onAppendCapture={setAppendFor}
              onGoInbox={() => go({ type: "smart", id: "inbox" })}
            />
          ) : isInbox ? (
            <InboxView
              inbox={inbox}
              onAdd={addCapture}
              onConvert={(c) => void convertCapture(c)}
              onAppend={setAppendFor}
            />
          ) : isMap ? (
            <MapView
              key={mapFocus ?? "all"}
              notes={notes}
              folders={folders}
              index={linkIdx.index}
              loading={linkIdx.loading}
              failed={linkIdx.failed}
              onRetry={() => void linkIdx.refresh()}
              focusId={mapFocus}
              onOpenNote={(id) => openNote(id)}
              onCreate={(title) => void createLinked(title)}
            />
          ) : isTemplates ? (
            <TemplatesView
              templates={templates}
              onUse={(tpl) => void pickTemplate(tpl)}
            />
          ) : isTrash ? (
            <TrashView
              notes={trash}
              retentionDays={trashRetentionDays}
              folders={folders}
              status={status}
              onRetry={states.retry}
              onRestore={(n) => void actions.restoreNote(n.id).then((ok) => ok && toast(t("toast.restoredNote"), "info"))}
              onPurge={setPurge}
            />
          ) : (
            <>
              <div
                className={
                  listIsOverlay
                    ? listOn
                      ? "absolute inset-y-0 left-0 z-[18] flex min-h-0 shadow-[var(--nt-shadow)]"
                      : "hidden"
                    : "flex min-h-0"
                }
              >
                <NoteList
                  notes={viewNotes}
                  kind={listKind}
                  title={listTitle}
                  folders={folders}
                  tags={tags}
                  status={status}
                  onRetry={states.retry}
                  sort={sort}
                  onSort={setSort}
                  activeId={openId}
                  overlay={listIsOverlay}
                  onOpen={(id) => openNote(id)}
                  onNew={() => void newNote()}
                  newBusy={creatingNote}
                  onMenu={noteMenu}
                  onOpenDrawer={() => setDrawer(true)}
                  selectionResetKey={selectionKey}
                  onBulkMove={(ids) =>
                    setMoveDlg({ ids, subject: t("bulk.selected", { count: ids.length }) })
                  }
                  onBulkPin={async (ids, pinned) => reportBulk(await bulk.setPinned(ids, pinned))}
                  onBulkTrash={async (ids) => {
                    const r = await bulk.trash(ids);
                    ids.filter((id) => r.done.includes(id)).forEach((id) => recents.forget(id));
                    if (openId != null && r.done.includes(openId)) closePage();
                    reportBulk(r);
                    setSelectionKey((k) => k + 1);
                  }}
                />
              </div>
              <div
                className={`relative flex min-h-0 min-w-0 flex-1 bg-nt-paper m-phone:absolute m-phone:inset-0 m-phone:z-[15] ${
                  hasPage ? "" : "m-phone:hidden"
                }`}
              >
                {showDenied ? (
                  <div className="min-w-0 flex-1 overflow-y-auto">
                    <DeniedState
                      onRemove={
                        deniedId != null && recents.recents.includes(deniedId)
                          ? () => {
                              recents.forget(deniedId);
                              closePage();
                            }
                          : undefined
                      }
                      onAll={closePage}
                    />
                  </div>
                ) : (
                <EditorColumn
                  key={`ec-${reloadTick}`}
                  active={active}
                  notes={notes}
                  folders={folders}
                  tags={tags}
                  reading={theme.reading}
                  width={theme.width}
                  marker={theme.marker}
                  offline={states.offline}
                  nav={{
                    canBack: recents.canBack,
                    canForward: recents.canForward,
                    onBack: () => stepRecent(recents.back()),
                    onForward: () => stepRecent(recents.forward()),
                    onClosePage: closePage,
                    onToggleList: () => setListOn((o) => !o),
                    listOpen: listOn,
                  }}
                  panelOn={panel}
                  onTogglePanel={() => setPanel((p) => !p)}
                  selectTitle={!!active && selectTitleId === active.id}
                  onSave={async (id, html, title, baseRevision) => {
                    const res = await actions.saveNote(id, { content: html, title, baseRevision });
                    if (res.ok) linkIdx.noteSaved(id, html);
                    return res;
                  }}
                  onShare={(n) => setShareId(n.id)}
                  onLeave={(n) => void leave(n)}
                  links={linksData}
                  onRestored={states.retry}
                  onSaveState={setSaveState}
                  onTogglePin={(n) => void actions.setPinned(n.id, !n.pinned)}
                  onMenu={noteMenu}
                  onMove={(n) => setMoveDlg({ ids: [n.id], subject: n.title || t("list.untitled"), current: n.folderId ?? null })}
                  onColor={colorMenu}
                  onAddTag={(n, pos) => setTagPick({ noteId: n.id, pos })}
                  onRemoveTag={(id, tagId) => void actions.toggleTag(id, tagId)}
                  onOpenTitle={(title) => void openTitle(title)}
                  onCreateLinked={(title) => void createLinked(title)}
                  onRemoveDenied={() => {
                    if (openId != null) recents.forget(openId);
                    closePage();
                  }}
                  onRelogin={() => void signIn("boffmedia")}
                  onNew={() => void newNote()}
                  newBusy={creatingNote}
                  onOpenTemplates={() => setModal("templates")}
                />
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <TabBar
        active={isInbox ? "inbox" : isHome ? "home" : "all"}
        onHome={() => go({ type: "smart", id: "home" })}
        onAll={() => go({ type: "smart", id: "all" })}
        onNew={() => void newNote()}
        newBusy={creatingNote}
        onSearch={() => setModal("cmdk")}
        onInbox={() => go({ type: "smart", id: "inbox" })}
      />

      {modal === "cmdk" && (
        <CommandPalette
          notes={notes}
          folders={folders}
          tags={tags}
          commands={commands}
          onClose={() => setModal(null)}
          onOpenNote={(id) => {
            setModal(null);
            openNote(id);
          }}
          onOpenFolder={(id) => {
            setModal(null);
            go({ type: "folder", id });
          }}
          onOpenTag={(id) => {
            setModal(null);
            go({ type: "tag", id });
          }}
          onCreate={(title) => {
            setModal(null);
            void openTitle(title);
          }}
        />
      )}
      {modal === "templates" && (
        <TemplatePicker
          own={templates.list}
          onClose={() => setModal(null)}
          onPick={(tpl) => {
            setModal(null);
            void pickTemplate(tpl);
          }}
        />
      )}
      {saveTpl && (
        <TemplateNameDialog
          title={t("templates.saveAs")}
          hint={t("templates.saveHint")}
          initialName={saveTpl.title || t("templates.untitled")}
          submitLabel={t("templates.saveAction")}
          onSubmit={(nm) => templates.create(nm, saveTpl.id)}
          onClose={() => setSaveTpl(null)}
        />
      )}
      {modal === "settings" && <TweaksPanel trashDays={trashRetentionDays ?? trashDays(trash)} onClose={() => setModal(null)} />}

      {moveDlg && (
        <MoveDialog
          folders={folders}
          subject={moveDlg.subject}
          currentFolderId={moveDlg.current}
          busy={moveBusy}
          onClose={() => setMoveDlg(null)}
          onPick={async (folderId) => {
            setMoveBusy(true);
            if (moveDlg.ids.length === 1) {
              const ok = await actions.moveNote(moveDlg.ids[0], folderId);
              if (ok) toast(t("move.done"));
              setMoveBusy(false);
              if (ok) setMoveDlg(null);
              return;
            }
            const r = await bulk.move(moveDlg.ids, folderId);
            setMoveBusy(false);
            reportBulk(r);
            setMoveDlg(null);
            setSelectionKey((k) => k + 1);
          }}
        />
      )}

      {sendNote && (
        <SendToChat
          note={sendNote}
          offline={states.offline}
          shareTick={shareTick}
          onShare={() => setShareId(sendNote.id)}
          onClose={() => setSendId(null)}
        />
      )}

      {shareNote && (
        <ShareDialog
          note={shareNote}
          offline={states.offline}
          actions={actions}
          onClose={() => {
            setShareId(null);
            setShareTick((n) => n + 1);
          }}
        />
      )}

      {purge && (
        <ConfirmDialog
          kind="purge"
          name={purge.title || t("list.untitled")}
          busy={purgeBusy}
          onClose={() => setPurge(null)}
          onConfirm={async () => {
            setPurgeBusy(true);
            const ok = await actions.purgeNote(purge.id);
            setPurgeBusy(false);
            if (ok) {
              setPurge(null);
              toast(t("toast.purged"), "info");
            }
          }}
        />
      )}

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
      {tagPick && tagNote && (
        <TagPicker
          tags={tags}
          current={tagNote.tags}
          x={tagPick.pos.x}
          y={tagPick.pos.y}
          onClose={() => setTagPick(null)}
          onToggle={(tagId) => void actions.toggleTag(tagNote.id, tagId)}
          onCreate={async (label) => {
            if (await actions.createTag(label)) toast(t("toast.tagCreated"), "info");
          }}
        />
      )}

      {appendFor && (
        <AppendPicker
          capture={appendFor}
          notes={notes}
          openId={openId}
          busy={inbox.busy.has(appendFor.id)}
          onPick={(id) => void appendCapture(id)}
          onClose={() => setAppendFor(null)}
        />
      )}
      {inMinecraft && <QuickCaptureHost onAdd={addCapture} />}

      <ToastHost />
    </div>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
