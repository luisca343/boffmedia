"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { sanitizeRichText } from "@/lib/sanitizeHtml";
import { Button, Icon, IconButton, MODAL_PANEL, Overlay } from "../ui";
import { makeDimensionNamer, relabelLocationCaptions } from "../../_utils/cards";
import { diffHtml, isUnchanged, type DiffBlock } from "../../_utils/htmlDiff";

// A version read-only (RF-43), with what differs from the current text marked. It never writes to the
// note: the only way out that changes anything is Restaurar, which asks first (RF-44) and is offered only
// to people who can edit. The marks carry a text tag as well as colour and a strike, so colour is never
// the only signal. The version's HTML is sanitised before it is shown.

export function VersionPreview({
  title,
  when,
  kind,
  versionHtml,
  currentHtml,
  canRestore,
  onRestore,
  onClose,
}: {
  title: string;
  when: string;
  kind: string;
  versionHtml: string;
  currentHtml: string;
  canRestore: boolean;
  /** Resolves true when the note went back to this version (the page then closes the preview). */
  onRestore: () => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const [marks, setMarks] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const nameDim = useMemo(() => makeDimensionNamer(t), [t]);
  const blocks = useMemo(
    () =>
      diffHtml(
        relabelLocationCaptions(versionHtml, nameDim),
        relabelLocationCaptions(currentHtml, nameDim),
      ),
    [versionHtml, currentHtml, nameDim],
  );
  const same = isUnchanged(blocks);
  const heading = title || t("list.untitled");

  const foot = !canRestore
    ? t("history.footNoRestore")
    : same
      ? t("history.footSame")
      : marks
        ? t("history.footMarks")
        : t("history.footPlain");

  const restore = async () => {
    setBusy(true);
    const ok = await onRestore();
    // On success the caller closes this dialog; on failure it stays so the player can try again.
    if (!ok) setBusy(false);
  };

  return (
    <Overlay
      onClose={onClose}
      label={t("history.previewTitle", { when })}
      align="center"
    >
      <div className={`${MODAL_PANEL} h-full w-full max-w-[1080px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {t("history.previewTitle", { when })}
          </h2>
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold m-phone:hidden">
            {t("history.marks")}
            <button
              type="button"
              role="switch"
              aria-checked={marks}
              aria-label={t("history.marks")}
              onClick={() => setMarks((m) => !m)}
              className={`relative h-5 w-9 flex-none rounded-full transition-colors before:absolute before:-inset-x-0.5 before:-inset-y-[3px] before:content-[''] ${
                marks ? "bg-nt-btn" : "bg-nt-ink3"
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0.5 size-4 rounded-full bg-nt-paper transition-[left] ${marks ? "left-[18px]" : "left-0.5"}`}
              />
            </button>
          </span>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>

        <div className="nt-scroll min-h-0 flex-1 overflow-y-auto bg-nt-paper">
          <div className="mx-auto max-w-[760px] px-9 pb-10 pt-[26px] m-phone:px-4">
            <div className="text-[12.5px] font-semibold text-nt-ink3">
              {t("history.wasLabel", { when, kind })}
            </div>
            <div className="mb-4 mt-1 font-nt-display text-[30px] font-extrabold leading-[1.15] [font-variation-settings:'wdth'_82]">
              {heading}
            </div>
            {!versionHtml.trim() ? (
              <p className="text-nt-ink3">{t("history.empty2")}</p>
            ) : marks && !same ? (
              <div className="flex flex-col gap-2">
                {blocks.map((b, i) => (
                  <Block
                    key={i}
                    block={b}
                    first={blocks[i - 1]?.kind !== b.kind}
                    addTag={t("history.tagAdd")}
                    delTag={t("history.tagDel")}
                  />
                ))}
              </div>
            ) : (
              // sanitizeRichText: the version is stored HTML, so it passes the same gate as every reader.
              <div
                className="nt-doc ck-content"
                dangerouslySetInnerHTML={{
                  __html: relabelLocationCaptions(
                    sanitizeRichText(versionHtml),
                    nameDim,
                  ),
                }}
              />
            )}
          </div>
        </div>

        {confirming ? (
          <div
            role="group"
            aria-label={t("history.restoreTitle", { when })}
            className="flex flex-wrap items-center gap-2 border-t border-nt-line px-[18px] py-3"
          >
            <div className="min-w-0 flex-1 basis-60">
              <b className="block text-[14px]">
                {t("history.restoreTitle", { when })}
              </b>
              <span className="text-[12.5px] text-nt-ink2">
                {t("history.restoreBody")}
              </span>
            </div>
            <Button
              variant="neutral"
              autoFocus
              onClick={() => setConfirming(false)}
              disabled={busy}
            >
              {t("common.cancel")}
            </Button>
            <Button onClick={() => void restore()} loading={busy}>
              {t("history.restoreAction")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
            <span className="min-w-0 flex-1 basis-60 text-[12.5px] text-nt-ink2">
              {foot}
            </span>
            <Button variant="neutral" onClick={onClose}>
              {t("common.close")}
            </Button>
            <Button
              onClick={() => setConfirming(true)}
              disabled={!canRestore || same}
            >
              {t("history.restore")}
            </Button>
          </div>
        )}
      </div>
    </Overlay>
  );
}

function Block({
  block,
  first,
  addTag,
  delTag,
}: {
  block: DiffBlock;
  /** First block of a run of the same kind: only it carries the Añadido / Quitado pill. */
  first: boolean;
  addTag: string;
  delTag: string;
}) {
  const { kind } = block;
  const marked = kind !== "same";
  // Paired blocks mark only their changed words; a block with no counterpart is marked whole.
  const whole = marked && !block.segs;
  return (
    <div
      className={`flex items-start gap-2 ${whole ? (kind === "add" ? "bg-nt-ok-soft" : "bg-nt-bad-soft") : ""} ${
        kind === "add"
          ? "rounded-[2px] pl-2 shadow-[inset_3px_0_0_rgb(var(--nt-ok))]"
          : kind === "del"
            ? "rounded-[2px] pl-2 shadow-[inset_3px_0_0_rgb(var(--nt-bad))]"
            : ""
      }`}
    >
      {marked && (
        <span
          aria-hidden={first ? undefined : true}
          className={`${first ? "" : "invisible "}mt-[.35em] flex-none self-start rounded-[5px] px-1.5 py-1 font-nt-mono text-[11px] font-bold leading-none text-nt-paper ${
            kind === "add" ? "bg-nt-ok" : "bg-nt-bad"
          }`}
        >
          {kind === "add" ? addTag : delTag}
        </span>
      )}
      <div className={`min-w-0 flex-1 ${whole && kind === "del" ? "line-through" : ""}`}>
        {block.segs
          ? block.segs.map((s, i) =>
              s.kind === "same" ? (
                <span key={i}>{s.text}</span>
              ) : (
                <b
                  key={i}
                  className={
                    kind === "del"
                      ? "rounded-[2px] bg-nt-bad-soft line-through decoration-2"
                      : "rounded-[2px] bg-nt-ok-soft underline decoration-2 underline-offset-2"
                  }
                >
                  {s.text}
                </b>
              ),
            )
          : block.text}
      </div>
    </div>
  );
}
