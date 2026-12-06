"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, IconButton, Overlay, MODAL_PANEL, Icon, Avatar } from "../ui";
import { hashColor, COLOR_RGB } from "../../_utils/colors";
import type { NoteVM } from "../../_types";

// Note: a full user-directory picker needs a users search endpoint; for now we
// manage shares by UUID and toggle public visibility. [deferred: user search]
export function ShareDialog({
  note,
  onClose,
  onShare,
  onUnshare,
  onTogglePublic,
}: {
  note: NoteVM;
  onClose: () => void;
  onShare: (uuid: string) => void;
  onUnshare: (uuid: string) => void;
  onTogglePublic: (isPublic: boolean) => void;
}) {
  const t = useTranslations("notas");
  const [uuid, setUuid] = useState("");
  const switchId = useId();

  return (
    <Overlay onClose={onClose} label={t("share.title")} align="center">
      <div className={`${MODAL_PANEL} w-[28.75rem] max-w-[92vw]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-border px-[1.125rem] py-4">
          <Icon name="share" size={17} className="text-nt-accent-fg" />
          <h3 className="m-0 flex-1 truncate text-[1rem] font-[650] text-nt-fg">
            {t("share.title")} «{note.title}»
          </h3>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="p-[1.125rem]">
          <div className="mb-4 flex items-center gap-2">
            <input
              value={uuid}
              onChange={(e) => setUuid(e.target.value)}
              placeholder={t("share.trainerUuid")}
              className="h-9 min-w-0 flex-1 rounded-nt-md border border-nt-border bg-nt-bg-2 px-3 text-[0.8125rem] text-nt-fg placeholder:text-nt-fg-subtle focus:border-nt-accent"
            />
            <Button
              variant="accent"
              size="md"
              disabled={!uuid.trim()}
              onClick={() => {
                onShare(uuid.trim());
                setUuid("");
              }}
            >
              <Icon name="plus" size={14} /> {t("share.add")}
            </Button>
          </div>

          <div className="mb-2 font-nt-display text-[0.6875rem] font-semibold uppercase tracking-[.12em] text-nt-fg-subtle">
            {t("share.shareWith")}
          </div>
          {note.sharedWith.length ? (
            <div className="flex flex-col gap-1">
              {note.sharedWith.map((u) => (
                <div key={u} className="flex items-center gap-2.5 rounded-nt-md px-1.5 py-2 hover:bg-nt-hover">
                  <Avatar name={u} color={`rgb(${COLOR_RGB[hashColor(u)]})`} size={30} decorative />
                  <span className="flex-1 truncate text-[0.8125rem] text-nt-fg">{u}</span>
                  <IconButton
                    size="sm"
                    onClick={() => onUnshare(u)}
                    className="hover:!text-nt-bad"
                    aria-label={t("share.removeAccess")}
                  >
                    <Icon name="x" size={15} />
                  </IconButton>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 text-[0.8125rem] text-nt-fg-subtle">{t("share.onlyYou")}</p>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={!!note.public}
            aria-labelledby={`${switchId}-t`}
            aria-describedby={`${switchId}-d`}
            onClick={() => onTogglePublic(!note.public)}
            className="mt-4 flex w-full items-center gap-2.5 rounded-nt-md border border-nt-border bg-nt-bg-1 px-3 py-2.5 text-left transition-colors hover:bg-nt-hover"
          >
            <Icon name={note.public ? "globe" : "lock"} size={16} className="text-nt-accent-fg" />
            <span className="flex-1">
              <span id={`${switchId}-t`} className="block text-[0.8125rem] font-medium text-nt-fg">
                {note.public ? t("share.public") : t("share.private")}
              </span>
              <span id={`${switchId}-d`} className="block text-[0.71875rem] text-nt-fg-muted">
                {note.public ? t("share.publicDesc") : t("share.privateDesc")}
              </span>
            </span>
            <span
              className={`relative h-5 w-9 flex-none rounded-full transition-colors ${
                note.public ? "bg-nt-accent" : "bg-nt-hover-strong"
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full transition-[left] ${
                  note.public ? "left-[1.125rem] bg-nt-on-accent" : "left-0.5 bg-nt-fg-muted"
                }`}
              />
            </span>
          </button>
        </div>
      </div>
    </Overlay>
  );
}
