"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { NoteFolder, NoteSearchHit, NoteTag } from "@boffmedia/shared";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import { Button, Overlay, MODAL_PANEL, Icon, Kbd, type IconName } from "../ui";
import { fold } from "../editor/slashItems";
import { MARKERS, markerOfType, toMarkerKey } from "../../_utils/colors";
import type { NoteVM } from "../../_types";

export interface Command {
  id: string;
  label: string;
  icon: IconName;
  kbd?: string;
  run: () => void;
}

type Row =
  | { kind: "note"; id: string; note: NoteVM; hit?: NoteSearchHit }
  | { kind: "folder"; id: string; folder: NoteFolder }
  | { kind: "tag"; id: string; tag: NoteTag }
  | { kind: "cmd"; id: string; cmd: Command };

// Ctrl K (RF-13, RF-23): notes by title (instant, local) and, from 2 characters, by body (server,
// debounced), plus folders, tags and actions. A body hit shows its snippet with the match marked
// (rendered as text, never as HTML). Arrows move, Enter runs, Esc closes (ModalShell).
// `folders`, `tags` and their open handlers are optional so a caller can offer fewer destinations.
export function CommandPalette({
  notes,
  folders = [],
  tags = [],
  commands,
  onClose,
  onOpenNote,
  onOpenFolder,
  onOpenTag,
  onCreate,
}: {
  notes: NoteVM[];
  folders?: NoteFolder[];
  tags?: NoteTag[];
  commands: Command[];
  onClose: () => void;
  onOpenNote: (id: number) => void;
  onOpenFolder?: (id: number) => void;
  onOpenTag?: (id: number) => void;
  /** Offered when nothing matches: creates a note titled with the query. */
  onCreate?: (title: string) => void;
}) {
  const t = useTranslations("notas");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const uid = useId();
  const listId = `${uid}-list`;
  const optId = (i: number) => `${uid}-opt-${i}`;
  const needle = fold(q);

  // Body search: one request per settled query; an older answer never replaces a newer one.
  const term = q.trim().slice(0, 64);
  const searchable = term.length >= 2;
  const [found, setFound] = useState<{ term: string; hits: NoteSearchHit[] } | null>(null);
  const [searchState, setSearchState] = useState<"idle" | "loading" | "error">("idle");
  const seq = useRef(0);
  useEffect(() => {
    if (!searchable) {
      seq.current += 1;
      setFound(null);
      setSearchState("idle");
      return;
    }
    const mine = ++seq.current;
    setSearchState("loading");
    const timer = window.setTimeout(async () => {
      try {
        const res = await DocumentsService.searchNotes(term);
        if (mine !== seq.current) return;
        if (res.success && Array.isArray(res.data)) {
          setFound({ term, hits: res.data });
          setSearchState("idle");
        } else {
          setSearchState("error");
        }
      } catch {
        if (mine === seq.current) setSearchState("error");
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [term, searchable]);

  const groups = useMemo(() => {
    const has = (s: string) => fold(s).includes(needle);
    let noteRows: Row[];
    if (!needle) {
      noteRows = notes
        .slice()
        .sort((a, b) => b.updatedMs - a.updatedMs)
        .slice(0, 5)
        .map((n) => ({ kind: "note", id: `n${n.id}`, note: n }));
    } else {
      // Server hits (title + body, ranked) first; local title matches fill in while it answers.
      const byId = new Map(notes.map((n) => [n.id, n]));
      const rows: Row[] = [];
      const seen = new Set<number>();
      if (found && found.term === term) {
        for (const h of found.hits) {
          const n = byId.get(h.id);
          if (!n || seen.has(n.id)) continue;
          seen.add(n.id);
          rows.push({ kind: "note", id: `n${n.id}`, note: n, hit: h });
        }
      }
      for (const n of notes) {
        if (seen.has(n.id) || !has(n.title)) continue;
        seen.add(n.id);
        rows.push({ kind: "note", id: `n${n.id}`, note: n });
      }
      noteRows = rows.slice(0, 12);
    }
    const folderRows: Row[] = needle
      ? folders.filter((f) => has(f.name)).slice(0, 5).map((f) => ({ kind: "folder", id: `f${f.id}`, folder: f }))
      : [];
    const tagRows: Row[] = needle
      ? tags.filter((x) => has(x.label)).slice(0, 5).map((x) => ({ kind: "tag", id: `t${x.id}`, tag: x }))
      : [];
    const cmdRows: Row[] = commands.filter((c) => !needle || has(c.label)).map((c) => ({ kind: "cmd", id: `c${c.id}`, cmd: c }));
    return [
      { key: "notes", label: t("palette.notes"), rows: noteRows },
      { key: "folders", label: t("palette.folders"), rows: folderRows },
      { key: "tags", label: t("palette.tags"), rows: tagRows },
      { key: "actions", label: t("palette.actions"), rows: cmdRows },
    ].filter((g) => g.rows.length);
  }, [notes, folders, tags, commands, needle, t, found, term]);

  const flat = useMemo(() => groups.flatMap((g) => g.rows), [groups]);

  const run = (i: number) => {
    const r = flat[i];
    if (!r) return;
    onClose();
    if (r.kind === "cmd") r.cmd.run();
    else if (r.kind === "note") onOpenNote(r.note.id);
    else if (r.kind === "folder") onOpenFolder?.(r.folder.id);
    else onOpenTag?.(r.tag.id);
  };

  let index = -1;
  return (
    <Overlay onClose={onClose} label={t("palette.title")} align="start">
      <div className={`${MODAL_PANEL} w-full max-w-[640px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line px-3 py-2.5">
          <Icon name="search" size={18} />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(s + 1, flat.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(s - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(sel);
              }
            }}
            placeholder={t("palette.placeholder")}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={flat.length ? optId(sel) : undefined}
            aria-label={t("palette.title")}
            className="h-[38px] min-w-0 flex-1 bg-transparent text-[16px] text-nt-ink placeholder:text-nt-ink3 focus-visible:!outline-none"
          />
          <span className="inline-flex m-phone:hidden">
            <Kbd>Esc</Kbd>
          </span>
        </div>

        <div id={listId} role="listbox" aria-label={t("palette.title")} className="nt-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-1.5">
          {groups.map((g) => (
            <div key={g.key} role="group" aria-label={g.label}>
              <div aria-hidden="true" className="px-2.5 pb-1.5 pt-3 font-nt-display text-sm font-bold text-nt-ink2 [font-variation-settings:'wdth'_84]">
                {g.label}
              </div>
              {g.rows.map((r) => {
                index += 1;
                const i = index;
                const active = i === sel;
                return (
                  <div
                    key={r.id}
                    id={optId(i)}
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setSel(i)}
                    onClick={() => run(i)}
                    className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[9px] px-2.5 py-2 ${active ? "bg-nt-hover-strong" : ""}`}
                  >
                    <RowBody row={r} untitled={t("list.untitled")} where={r.kind === "note" ? folderName(folders, r.note.folderId) : ""} />
                  </div>
                );
              })}
            </div>
          ))}

          {searchable && searchState === "loading" && (
            <p role="status" className="m-0 px-2.5 py-2 text-[13px] text-nt-ink3">
              {t("palette.searching")}
            </p>
          )}
          {searchable && searchState === "error" && (
            <p role="status" className="m-0 px-2.5 py-2 text-[13px] text-nt-ink3">
              {t("palette.searchFailed")}
            </p>
          )}

          {flat.length === 0 && searchState !== "loading" && (
            <div className="flex flex-col items-center gap-2.5 px-4 py-[26px] text-center text-nt-ink2">
              <h3 className="m-0 font-nt-display text-[19px] font-bold text-nt-ink [font-variation-settings:'wdth'_82]">{t("palette.nothing")}</h3>
              <p className="m-0">{t("list.noMatch")}</p>
              {onCreate && q.trim() && (
                <Button
                  variant="accent"
                  onClick={() => {
                    onClose();
                    onCreate(q.trim());
                  }}
                >
                  <Icon name="plus" size={18} />
                  {t("palette.createNamed", { q: q.trim() })}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </Overlay>
  );
}

function Dab({ rgb }: { rgb?: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-[17px] w-[9px] flex-none -rotate-[8deg] rounded-[3px_5px_4px_6px]"
      style={rgb ? { background: `rgb(${rgb})` } : { boxShadow: "inset 0 0 0 1.5px var(--nt-line2)" }}
    />
  );
}

function folderName(folders: NoteFolder[], id: number | null | undefined): string {
  return folders.find((f) => f.id === id)?.name ?? "";
}

/** A body-hit snippet with the matched run marked. `matchLength` 0 (title or accent-folded hit) marks nothing. */
function Snippet({ hit }: { hit: NoteSearchHit }) {
  const { snippet, matchStart, matchLength } = hit;
  if (!matchLength || matchStart < 0 || matchStart + matchLength > snippet.length) return <>{snippet}</>;
  return (
    <>
      {snippet.slice(0, matchStart)}
      <mark className="rounded-[.2em_.5em_.25em_.55em/.5em_.2em_.5em_.25em] bg-nt-mk px-[.22em] py-[.04em] text-[#141B2D] [box-decoration-break:clone]">
        {snippet.slice(matchStart, matchStart + matchLength)}
      </mark>
      {snippet.slice(matchStart + matchLength)}
    </>
  );
}

function RowBody({ row, untitled, where }: { row: Row; untitled: string; where: string }) {
  if (row.kind === "cmd") {
    return (
      <>
        <Icon name={row.cmd.icon} size={18} />
        <span className="min-w-0 flex-1 truncate">{row.cmd.label}</span>
        {row.cmd.kbd && <Kbd>{row.cmd.kbd}</Kbd>}
      </>
    );
  }
  if (row.kind === "note") {
    const m = markerOfType((row.note as { type?: number | null }).type);
    return (
      <>
        <Dab rgb={m ? MARKERS[m].rgb : undefined} />
        <span className="min-w-0 flex-1">
          <b className="block truncate">{row.note.title || untitled}</b>
          {row.hit ? (
            <span className="block truncate text-[13px] text-nt-ink2">
              <Snippet hit={row.hit} />
            </span>
          ) : (
            row.note.snippet && <span className="block truncate text-[13px] text-nt-ink2">{row.note.snippet}</span>
          )}
        </span>
        {where && <span className="whitespace-nowrap text-xs text-nt-ink3 m-phone:hidden">{where}</span>}
      </>
    );
  }
  if (row.kind === "folder") {
    const m = toMarkerKey(row.folder.color);
    return (
      <>
        <Icon name="folder" size={18} />
        <span className="min-w-0 flex-1 truncate font-semibold">{row.folder.name}</span>
        <Dab rgb={m ? MARKERS[m].rgb : undefined} />
      </>
    );
  }
  const m = toMarkerKey(row.tag.color);
  return (
    <>
      <Icon name="hash" size={18} />
      <span className="min-w-0 flex-1 truncate font-semibold">{row.tag.label}</span>
      <Dab rgb={m ? MARKERS[m].rgb : undefined} />
    </>
  );
}
