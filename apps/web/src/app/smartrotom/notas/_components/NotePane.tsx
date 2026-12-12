"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { NoteFolder, NoteTag } from "@boffmedia/shared";
import { DeniedState, ErrorState, PageSkeleton, SessionEndedState } from "./StateViews";
import { TopNav } from "./TopNav";
import { Button, Dab, Icon, IconButton, MiniTag, type IconName } from "./ui";
import { useNoteContent } from "../_hooks/useNoteContent";
import { extractTitle, wordCount } from "../_utils/content";
import { markerOfType, type MarkerKey } from "../_utils/colors";
import type { NoteVM } from "../_types";
import type { Reading, Width } from "../_hooks/useNotesTheme";

// The CKEditor bundle touches window at module scope — client-render only.
const NotesEditor = dynamic(() => import("./editor/NotesEditor"), { ssr: false });

/** The API refuses a body above 65535 bytes (D5): check here so the player is told before the call. */
export const MAX_NOTE_BYTES = 65535;

export type SaveState = "saved" | "saving" | "error" | "offline" | "toolarge";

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
  /** Resolves true when the note was saved; false keeps the text and shows Reintentar. */
  onSave: (id: number, html: string, title: string) => Promise<boolean>;
  onTogglePin: (n: NoteVM) => void;
  onMenu: (n: NoteVM, pos: Pos) => void;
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
};

