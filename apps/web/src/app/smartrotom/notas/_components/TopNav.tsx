"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Icon, IconButton } from "./ui";

const BAND =
  "bg-[linear-gradient(transparent_var(--nt-band),rgb(var(--nt-mk))_var(--nt-band))] px-[3px]";

// The page's header row (`.ph`): where the player moves between notes. Alt Left / Alt Right walk
// the recents (there is no tab strip); at m-phone the arrow returns to the list; where the list
// is a drawer (compact, or a crowded wide layout) the menu button brings it back. The page
// crumb and the right-hand actions are slots so the note page (NotePane) composes them.
export function TopNav({
  crumb,
  status,
  children,
  canBack,
  canForward,
  onBack,
  onForward,
  onClosePage,
  onToggleList,
  listOpen,
}: {
  crumb: ReactNode;
  /** Save status; sits left of the actions. */
  status?: ReactNode;
  /** Pin, details toggle, more menu. */
  children?: ReactNode;
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  /** Phone: leave the note and show the list. */
  onClosePage: () => void;
  onToggleList: () => void;
  listOpen: boolean;
}) {
  const t = useTranslations("notas");
  return (
    <header className="flex min-h-14 flex-none flex-wrap items-center gap-x-0.5 border-b border-nt-line pl-3 pr-2.5 m-compact:min-h-11">
      <span className="hidden m-phone:contents">
        <IconButton onClick={onClosePage} aria-label={t("shell.backList")}>
          <Icon name="arrow-left" size={18} />
        </IconButton>
      </span>
      <span className="hidden m-compact:contents [.nt-app.crowd_&]:contents">
        <IconButton
          onClick={onToggleList}
          aria-label={t("list.listLabel")}
          title={t("list.listLabel")}
          aria-expanded={listOpen}
          active={listOpen}
        >
          <Icon name="menu" size={18} />
        </IconButton>
      </span>
      <span className="contents m-phone:hidden">
        <IconButton onClick={onBack} disabled={!canBack} aria-label={t("shell.back")} title={t("shell.back")}>
          <Icon name="arrow-left" size={18} />
        </IconButton>
        <IconButton onClick={onForward} disabled={!canForward} aria-label={t("shell.forward")} title={t("shell.forward")}>
          <Icon name="arrow-right" size={18} />
        </IconButton>
      </span>
      <div className="mx-2 ml-1 flex min-w-0 flex-[1_1_0] min-w-[3rem] items-center gap-1.5 text-[13px] text-nt-ink3">
        <span className="min-w-0 truncate">{crumb}</span>
      </div>
      <div className="ml-auto flex min-w-0 max-w-full flex-none flex-wrap items-center justify-end gap-0.5">
        {status}
        {children}
      </div>
    </header>
  );
}

// m-phone only: Inicio, Notas, Nueva nota (centre), Buscar, Ajustes. The rail modes have the same
// destinations in the sidebar; the phone has no sidebar, so they live here.
export function TabBar({
  active,
  onHome,
  onAll,
  onNew,
  newBusy = false,
  onSearch,
  onInbox,
}: {
  active: "home" | "all" | "inbox" | null;
  onHome: () => void;
  onAll: () => void;
  onNew: () => void;
  newBusy?: boolean;
  onSearch: () => void;
  onInbox: () => void;
}) {
  const t = useTranslations("notas");
  const tab = (id: "home" | "all" | "inbox" | "search", icon: "home" | "file" | "search" | "inbox", label: string, onClick: () => void) => {
    const on = active === id;
    return (
      <button
        type="button"
        onClick={onClick}
        aria-current={on ? "page" : undefined}
        className={`flex min-h-11 flex-1 flex-col items-center justify-center gap-[3px] text-center text-[11px] font-[650] ${
          on ? "text-nt-ink" : "text-nt-ink3"
        }`}
      >
        <Icon name={icon} size={22} />
        <span className={on ? BAND : ""}>{label}</span>
      </button>
    );
  };
  return (
    <nav
      aria-label={t("shell.sections")}
      className="relative z-[22] hidden min-h-[60px] flex-none border-t border-nt-line bg-nt-side m-phone:flex"
    >
      {tab("home", "home", t("shell.home"), onHome)}
      {tab("all", "file", t("shell.tabNotes"), onAll)}
      <button
        type="button"
        onClick={onNew}
        disabled={newBusy}
        aria-label={t("shell.newNote")}
        className="mx-1 h-11 w-[52px] flex-none self-center rounded-[13px] bg-nt-btn text-nt-btn-ink disabled:opacity-60"
      >
        <Icon name="plus" size={22} className="mx-auto" />
      </button>
      {tab("inbox", "inbox", t("shell.inbox"), onInbox)}
      {tab("search", "search", t("shell.tabSearch"), onSearch)}
    </nav>
  );
}
