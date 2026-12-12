"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { PublicNote } from "@boffmedia/shared";
import { sanitizeRichText } from "@/lib/sanitizeHtml";
import { makeDimensionNamer, relabelLocationCaptions } from "../../_utils/cards";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import { useNotesTheme } from "../../_hooks/useNotesTheme";
import { useLayoutMode } from "../../_hooks/useLayoutMode";
import { PageSkeleton } from "../../_components/StateViews";
import { Button, Icon } from "../../_components/ui";
import { timeAgo } from "../../_utils/format";
import { openCardLinkInPlace } from "../../_utils/cardLinkInPlace";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";

// The public link (RF-34): one note, read-only, no session, in the Rotulador look. Anyone with the
// link reads it; turning the link off in Compartir makes this page answer «ya no está activo» at once.
// The body is the author's HTML, so it goes through the same sanitizer every other reader uses.

type Load = { state: "loading" } | { state: "gone" } | { state: "error" } | { state: "ready"; note: PublicNote };

export default function PublicNotePage() {
  const t = useTranslations("notas");
  const locale = useLocale();
  const theme = useNotesTheme();
  const { mode, rootRef } = useLayoutMode();
  const params = useParams<{ token: string }>();
  const token = Array.isArray(params?.token) ? params.token[0] : params?.token;
  const [load, setLoad] = useState<Load>({ state: "loading" });

  const fetchNote = useCallback(async () => {
    if (!token) return setLoad({ state: "gone" });
    setLoad({ state: "loading" });
    try {
      const res = await DocumentsService.getPublicNote(token);
      if (res.success && res.data) setLoad({ state: "ready", note: res.data });
      else setLoad({ state: res.statusCode === 404 ? "gone" : "error" });
    } catch {
      setLoad({ state: "error" });
    }
  }, [token]);

  useEffect(() => {
    void fetchNote();
  }, [fetchNote]);

  const note = load.state === "ready" ? load.note : null;
  // The stored body normally opens with its own <h1>; an old one may not.
  const needsTitle = !!note && !/^\s*<h1[\s>]/i.test(note.content ?? "");

  useEffect(() => {
    if (note?.title) document.title = `${note.title} · ${t("shell.tabNotes")}`;
  }, [note?.title, t]);

  const inGame = useIsMinecraft();
  const router = useRouter();
  const rootCls =
    "nt-app relative flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-full min-w-0 flex-col overflow-hidden bg-nt-paper font-nt text-[14px] leading-[1.45] text-nt-ink";

  return (
    <div
      ref={rootRef}
      className={`${rootCls} ${mode}`}
      data-theme={theme.theme}
      style={theme.rootStyle}
      onClickCapture={(e) => openCardLinkInPlace(e, inGame, router.push)}
    >
      <header className="flex min-h-[60px] flex-none flex-wrap items-center gap-x-3 gap-y-1 border-b border-nt-line bg-nt-side px-5 m-phone:gap-x-2 m-phone:px-3.5 m-phone:py-2">
        <span className="font-nt-display text-[23px] font-extrabold leading-none [font-variation-settings:'wdth'_82]">
          {t("shell.tabNotes")}
        </span>
        <span className="inline-flex h-6 items-center gap-[5px] rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2">
          <Icon name="eye" size={13} />
          {t("share.readOnly")}
        </span>
        <span className="min-w-0 flex-1" />
        <span className="text-[13px] text-nt-ink3 m-phone:order-last m-phone:basis-full m-phone:text-[12.5px]">{t("share.publicStrip")}</span>
        <Link
          href="/smartrotom/notas"
          className="inline-flex h-9 flex-none items-center whitespace-nowrap justify-center rounded-[8px] border border-transparent bg-nt-btn px-[13px] text-[13.5px] font-semibold text-nt-btn-ink hover:brightness-[1.18] m-phone:h-[42px]"
        >
          {t("share.openNotes")}
        </Link>
      </header>

      <main className="nt-scroll min-h-0 flex-1 overflow-y-auto">
        {load.state === "loading" && <PageSkeleton />}

        {load.state === "gone" && (
          <div className="flex flex-col items-center gap-2.5 px-6 pb-10 pt-[90px] text-center text-nt-ink2">
            <Icon name="lock" size={22} />
            <h1 className="m-0 font-nt-display text-[22px] font-bold text-nt-ink [font-variation-settings:'wdth'_82]">
              {t("share.goneTitle")}
            </h1>
            <p className="m-0 max-w-[340px]">{t("share.goneBody")}</p>
          </div>
        )}

        {load.state === "error" && (
          <div role="alert" className="flex flex-col items-center gap-2.5 px-6 pb-10 pt-[90px] text-center text-nt-ink2">
            <Icon name="alert" size={22} />
            <h1 className="m-0 font-nt-display text-[22px] font-bold text-nt-ink [font-variation-settings:'wdth'_82]">
              {t("states.errorTitle")}
            </h1>
            <p className="m-0 max-w-[340px]">{t("states.errorBody")}</p>
            <Button variant="neutral" onClick={() => void fetchNote()}>
              {t("states.retry")}
            </Button>
          </div>
        )}

        {note && (
          <article className="mx-auto max-w-[740px] px-11 pb-[90px] pt-[30px] m-phone:px-[18px]">
            {needsTitle && (
              <h1 className="m-0 mb-2 font-nt-display text-[38px] font-extrabold leading-[1.08] [font-variation-settings:'wdth'_82] m-phone:text-[28px]">
                {note.title}
              </h1>
            )}
            <p className="m-0 mb-5 text-[13px] text-nt-ink3">
              {note.ownerName && <b className="text-nt-ink2">{note.ownerName}</b>}
              {note.ownerName ? " · " : ""}
              {t("share.publicUpdated", { when: timeAgo(note.updatedAt, { locale }) })}
            </p>
            <div className="nt-doc ck-content" dangerouslySetInnerHTML={{ __html: relabelLocationCaptions(sanitizeRichText(note.content), makeDimensionNamer(t)) }} />
            <footer className="mt-11 border-t border-nt-line pt-[18px] text-[13px] leading-normal text-nt-ink3">
              {t("share.publicFooter")}{" "}
              <Link href="/smartrotom/notas" className="whitespace-nowrap font-semibold text-nt-pen underline underline-offset-[3px]">
                {t("share.backToApp")}
              </Link>
            </footer>
          </article>
        )}
      </main>
    </div>
  );
}