export function NotePane(props: NotePaneProps) {
  const t = useTranslations("notas");
  const { note, tags, folders } = props;
  const { note: loaded, isLoading, problem, refetch } = useNoteContent(note.id);
  const [save, setSave] = useState<SaveState>("saved");
  const [wc, setWc] = useState(0);
  const pane = useRef<HTMLElement>(null);
  const pending = useRef<string | null>(null);
  const seq = useRef(0);
  const cb = useRef(props);
  cb.current = props;

  const folder = folders.find((f) => f.id === note.folderId);
  const noteTags = note.tags.map((id) => tags.find((x) => x.id === id)).filter(Boolean) as NoteTag[];
  const marker = markerOfType((note as { type?: number | null }).type);

  const setState = useCallback((s: SaveState) => {
    setSave(s);
    cb.current.onSaveState(s);
  }, []);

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
      if (new TextEncoder().encode(html).length > MAX_NOTE_BYTES) return setState("toolarge");
      if (cb.current.offline) return setState("offline");
      const mine = ++seq.current;
      setState("saving");
      const ok = await cb.current.onSave(note.id, html, extractTitle(html) || t("editor.untitled"));
      if (mine !== seq.current) return; // a newer save is in flight and owns the status
      if (ok) pending.current = null;
      setState(ok ? "saved" : "error");
    },
    [note.id, setState, t],
  );

  // Back online: send what was typed while the connection was down.
  useEffect(() => {
    if (!props.offline && pending.current != null && save === "offline") void send(pending.current);
  }, [props.offline, save, send]);

  const onDirty = useCallback(() => setState(cb.current.offline ? "offline" : "saving"), [setState]);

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

  const statusText =
    save === "saving"
      ? t("page.saving")
      : save === "error"
        ? t("page.saveError")
        : save === "offline"
          ? t("page.offlinePending")
          : save === "toolarge"
            ? t("page.tooLarge")
            : t("page.saved");
  const bad = save === "error" || save === "offline" || save === "toolarge";
  const readMin = Math.max(1, Math.round(wc / 200));
  const posOf = (el: Element): Pos => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.bottom + 4 };
  };

  let body: ReactNode;
  if (problem === "denied") body = <DeniedState onRemove={props.onRemoveDenied} />;
  else if (problem === "session") body = <SessionEndedState onRelogin={props.onRelogin} />;
  else if (problem === "error" && loaded?.content == null) body = <ErrorState onRetry={() => void refetch()} />;
  else if (loaded?.content == null || isLoading) body = <PageSkeleton />;
  else
    body = (
      <NotesEditor
        key={note.id}
        noteId={note.id}
        initialData={loaded.content}
        content={loaded.content}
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
    >
      <TopNav
        {...props.nav}
        crumb={
          <span aria-label={t("page.breadcrumb")}>
            {folder ? folder.name : t("page.noFolder")} <span aria-hidden="true">›</span>{" "}
            <span className="text-nt-ink2">{note.title || t("page.untitled")}</span>
          </span>
        }
        status={
          <span
            role="status"
            title={statusText}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2 text-[12.5px] font-semibold ${
              bad ? "text-nt-bad" : save === "saving" ? "text-nt-warn" : "text-nt-ink3"
            }`}
          >
            <Icon name={STATUS_ICON[save]} size={15} />
            <span className="m-phone:hidden">{statusText}</span>
          </span>
        }
      >
        <IconButton
          active={!!note.pinned}
          aria-pressed={!!note.pinned}
          onClick={() => props.onTogglePin(note)}
          aria-label={note.pinned ? t("page.unpin") : t("page.pin")}
          title={note.pinned ? t("page.unpin") : t("page.pin")}
        >
          <Icon name="pin" size={18} />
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
            props.onMenu(note, posOf(e.currentTarget));
          }}
        >
          <Icon name="more" size={18} />
        </IconButton>
      </TopNav>

      {save === "error" && (
        <div role="status" className="flex flex-wrap items-center gap-2.5 border-b border-nt-line bg-nt-bad-soft px-4 py-2 text-[13.5px] font-[550] text-nt-bad">
          <Icon name="alert" size={18} />
          <span className="min-w-0 flex-1">{t("page.saveErrorBody")}</span>
          <Button variant="neutral" size="sm" onClick={() => pending.current != null && void send(pending.current)}>
            {t("common.retry")}
          </Button>
        </div>
      )}
      {save === "toolarge" && (
        <div role="status" className="flex flex-wrap items-center gap-2.5 border-b border-nt-line bg-nt-bad-soft px-4 py-2 text-[13.5px] font-[550] text-nt-bad">
          <Icon name="alert" size={18} />
          <span className="min-w-0 flex-1">{t("page.tooLargeBody")}</span>
        </div>
      )}

      {ok && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-nt-line px-4 py-1.5 text-[12.5px] text-nt-ink3">
          <button
            type="button"
            onClick={(e) => props.onColor(note, posOf(e.currentTarget))}
            aria-haspopup="menu"
            aria-label={`${t("page.color")}: ${t(`colors.${marker ?? "none"}`)}`}
            className="inline-flex h-6 items-center gap-[5px] rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2 hover:bg-nt-press hover:text-nt-ink"
          >
            <Dab color={marker} className="!h-[13px] !w-[7px]" />
            {t(`colors.${marker ?? "none"}`)}
          </button>
          <button
            type="button"
            onClick={() => props.onMove(note)}
            aria-label={t("page.moveTo")}
            className="inline-flex h-6 max-w-[200px] items-center gap-[5px] rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2 hover:bg-nt-press hover:text-nt-ink"
          >
            <Icon name="folder" size={13} />
            <span className="truncate">{folder ? folder.name : t("move.root")}</span>
          </button>
          {noteTags.map((g) => (
            <MiniTag key={g.id} label={g.label} color={g.color} removable onRemove={() => props.onRemoveTag(note.id, g.id)} />
          ))}
          <button
            type="button"
            onClick={(e) => props.onAddTag(note, posOf(e.currentTarget))}
            className="inline-flex h-6 items-center gap-1 rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2 hover:bg-nt-press hover:text-nt-ink"
          >
            <Icon name="plus" size={12} /> {t("editor.addTag")}
          </button>
          <span className="ml-auto">
            {t("panel.words", { count: wc })} · {readMin} min
          </span>
        </div>
      )}

      <div className="min-h-0 flex-1 bg-nt-paper">{body}</div>
    </section>
  );
}
