"use client";

import { useCallback, useState } from "react";
import type { NoteFolder, NoteTag } from "@boffmedia/shared";
import { NoPane } from "./StateViews";
import { ContextPanel, type LinksData } from "./ContextPanel";
import { NotePane, type PaneHandlers, type PaneNav, type SaveState } from "./NotePane";
import type { NoteVM } from "../_types";
import type { Reading, Width } from "../_hooks/useNotesTheme";
import type { MarkerKey } from "../_utils/colors";

interface EditorColumnProps extends PaneHandlers {
  /** The open note; null shows "Elige una nota". */
  active: NoteVM | null;
  notes: NoteVM[];
  folders: NoteFolder[];
  tags: NoteTag[];
  reading: Reading;
  width: Width;
  marker: MarkerKey;
  offline: boolean;
  nav: PaneNav;
  panelOn: boolean;
  onTogglePanel: () => void;
  selectTitle: boolean;
  onSaveState: (s: SaveState) => void;
  onRemoveDenied: () => void;
  onRelogin: () => void;
  onNew: () => void;
  newBusy?: boolean;
  onOpenTemplates: () => void;
  /** Link index + handlers for the panel's Enlaces tab. */
  links?: LinksData;
  /** A version was restored: the page refreshes what depends on the note text (the lists). */
  onRestored?: () => void;
}

// The note page and, beside it, the details panel (Esquema + Enlaces + Info). The panel's outline and word
// count come from what the page reports (NotePane), not from a fetch of every note.
export function EditorColumn(props: EditorColumnProps) {
  const { active } = props;
  const [content, setContent] = useState<{ id: number; html: string }>({ id: -1, html: "" });
  const [words, setWords] = useState(0);
  // A restore replaced the text on the server: rebuilding the page loads it and a fresh revision.
  const [restoreKey, setRestoreKey] = useState(0);

  const scrollTo = useCallback((title: string) => {
    const doc = document.querySelector(".nt-doc");
    if (!doc) return;
    const h = Array.from(doc.querySelectorAll("h1,h2,h3")).find((x) => x.textContent?.trim() === title);
    const scroller = doc.closest(".nt-scroll");
    if (!h || !scroller) return;
    scroller.scrollTo({
      top: h.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 24,
      behavior: "smooth",
    });
  }, []);

  if (!active) {
    return <NoPane onNew={props.onNew} onTemplates={props.onOpenTemplates} busy={props.newBusy} />;
  }

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1">
      <NotePane
        key={`${active.id}:${restoreKey}`}
        {...props}
        note={active}
        onContent={(html) => setContent({ id: active.id, html })}
        onWords={setWords}
      />
      {props.panelOn && (
        <ContextPanel
          note={active}
          activeContent={content.id === active.id ? content.html : ""}
          words={words}
          folders={props.folders}
          tags={props.tags}
          onScrollTo={scrollTo}
          onClose={props.onTogglePanel}
          // Folder and colour are the owner's: for a sharee the chips show but do nothing.
          onMove={active.role === "owner" ? () => props.onMove(active) : undefined}
          onColor={active.role === "owner" ? () => props.onColor(active, { x: Math.max(8, window.innerWidth - 320), y: 180 }) : undefined}
          links={props.links}
          onRestored={() => {
            setRestoreKey((k) => k + 1);
            props.onRestored?.();
          }}
        />
      )}
    </div>
  );
}
