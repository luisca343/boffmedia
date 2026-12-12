"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";
import type { NoteFolder, NoteTag } from "@boffmedia/shared";
import {
  DeniedState,
  ErrorState,
  PageSkeleton,
  SessionEndedState,
} from "./StateViews";
import { TopNav } from "./TopNav";
import { Button, Dab, Icon, IconButton, MiniTag, type IconName, type MenuItem } from "./ui";
import { useNoteContent } from "../_hooks/useNoteContent";
import { useTurn } from "../_hooks/useTurn";
import type { SaveResult } from "../_hooks/useNotesData";
import { toast } from "./ui";
import { extractTitle, wordCount } from "../_utils/content";
import { MARKERS, markerOfType, type MarkerKey } from "../_utils/colors";
import { htmlToMarkdown, markdownFilename } from "../_utils/htmlToMarkdown";
import { dimensionLabel } from "../_utils/cards";
import type { NoteVM } from "../_types";
import type { Reading, Width } from "../_hooks/useNotesTheme";

// The CKEditor bundle touches window at module scope — client-render only.
const NotesEditor = dynamic(() => import("./editor/NotesEditor"), {
  ssr: false,
});

/** The API refuses a body above 65535 bytes (D5): check here so the player is told before the call. */
export const MAX_NOTE_BYTES = 65535;

export type SaveState =
  | "saved"
  | "saving"
  | "error"
  | "offline"
  | "toolarge"
  | "conflict";

type Pos = { x: number; y: number };

export interface PaneNav {
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onClosePage: () => void;
  onToggleList: () => void;
  listOpen: boolean;
}

export interface PaneHandlers {
  /**
   * Saves from `baseRevision`. `ok` keeps going; `conflict` (409) keeps the text and offers to reload;
   * anything else keeps the text and shows Reintentar.
   */
  onSave: (
    id: number,
    html: string,
    title: string,
    baseRevision?: number,
  ) => Promise<SaveResult>;
  /** Owner and sharees: open Compartir (only the owner can change anything in it). */
  onShare: (n: NoteVM) => void;
  /** A sharee drops the note: «Dejar de ver esta nota». */
  onLeave: (n: NoteVM) => void;
  onTogglePin: (n: NoteVM) => void;
  /** `extra` items are added to the note menu before its trash entry (the page's own actions). */
  onMenu: (n: NoteVM, pos: Pos, extra?: MenuItem[]) => void;
  onMove: (n: NoteVM) => void;
  onColor: (n: NoteVM, pos: Pos) => void;
  onAddTag: (n: NoteVM, pos: Pos) => void;
  onRemoveTag: (id: number, tagId: number) => void;
  onOpenTitle: (title: string) => void;
  onCreateLinked: (title: string) => void;
}

interface NotePaneProps extends PaneHandlers {
  note: NoteVM;
  notes: NoteVM[];
  tags: NoteTag[];
  folders: NoteFolder[];
  reading: Reading;
  width: Width;
  /** The rotulador colour from Ajustes (theme.marker). */
  marker: MarkerKey;
  offline: boolean;
  nav: PaneNav;
  panelOn: boolean;
  onTogglePanel: () => void;
  /** A blank note was just made: select its title so typing replaces it. */
  selectTitle: boolean;
  /** Latest HTML (on load and after each save) for the details panel's outline. */
  onContent: (html: string) => void;
  onWords: (words: number) => void;
  onSaveState: (s: SaveState) => void;
  onRemoveDenied: () => void;
  onRelogin: () => void;
}

const STATUS_ICON: Record<SaveState, IconName> = {
  saved: "check",
  saving: "refresh",
  error: "alert",
  offline: "wifi-off",
  toolarge: "alert",
  conflict: "alert",
};

