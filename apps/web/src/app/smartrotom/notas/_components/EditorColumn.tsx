"use client";

import { useCallback, type MouseEvent } from "react";
import { useTranslations } from "next-intl";
import type { NoteFolder, NoteTag } from "@boffmedia/shared";
import { Button, Icon, IconButton, Kbd } from "./ui";
import { NotePane, type PaneHandlers } from "./NotePane";
import { ContextPanel } from "./ContextPanel";
import type { NoteVM } from "../_types";
import type { Reading, Width } from "../_hooks/useNotesTheme";

interface EditorColumnProps extends PaneHandlers {
  active: NoteVM | null;
  splitNote: NoteVM | null;
  tabs: NoteVM[];
  activeTab: number | null;
  onSelectTab: (id: number) => void;
  onCloseTab: (id: number) => void;
  onNewTab: () => void;
  newBusy?: boolean;
  showCtx: boolean;
  onToggleCtx: () => void;
  onSplit: (id: number) => void;
  onCloseSplit: () => void;
  notes: NoteVM[];
  folders: NoteFolder[];
  tags: NoteTag[];
  reading: Reading;
  width: Width;
  contentById: Record<number, string>;
  onCacheContent: (id: number, content: string) => void;
  onNew: () => void;
  onOpenTemplates: () => void;
  onOpenGraph: () => void;
}

export function EditorColumn(props: EditorColumnProps) {
  const t = useTranslations("notas");
  const { active, splitNote, tabs, activeTab } = props;

  const scrollTo = useCallback((title: string) => {
    const doc = document.querySelector('[data-pane="main"] .nt-doc');
    if (!doc) return;
    const h = Array.from(doc.querySelectorAll("h1,h2,h3")).find(
      (x) => x.textContent?.trim() === title,
    );
    const scroller = doc.closest(".nt-scroll");
    if (!h || !scroller) return;
    scroller.scrollTo({
      top:
        h.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        24,
      behavior: "smooth",
    });
  }, []);

  if (!active) {
    return (
      <div className="flex min-w-0 flex-1 flex-col bg-nt-bg-1">
        <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
          <span className="mb-[1.375rem] grid h-[4.75rem] w-[4.75rem] place-items-center rounded-nt-2xl bg-nt-accent/15 text-nt-accent-fg">
            <Icon name="file-text" size={36} />
          </span>
          <h1 className="m-0 mb-2.5 font-nt-display text-[1.5rem] font-bold text-nt-fg">{t("editor.welcomeTitle")}</h1>
          <p className="m-0 mb-6 max-w-[26.25rem] text-[0.9375rem] leading-[1.6] text-nt-fg-muted">
            {t("editor.welcomeDesc")} <Kbd>⌘K</Kbd> {t("editor.welcomeSearch")}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Button variant="accent" size="md" onClick={props.onNew} loading={props.newBusy}>
              <Icon name="plus" size={15} /> {t("sidebar.newNote")}
            </Button>
            <Button variant="neutral" size="md" onClick={props.onOpenTemplates}>
              <Icon name="layers" size={15} /> {t("editor.fromTemplate")}
            </Button>
            <Button variant="neutral" size="md" onClick={props.onOpenGraph}>
              <Icon name="network" size={15} /> {t("editor.graph")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const paneHandlers: PaneHandlers = {
    onCommit: props.onCommit,
    onCreateLinked: props.onCreateLinked,
    onTogglePin: props.onTogglePin,
    onShare: props.onShare,
    onHistory: props.onHistory,
    onMore: props.onMore,
    onOpenTitle: props.onOpenTitle,
    onAddTag: props.onAddTag,
    onRemoveTag: props.onRemoveTag,
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-nt-bg-1">
      <div className="nt-scroll flex h-10 flex-none items-stretch overflow-x-auto border-b border-nt-border bg-nt-bg-2" role="tablist">
        {tabs.map((n) => (
          <div
            key={n.id}
            role="presentation"
            className={`relative flex min-w-[8.125rem] max-w-[13.75rem] items-center border-r border-nt-border text-[0.8125rem] transition-colors ${
              activeTab === n.id
                ? "bg-nt-bg-1 text-nt-fg before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-nt-accent"
                : "text-nt-fg-muted hover:bg-nt-hover"
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === n.id}
              onClick={() => props.onSelectTab(n.id)}
              onAuxClick={(e) => e.button === 1 && props.onCloseTab(n.id)}
              className="h-full min-w-0 flex-1 truncate pl-3.5 pr-1 text-left"
            >
              {n.title || t("list.untitled")}
            </button>
            <button
              type="button"
              aria-label={t("editor.closeTab", { title: n.title || t("list.untitled") })}
              className="mr-1.5 grid size-6 flex-none place-items-center rounded text-nt-fg-subtle hover:bg-nt-hover-strong hover:text-nt-fg"
              onClick={() => props.onCloseTab(n.id)}
            >
              <Icon name="x" size={13} />
            </button>
          </div>
        ))}
        <IconButton
          className="mx-1 self-center"
          onClick={props.onNewTab}
          disabled={props.newBusy}
          aria-label={t("editor.newTab")}
        >
          <Icon name="plus" size={16} />
        </IconButton>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1" data-pane="main">
          <NotePane
            {...paneHandlers}
            note={active}
            notes={props.notes}
            tags={props.tags}
            folders={props.folders}
            reading={props.reading}
            width={props.width}
            ctxOn={props.showCtx}
            onToggleCtx={props.onToggleCtx}
            onSplit={props.onSplit}
            onContentLoaded={props.onCacheContent}
          />
        </div>
        {splitNote ? (
          <div className="flex min-w-0 flex-1" data-pane="split">
            <NotePane
              {...paneHandlers}
              note={splitNote}
              notes={props.notes}
              tags={props.tags}
              folders={props.folders}
              reading={props.reading}
              width={props.width}
              isSplit
              onCloseSplit={props.onCloseSplit}
              onContentLoaded={props.onCacheContent}
            />
          </div>
        ) : (
          props.showCtx && (
            <ContextPanel
              note={active}
              activeContent={props.contentById[active.id] ?? ""}
              notes={props.notes}
              contentById={props.contentById}
              folders={props.folders}
              tags={props.tags}
              onOpenNote={props.onSelectTab}
              onScrollTo={scrollTo}
            />
          )
        )}
      </div>
    </div>
  );
}
