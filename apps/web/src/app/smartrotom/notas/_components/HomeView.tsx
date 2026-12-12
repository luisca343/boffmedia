"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { NoteFolder } from "@boffmedia/shared";
import type { NoteCapture } from "@boffmedia/shared";
import { CaptureBox } from "./CaptureBox";
import { CaptureList, type UseInbox } from "./InboxView";
import { EmptyNotebook, ErrorState, HomeSkeleton } from "./StateViews";
import { Dab, Icon, PlayerHead } from "./ui";
import { MARKERS, MARKER_STROKE, markerOfType } from "../_utils/colors";
import { timeAgo } from "../_utils/format";
import type { NoteVM } from "../_types";

// Inicio (RF-03): the date, the question with the player's name, the capture box, then
// Recientes (last edited) and Ancladas (pinned cards) of the player's own notes, and «Compartido contigo»
// (RF-33): the latest notes other players gave access to, and the Bandeja (RF-60): the first captures waiting
// to be sorted. No Tareas block: it comes with the slice that can back it.
export function HomeView({
  notes,
  folders,
  name,
  status,
  busy = false,
  onRetry,
  onOpen,
  onCreate,
  onNew,
  onTemplates,
  onGoAll,
  onGoShared,
  inbox,
  onAddCapture,
  onConvertCapture,
  onAppendCapture,
  onGoInbox,
}: {
  notes: NoteVM[];
  folders: NoteFolder[];
  /** The linked SmartRotom username; null until known. */
  name: string | null;
  status: "loading" | "error" | "ready";
  busy?: boolean;
  onRetry: () => void;
  onOpen: (id: number) => void;
  onCreate: (init: { title: string; content: string }) => Promise<boolean | void>;
  onNew: () => void;
  onTemplates: () => void;
  onGoAll: () => void;
  onGoShared: () => void;
  /** The Bandeja (RF-60): its first captures show here, with the same three ways to sort them. */
  inbox: UseInbox;
  onAddCapture: (text: string, withLocation: boolean) => Promise<boolean>;
  onConvertCapture: (c: NoteCapture) => void;
  onAppendCapture: (c: NoteCapture) => void;
  onGoInbox: () => void;
}) {
  const t = useTranslations("notas");
  const locale = useLocale();

  const today = useMemo(() => {
    const s = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
    return s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
  }, [locale]);

  const folderColor = useMemo(() => new Map(folders.map((f) => [f.id, f.color])), [folders]);
  const folderName = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const owned = useMemo(() => notes.filter((n) => n.role === "owner"), [notes]);
  const sharedWithMe = useMemo(
    () => notes.filter((n) => n.role !== "owner").sort((a, b) => b.updatedMs - a.updatedMs),
    [notes],
  );
  const recent = useMemo(() => owned.slice().sort((a, b) => b.updatedMs - a.updatedMs).slice(0, 6), [owned]);
  const pinned = useMemo(() => owned.filter((n) => n.pinned).sort((a, b) => b.updatedMs - a.updatedMs), [owned]);
  const markerOf = (n: NoteVM) => markerOfType((n as { type?: number | null }).type);

  const inboxBlock = (
    <section aria-labelledby="nt-home-inbox">
      <div className="mb-2.5 flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h2 id="nt-home-inbox" className="m-0 font-nt-display text-[21px] font-[750] [font-variation-settings:'wdth'_84] m-compact:text-[17px]">
          {t("inbox.title")}
        </h2>
        {inbox.count > 0 && <span className="text-[12.5px] text-nt-ink3">{t("inbox.count", { count: inbox.count })}</span>}
        <button
          type="button"
          onClick={onGoInbox}
          className="ml-auto inline-flex rounded-md px-2 py-1 text-[13px] m-phone:min-h-11 m-phone:items-center font-semibold text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink hover:underline"
        >
          {t("inbox.seeAll")}
        </button>
      </div>
      {inbox.count === 0 ? (
        <p className="m-0 mb-2 text-nt-ink3">{t("inbox.homeEmpty")}</p>
      ) : (
        <CaptureList
          items={inbox.list.slice(0, 3)}
          busy={inbox.busy}
          onConvert={onConvertCapture}
          onAppend={onAppendCapture}
          onDiscard={(c) => void inbox.discard(c)}
        />
      )}
    </section>
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-nt-paper">
      <div className="mx-auto max-w-[1120px] px-9 pb-[60px] pt-[30px] m-compact:px-[18px] m-compact:pb-[30px] m-compact:pt-3.5 m-phone:px-4 m-phone:pb-10 m-phone:pt-[18px]">
        <div className="font-semibold text-nt-ink3">{today}</div>
        <h1 className="m-0 font-nt-display text-[38px] font-extrabold leading-[1.08] [font-variation-settings:'wdth'_82] m-compact:text-[25px] m-phone:text-[28px]">
          {name
            ? t.rich("home.greetingNamed", {
                name,
                b: (chunks) => (
                  <span className="-mx-[.12em] bg-[linear-gradient(transparent_var(--nt-band),rgb(var(--nt-mk))_var(--nt-band))] px-[.12em]">
                    {chunks}
                  </span>
                ),
              })
            : t("home.greeting")}
        </h1>

        <CaptureBox onCreate={onCreate} onInbox={onAddCapture} />

        {status === "loading" && <HomeSkeleton />}
        {status === "error" && <ErrorState onRetry={onRetry} />}
        {status === "ready" && notes.length === 0 && <EmptyNotebook onNew={onNew} onTemplates={onTemplates} busy={busy} />}
        {status === "ready" && notes.length === 0 && inbox.count > 0 && <div className="mt-[34px]">{inboxBlock}</div>}

        {status === "ready" && notes.length > 0 && (
          <>
          <div className="mt-[34px] grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-9 m-narrow:gap-[26px] m-compact:mt-4 m-compact:gap-[18px] m-phone:mt-6 m-phone:grid-cols-[minmax(0,1fr)] m-phone:gap-[26px]">
            <div className="min-w-0">
            {inboxBlock}
            <section aria-labelledby="nt-home-recent" className="mt-7">
              <div className="mb-2.5 flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h2 id="nt-home-recent" className="m-0 font-nt-display text-[21px] font-[750] [font-variation-settings:'wdth'_84] m-compact:text-[17px]">
                  {t("home.recent")}
                </h2>
                <button
                  type="button"
                  onClick={onGoAll}
                  className="ml-auto inline-flex rounded-md px-2 py-1 text-[13px] m-phone:min-h-11 m-phone:items-center font-semibold text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink hover:underline"
                >
                  {t("shell.all")}
                </button>
              </div>
              {recent.map((n) => {
                const dab = markerOf(n) ?? (n.folderId != null ? folderColor.get(n.folderId) : null);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onOpen(n.id)}
                    className="flex w-full items-center gap-2.5 rounded-[9px] border-b border-nt-line px-2 py-[9px] text-left m-phone:min-h-11 hover:bg-nt-hover-strong"
                  >
                    {dab ? <Dab color={dab} /> : <span aria-hidden="true" className="w-[9px] flex-none" />}
                    <b className="min-w-0 flex-1 truncate">{n.title || t("list.untitled")}</b>
                    <span className="whitespace-nowrap text-[12.5px] text-nt-ink3">{timeAgo(n.updatedMs, { locale })}</span>
                  </button>
                );
              })}
            </section>
            </div>

            <section aria-labelledby="nt-home-pinned">
              <div className="mb-2.5 flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h2 id="nt-home-pinned" className="m-0 font-nt-display text-[21px] font-[750] [font-variation-settings:'wdth'_84] m-compact:text-[17px]">
                  {t("home.pinned")}
                </h2>
              </div>
              {pinned.length === 0 ? (
                <p className="m-0 text-nt-ink3">{t("home.pinnedEmpty")}</p>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
                  {pinned.map((n) => {
                    const m = markerOf(n);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onOpen(n.id)}
                        style={{ ["--c" as string]: m ? `rgb(${MARKERS[m].rgb})` : "rgb(var(--nt-mk))", ["--dc" as string]: m ? `rgb(${MARKERS[m].rgb})` : "rgb(var(--nt-mk))" }}
                        className="flex min-h-32 flex-col gap-1.5 rounded-xl border border-nt-line2 bg-nt-raise p-3.5 text-left shadow-[4px_5px_0_var(--c)] m-compact:min-h-[92px] m-compact:p-2.5"
                      >
                        <b className={`text-[16px] leading-tight text-nt-ink ${MARKER_STROKE}`}>{n.title || t("list.untitled")}</b>
                        <span className="line-clamp-3 text-[13px] text-nt-ink2">
                          {(n as { snippet?: string }).snippet || t("list.emptyNote")}
                        </span>
                        <span className="mt-auto flex items-center gap-2 text-xs text-nt-ink3">
                          <Icon name="pin" size={15} />
                          {n.folderId != null && folderName.get(n.folderId) ? `${folderName.get(n.folderId)} · ` : ""}
                          {timeAgo(n.updatedMs, { locale })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
          <section aria-labelledby="nt-home-shared" className="mt-[34px] m-compact:mt-4 m-phone:mt-6">
            <div className="mb-2.5 flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h2 id="nt-home-shared" className="m-0 font-nt-display text-[21px] font-[750] [font-variation-settings:'wdth'_84] m-compact:text-[17px]">
                {t("home.shared")}
              </h2>
              {sharedWithMe.length > 0 && (
                <button
                  type="button"
                  onClick={onGoShared}
                  className="ml-auto inline-flex rounded-md px-2 py-1 text-[13px] m-phone:min-h-11 m-phone:items-center font-semibold text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink hover:underline"
                >
                  {t("home.seeAll")}
                </button>
              )}
            </div>
            {sharedWithMe.length === 0 ? (
              <p className="m-0 text-nt-ink3">{t("home.sharedEmpty")}</p>
            ) : (
              sharedWithMe.slice(0, 4).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onOpen(n.id)}
                  className="flex w-full items-center gap-2.5 rounded-l-none rounded-r-[9px] border-b border-nt-line px-2 py-[9px] text-left shadow-[inset_3px_0_0_rgb(var(--nt-pen))] m-phone:min-h-11 hover:bg-nt-hover-strong"
                >
                  <PlayerHead uuid={n.ownerUuid} name={n.ownerName ?? ""} size={26} decorative />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate">{n.title || t("list.untitled")}</b>
                    <span className="block truncate text-[12.5px] text-nt-ink3">
                      {t("home.sharedBy", { name: n.ownerName ?? t("share.unknownOwner"), when: timeAgo(n.updatedMs, { locale }) })}
                    </span>
                  </span>
                  <span className="inline-flex h-6 flex-none items-center gap-1 rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2">
                    <Icon name={n.role === "editor" ? "pencil" : "eye"} size={12} />
                    {t(n.role === "editor" ? "share.canEdit" : "share.canView")}
                  </span>
                </button>
              ))
            )}
          </section>
          </>
        )}
      </div>
    </div>
  );
}