export function NotePane(props: NotePaneProps) {
  const t = useTranslations("notas");
  const inGame = useIsMinecraft();
  const { note, tags, folders } = props;
  const {
    note: first,
    isLoading,
    problem: loadProblem,
    refetch,
  } = useNoteContent(note.id);
  // The turno (RF-35): who may write now, the newest copy of the body, and the revision saves start from.
  const turn = useTurn(note.id, first);
  const loaded = turn.doc ?? first;
  const problem = loadProblem ?? turn.problem;
  const tr = useRef(turn);
  tr.current = turn;
  const role = loaded?.role ?? note.role;
  const owner = role === "owner";
  const viewer = role === "viewer";
  // «Pasar el turno»: the holder handed it over, so the page stays read-only until they ask to write again.
  const [passed, setPassed] = useState(false);
  const readOnly = viewer || !!turn.blockedBy || passed;
  const [save, setSave] = useState<SaveState>("saved");
  const [wc, setWc] = useState(0);
  const pane = useRef<HTMLElement>(null);
  const pending = useRef<string | null>(null);
  const seq = useRef(0);
  const cb = useRef(props);
  cb.current = props;

  // Folder, colour, tags and pin belong to the owner: a sharee has none of them in their own tree.
  const folder = owner
    ? folders.find((f) => f.id === note.folderId)
    : undefined;
  const noteTags = owner
    ? (note.tags
        .map((id) => tags.find((x) => x.id === id))
        .filter(Boolean) as NoteTag[])
    : [];
  const marker = markerOfType((note as { type?: number | null }).type);

  const setState = useCallback((s: SaveState) => {
    setSave(s);
    cb.current.onSaveState(s);
  }, []);

  // Whoever asked for the turno hears when it frees up.
  const waited = useRef<{ name: string; asked: boolean } | null>(null);
  useEffect(() => {
    if (turn.blockedBy)
      waited.current = { name: turn.blockedBy.name, asked: turn.requested };
    else if (waited.current) {
      if (waited.current.asked && !viewer)
        toast(t("share.turnFree", { name: waited.current.name }), "success");
      waited.current = null;
    }
  }, [turn.blockedBy, turn.requested, viewer, t]);

  // Word count + the page's copy of the body (details panel outline).
  useEffect(() => {
    if (loaded?.content != null) {
      setWc(wordCount(loaded.content));
      props.onWords(wordCount(loaded.content));
      props.onContent(loaded.content);
    }
  }, [loaded?.content, note.id]);

  const send = useCallback(
    async (html: string) => {
      pending.current = html;
      cb.current.onContent(html);
      if (new TextEncoder().encode(html).length > MAX_NOTE_BYTES)
        return setState("toolarge");
      if (cb.current.offline) return setState("offline");
      // Waiting for the writer to choose after a 409: the text stays in `pending`, nothing is sent.
      if (tr.current.conflict) return setState("conflict");
      const mine = ++seq.current;
      setState("saving");
      const res = await cb.current.onSave(
        note.id,
        html,
        extractTitle(html) || t("editor.untitled"),
        tr.current.baseRevision(),
      );
      if (mine !== seq.current) return; // a newer save is in flight and owns the status
      if (res.ok) {
        pending.current = null;
        tr.current.noteSaved(res.revision);
        setState("saved");
      } else if (res.conflict) {
        tr.current.setConflict(true);
        setState("conflict");
      } else setState("error");
    },
    [note.id, setState, t],
  );

  // «Guardar el mío encima»: take the server's revision and send the kept text again.
  const overwrite = useCallback(async () => {
    if (!(await tr.current.refreshRevision()))
      return toast(t("share.reloadFailed"), "error");
    if (pending.current != null) void send(pending.current);
    else setState("saved");
  }, [send, setState, t]);

  // «Cargar la versión nueva»: drop the kept text and show the server's.
  const reloadNew = useCallback(async () => {
    if (!(await tr.current.reload()))
      return toast(t("share.reloadFailed"), "error");
    pending.current = null;
    setState("saved");
  }, [setState, t]);

  // Back online: send what was typed while the connection was down.
  useEffect(() => {
    if (!props.offline && pending.current != null && save === "offline")
      void send(pending.current);
  }, [props.offline, save, send]);

  const onDirty = useCallback(() => {
    tr.current.touch();
    // A change made without a focus event (slash menu, paste) still takes the turno.
    if (!tr.current.mine) void tr.current.acquire();
    setState(cb.current.offline ? "offline" : "saving");
  }, [setState]);

  const linkTargets = useCallback(
    () =>
      props.notes
        .filter((n) => n.id !== note.id)
        .map((n) => n.title)
        .filter(Boolean),
    [props.notes, note.id],
  );

  // A new note opens with its title selected.
  useEffect(() => {
    if (!props.selectTitle || loaded?.content == null) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const h1 = pane.current?.querySelector<HTMLElement>(".nt-doc h1");
      if (h1) {
        window.clearInterval(timer);
        h1.closest<HTMLElement>('[contenteditable="true"]')?.focus();
        const range = document.createRange();
        range.selectNodeContents(h1);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      } else if (++tries > 40) window.clearInterval(timer);
    }, 100);
    return () => window.clearInterval(timer);
  }, [props.selectTitle, loaded?.content, note.id]);

  const statusText = viewer
    ? t("share.readOnly")
    : turn.blockedBy
      ? t("share.editingStatus", { name: turn.blockedBy.name })
      : save === "conflict"
        ? t("page.conflictStatus")
        : save === "saving"
          ? t("page.saving")
          : save === "error"
            ? t("page.saveError")
            : save === "offline"
              ? t("page.offlinePending")
              : save === "toolarge"
                ? t("page.tooLarge")
                : t("page.saved");
  const bad =
    !readOnly &&
    (save === "error" ||
      save === "offline" ||
      save === "toolarge" ||
      save === "conflict");
  const statusIcon: IconName = viewer
    ? "eye"
    : turn.blockedBy
      ? "pencil"
      : STATUS_ICON[save];
  const ownerName = note.ownerName ?? "";
  const readMin = Math.max(1, Math.round(wc / 200));
  // Exportar (RF-51, RF-52): read actions, so every role that can open the note has them.
  const exportItems = (): MenuItem[] => {
    const html = loaded?.content;
    if (html == null) return [];
    const markdownOpts = {
      imageNote: t("export.imageSkipped"),
      locationLabel: t("export.location"),
      dimensionName: (d: string) => {
        const id = d.startsWith("minecraft:") ? d.slice("minecraft:".length) : d;
        return id === "overworld"
          ? t("inbox.dimOverworld")
          : id === "the_nether"
            ? t("inbox.dimNether")
            : id === "the_end"
              ? t("inbox.dimEnd")
              : dimensionLabel(d);
      },
    };
    return [
      { head: true, label: t("export.heading") },
      // The game's browser has no downloads folder: there the export is the clipboard.
      inGame
        ? {
            icon: "copy",
            label: t("export.copyText"),
            onClick: () => {
              const md = htmlToMarkdown(html, markdownOpts);
              navigator.clipboard.writeText(md).then(
                () => toast(t("export.copied")),
                () => toast(t("export.copyFailed"), "error"),
              );
            },
          }
        : {
            icon: "download",
            label: t("export.markdown"),
            onClick: () => {
              try {
                const md = htmlToMarkdown(html, markdownOpts);
                const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = markdownFilename(
                  extractTitle(html) || note.title,
                  t("export.fallbackName"),
                );
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
              } catch {
                toast(t("export.failed"), "error");
              }
            },
          },
      {
        icon: "printer",
        label: t("export.print"),
        // Let the menu close first so it is not in the printed page.
        onClick: () => {
          window.setTimeout(() => {
            try {
              window.print();
            } catch {
              toast(t("export.failed"), "error");
            }
          }, 50);
        },
      },
    ];
  };
  const posOf = (el: Element): Pos => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.bottom + 4 };
  };

  let body: ReactNode;
  if (problem === "denied")
    body = <DeniedState onRemove={props.onRemoveDenied} />;
  else if (problem === "session")
    body = <SessionEndedState onRelogin={props.onRelogin} />;
  else if (problem === "error" && loaded?.content == null)
    body = <ErrorState onRetry={() => void refetch()} />;
  else if (loaded?.content == null || isLoading) body = <PageSkeleton />;
  else
    body = (
      <NotesEditor
        key={`${note.id}:${turn.reloadKey}`}
        noteId={note.id}
        initialData={loaded.content}
        content={loaded.content}
        readOnly={readOnly}
        onFocus={() => void turn.acquire()}
        linkTargets={linkTargets}
        reading={props.reading}
        width={props.width}
        marker={props.marker}
        onSave={(html) => void send(html)}
        onDirty={onDirty}
        onWords={(n) => {
          setWc(n);
          props.onWords(n);
        }}
        onOpenTitle={props.onOpenTitle}
        onCreateLinked={props.onCreateLinked}
      />
    );

  const ok = !problem && loaded?.content != null;

  return (
    <section
      ref={pane}
      aria-label={note.title || t("page.untitled")}
      className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      // The note's marker for its title stroke (the editor reads it); the stored HTML is not touched.
      style={marker ? { ["--nt-title-mk" as string]: `rgb(${MARKERS[marker].rgb})` } : undefined}
    >
      <TopNav
        {...props.nav}
        crumb={
          <span aria-label={t("page.breadcrumb")}>
            {owner
              ? folder
                ? folder.name
                : t("page.noFolder")
              : t("share.crumbFrom", { name: note.ownerName ?? "" })}{" "}
            <span aria-hidden="true">›</span>{" "}
            <span className="text-nt-ink2">
              {note.title || t("page.untitled")}
            </span>
          </span>
        }
        status={
          <span
            role="status"
            title={statusText}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2 text-[12.5px] font-semibold ${
              bad
                ? "text-nt-bad"
                : save === "saving"
                  ? "text-nt-warn"
                  : "text-nt-ink3"
            }`}
          >
            <Icon name={statusIcon} size={15} />
            <span className="m-phone:hidden">{statusText}</span>
          </span>
        }
      >
        {!viewer && turn.mine && !passed && (
          <Button
            variant="neutral"
            size="sm"
            className="min-h-6 min-w-6"
            onClick={() => {
              turn.release();
              setPassed(true);
            }}
          >
            {t("share.passTurn")}
          </Button>
        )}
        {owner && (
          <IconButton
            active={!!note.pinned}
            aria-pressed={!!note.pinned}
            onClick={() => props.onTogglePin(note)}
            aria-label={note.pinned ? t("page.unpin") : t("page.pin")}
            title={note.pinned ? t("page.unpin") : t("page.pin")}
          >
            <Icon name="pin" size={18} />
          </IconButton>
        )}
        <IconButton
          onClick={() => props.onShare(note)}
          aria-label={t("page.share")}
          aria-haspopup="dialog"
          title={t("page.share")}
        >
          <Icon name="user-plus" size={18} />
        </IconButton>
        <IconButton
          active={props.panelOn}
          aria-pressed={props.panelOn}
          onClick={props.onTogglePanel}
          aria-label={t("page.details")}
          title={t("page.details")}
        >
          <Icon name="info" size={18} />
        </IconButton>
        <IconButton
          aria-label={t("page.moreActions")}
          aria-haspopup="menu"
          onClick={(e) => {
            e.stopPropagation();
            props.onMenu(note, posOf(e.currentTarget), exportItems());
          }}
        >
          <Icon name="more" size={18} />
        </IconButton>
      </TopNav>

      {ok && viewer && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2.5 border-b border-nt-line bg-nt-pen-soft px-4 py-2 text-[13.5px] font-[550] text-nt-pen"
        >
          <Icon name="eye" size={18} />
          <span className="min-w-0 flex-1">
            {t("share.viewerBanner", { name: ownerName })}
            {turn.blockedBy
              ? ` ${t("share.viewerEditing", { name: turn.blockedBy.name })}`
              : ""}
          </span>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => props.onLeave(note)}
          >
            {t("share.leave")}
          </Button>
        </div>
      )}
      {ok && !viewer && passed && !turn.blockedBy && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2.5 border-b border-nt-line bg-nt-pen-soft px-4 py-2 text-[13.5px] font-[550] text-nt-pen"
        >
          <Icon name="eye" size={18} />
          <span className="min-w-0 flex-1">{t("share.passedBanner")}</span>
          <Button
            variant="neutral"
            size="sm"
            onClick={() =>
              void turn.acquire().then((got) => {
                if (got) setPassed(false);
              })
            }
          >
            {t("share.writeAgain")}
          </Button>
        </div>
      )}
      {ok && !viewer && turn.blockedBy && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2.5 border-b border-nt-line bg-nt-warn-soft px-4 py-2 text-[13.5px] font-[550] text-nt-warn"
        >
          <Icon name="pencil" size={18} />
          <span className="min-w-0 flex-1">
            {t("share.editingBanner", { name: turn.blockedBy.name })}
          </span>
          <Button
            variant="neutral"
            size="sm"
            disabled={turn.requested}
            onClick={() =>
              void turn.request().then((sent) => {
                if (sent)
                  toast(
                    t("share.turnRequested", {
                      name: turn.blockedBy?.name ?? "",
                    }),
                    "info",
                  );
                else toast(t("share.turnRequestFailed"), "error");
              })
            }
          >
            {turn.requested ? t("share.turnAsked") : t("share.askTurn")}
          </Button>
        </div>
      )}
      {ok && !readOnly && save === "conflict" && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2.5 border-b border-nt-line bg-nt-bad-soft px-4 py-2 text-[13.5px] font-[550] text-nt-bad"
        >
          <Icon name="alert" size={18} />
          <span className="min-w-0 flex-1">{t("share.conflictBody")}</span>
          <Button variant="neutral" size="sm" onClick={() => void overwrite()}>
            {t("share.conflictKeep")}
          </Button>
          <Button variant="neutral" size="sm" onClick={() => void reloadNew()}>
            {t("share.conflictReload")}
          </Button>
        </div>
      )}
      {save === "error" && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2.5 border-b border-nt-line bg-nt-bad-soft px-4 py-2 text-[13.5px] font-[550] text-nt-bad"
        >
          <Icon name="alert" size={18} />
          <span className="min-w-0 flex-1">{t("page.saveErrorBody")}</span>
          <Button
            variant="neutral"
            size="sm"
            onClick={() =>
              pending.current != null && void send(pending.current)
            }
          >
            {t("common.retry")}
          </Button>
        </div>
      )}
      {save === "toolarge" && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2.5 border-b border-nt-line bg-nt-bad-soft px-4 py-2 text-[13.5px] font-[550] text-nt-bad"
        >
          <Icon name="alert" size={18} />
          <span className="min-w-0 flex-1">{t("page.tooLargeBody")}</span>
        </div>
      )}

      {ok && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-nt-line px-4 py-1.5 text-[12.5px] text-nt-ink3">
          {owner ? (
            <>
              <button
                type="button"
                onClick={(e) => props.onColor(note, posOf(e.currentTarget))}
                aria-haspopup="menu"
                aria-label={`${t("page.color")}: ${t(`colors.${marker ?? "none"}`)}`}
                title={t(`colors.${marker ?? "none"}`)}
                style={marker ? { ["--mk" as string]: `rgb(${MARKERS[marker].rgb})` } : undefined}
                className={`inline-flex h-6 min-w-6 items-center justify-center gap-[5px] rounded-xl m-phone:h-11 m-phone:min-w-11 px-[9px] text-xs font-semibold ${
                  marker
                    ? "bg-transparent text-[#141B2D] [background-image:linear-gradient(transparent_10%,var(--mk)_10%,var(--mk)_92%,transparent_92%)]"
                    : "bg-nt-hover-strong text-nt-ink2 hover:bg-nt-press hover:text-nt-ink"
                }`}
              >
                {/* A set colour is a marker swipe behind its name; unset stays a bare dab (named by aria-label and title). */}
                {marker ? <span aria-hidden="true">{t(`colors.${marker}`)}</span> : <Dab color={marker} className="!h-[13px] !w-[7px]" />}
              </button>
              <button
                type="button"
                onClick={() => props.onMove(note)}
                aria-label={t("page.moveTo")}
                className="inline-flex h-6 max-w-[200px] items-center gap-[5px] rounded-xl bg-transparent px-[9px] text-xs font-semibold text-nt-ink2 [background-image:linear-gradient(transparent_84%,rgb(var(--nt-pen))_84%,rgb(var(--nt-pen))_97%,transparent_97%)] hover:text-nt-ink m-phone:h-11"
              >
                <Icon name="folder" size={13} />
                <span className="truncate">
                  {folder ? folder.name : t("move.root")}
                </span>
              </button>
              {noteTags.map((g) => (
                <MiniTag
                  key={g.id}
                  label={g.label}
                  color={g.color}
                  removable
                  onRemove={() => props.onRemoveTag(note.id, g.id)}
                />
              ))}
              <button
                type="button"
                onClick={(e) => props.onAddTag(note, posOf(e.currentTarget))}
                aria-label={t("editor.addTagLabel")}
                className="inline-flex h-6 items-center gap-1 rounded-xl bg-transparent px-[9px] text-xs font-semibold text-nt-ink2 [background-image:repeating-linear-gradient(90deg,rgb(var(--nt-pen))_0_6px,transparent_6px_9px)] [background-position:0_100%] [background-repeat:no-repeat] [background-size:100%_2px] hover:text-nt-ink m-phone:h-11"
              >
                <Icon name="plus" size={12} /> {t("editor.addTag")}
              </button>
            </>
          ) : (
            <>
              <span className="inline-flex h-6 items-center gap-[5px] rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2">
                <Icon name={viewer ? "eye" : "pencil"} size={13} />
                {t(viewer ? "share.canView" : "share.canEdit")}
              </span>
              <span className="min-w-0 truncate">
                {t("share.ownerOwns", { name: ownerName })}
              </span>
            </>
          )}
          <span className="ml-auto">
            {t("panel.words", { count: wc })} · {readMin} min
          </span>
        </div>
      )}

      <div className="min-h-0 flex-1 bg-nt-paper">{body}</div>
    </section>
  );
}
