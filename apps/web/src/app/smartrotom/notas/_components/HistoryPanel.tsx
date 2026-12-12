"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { NoteVersion } from "@boffmedia/shared";
import { useRotomRequest } from "@/hooks/useRotomRequest";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import { Avatar, Button, Icon, toast } from "./ui";
import { VersionPreview } from "./overlays/VersionPreview";
import { fullDate, timeAgo, toMs } from "../_utils/format";

// Historial (RF-42, RF-44): the note's versions, newest first. The server writes the automatic ones
// while the note is edited, the player names the ones worth keeping, and a restore leaves a safety copy
// behind first. Seeing history is for every holder; naming and restoring are for the owner and editors.

/** The label the server gives its safety copy; old rows carry the Spanish text itself. */
export const BEFORE_RESTORE_LABEL = ":before-restore";

export type VersionKind = "auto" | "beforeRestore" | "named";

export function versionKind(label: string | null | undefined): VersionKind {
  if (label == null || label === "") return "auto";
  if (label === BEFORE_RESTORE_LABEL || label === "Antes de restaurar")
    return "beforeRestore";
  return "named";
}

interface HistoryPanelProps {
  noteId: number;
  noteTitle: string;
  role: "owner" | "editor" | "viewer";
  /** The note as it reads now: the preview marks changes against it. */
  currentHtml: string;
  /** A restore went through: the open page must load the new text. */
  onRestored: () => void;
}

export function HistoryPanel({
  noteId,
  noteTitle,
  role,
  currentHtml,
  onRestored,
}: HistoryPanelProps) {
  const t = useTranslations("notas");
  const locale = useLocale();
  const req = useRotomRequest<NoteVersion[]>(
    DocumentsService.getVersions,
    noteId,
  );
  const canWrite = role !== "viewer";
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<NoteVersion | null>(null);

  const versions = req.data ?? [];
  const kindLabel = (v: NoteVersion) => {
    const k = versionKind(v.label);
    return k === "auto"
      ? t("history.auto")
      : k === "beforeRestore"
        ? t("history.beforeRestore")
        : (v.label ?? "");
  };
  const whenOf = (v: NoteVersion) => timeAgo(v.createdAt, { locale });
  const authorOf = (v: NoteVersion) =>
    v.authorName || t("history.unknownAuthor");

  const save = async () => {
    const label = name.trim();
    if (!label) return toast(t("history.blankName"), "warn");
    setBusy(true);
    try {
      const res = await DocumentsService.snapshotVersion(noteId, { label });
      if (!res.success)
        return toast(res.userMessage ?? t("history.saveFailed"), "error");
      toast(t("history.saved", { name: label }), "success");
      setNaming(false);
      setName("");
      await req.refetch();
    } catch {
      toast(t("history.saveFailed"), "error");
    } finally {
      setBusy(false);
    }
  };

  // Resolves true when the note went back to that version.
  const restore = async (v: NoteVersion): Promise<boolean> => {
    try {
      const res = await DocumentsService.restoreVersion(v.id);
      if (!res.success) {
        toast(res.userMessage ?? t("history.restoreFailed"), "error");
        return false;
      }
    } catch {
      toast(t("history.restoreFailed"), "error");
      return false;
    }
    toast(t("history.restored", { when: whenOf(v) }), "success");
    setOpen(null);
    onRestored();
    return true;
  };

  return (
    <div aria-label={t("history.label")}>
      {canWrite &&
        (naming ? (
          <form
            className="mb-2.5 px-0.5"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <label
              htmlFor={`nt-ver-name-${noteId}`}
              className="mb-1 block text-xs font-semibold text-nt-ink2"
            >
              {t("history.nameLabel")}
            </label>
            <input
              id={`nt-ver-name-${noteId}`}
              autoFocus
              value={name}
              maxLength={255}
              placeholder={t("history.namePlaceholder")}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setNaming(false);
                }
              }}
              className="h-9 w-full rounded-lg border border-nt-line2 bg-nt-paper px-2.5 text-[13.5px] text-nt-ink placeholder:text-nt-ink3"
            />
            <div className="mt-1.5 flex gap-2">
              <Button type="submit" size="sm" loading={busy}>
                {t("history.saveAction")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setNaming(false)}
                disabled={busy}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        ) : (
          <Button
            variant="neutral"
            size="sm"
            className="mb-2 w-full"
            onClick={() => setNaming(true)}
          >
            <Icon name="plus" size={14} />
            {t("history.save")}
          </Button>
        ))}

      {req.isLoading && versions.length === 0 && (
        <p className="mx-2 my-1.5 text-nt-ink3">{t("history.loading")}</p>
      )}
      {!req.isLoading && req.error && versions.length === 0 && (
        <div className="mx-2 my-1.5 flex flex-col items-start gap-2 text-nt-ink2">
          <p className="m-0">{t("history.loadFailed")}</p>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => void req.refetch()}
          >
            {t("common.retry")}
          </Button>
        </div>
      )}
      {!req.isLoading && !req.error && versions.length === 0 && (
        <p className="mx-2 my-1.5 text-nt-ink3">{t("history.empty")}</p>
      )}

      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {versions.map((v) => (
          <li key={v.id}>
            <button
              type="button"
              onClick={() => setOpen(v)}
              aria-label={t("history.openAria", {
                when: whenOf(v),
                kind: kindLabel(v),
                name: authorOf(v),
              })}
              className="block w-full rounded-[10px] border border-transparent px-3 py-2.5 text-left hover:bg-nt-hover-strong"
            >
              <span className="flex items-center gap-2">
                <b
                  className="min-w-0 flex-1 truncate"
                  title={fullDate(toMs(v.createdAt), locale)}
                >
                  {whenOf(v)}
                </b>
                <Avatar
                  name={authorOf(v)}
                  color="rgb(var(--nt-mk))"
                  size={20}
                />
              </span>
              <span
                className={`block truncate text-[13px] ${versionKind(v.label) === "named" ? "font-semibold text-nt-ink" : "text-nt-ink2"}`}
              >
                {kindLabel(v)}
              </span>
              <span className="block truncate text-xs text-nt-ink3">
                {authorOf(v)}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <p className="mx-2 mb-0 mt-2 text-xs text-nt-ink3">
        {canWrite ? t("history.keep") : t("history.viewerNote")}
      </p>

      {open && (
        <VersionPreview
          title={noteTitle}
          when={whenOf(open)}
          kind={kindLabel(open)}
          versionHtml={open.content ?? ""}
          currentHtml={currentHtml}
          canRestore={canWrite}
          onRestore={() => restore(open)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
