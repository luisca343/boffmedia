"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button, IconButton, Overlay, MODAL_PANEL, Icon } from "../ui";
import { useRotomRequest } from "@/hooks/useRotomRequest";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import type { NoteVersion } from "@boffmedia/shared";
import { fullDate, toMs } from "../../_utils/format";
import type { NoteVM } from "../../_types";

export function VersionHistory({
  note,
  onClose,
  onRestore,
}: {
  note: NoteVM;
  onClose: () => void;
  onRestore: (versionId: number) => void;
}) {
  const t = useTranslations("notas");
  const locale = useLocale();
  const { data, isLoading } = useRotomRequest<NoteVersion[]>(DocumentsService.getVersions, note.id);
  const versions = data ?? [];

  return (
    <Overlay onClose={onClose} label={t("history.title")} align="center">
      <div className={`${MODAL_PANEL} w-[28.75rem] max-w-[92vw]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-border px-[1.125rem] py-4">
          <Icon name="history" size={17} className="text-nt-accent-fg" />
          <h3 className="m-0 flex-1 truncate text-[1rem] font-[650] text-nt-fg">{t("history.title")}</h3>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="nt-scroll max-h-[26.25rem] overflow-auto p-2.5">
          {isLoading ? (
            <div className="px-3 py-10 text-center text-[0.8125rem] text-nt-fg-subtle">{t("history.loading")}</div>
          ) : versions.length === 0 ? (
            <div className="px-3 py-10 text-center text-[0.8125rem] leading-[1.6] text-nt-fg-subtle">
              {t("history.empty")}
              <br />
              {t("history.emptyHint")}
            </div>
          ) : (
            versions.map((v, i) => (
              <div key={v.id} className="group flex gap-3 rounded-nt-md px-3.5 py-3 hover:bg-nt-hover">
                <div className="flex flex-col items-center">
                  <span
                    className={`mt-1 h-[0.6875rem] w-[0.6875rem] flex-none rounded-full border-2 border-nt-accent ${
                      i === 0 ? "bg-nt-accent" : "bg-nt-bg-2"
                    }`}
                  />
                  {i < versions.length - 1 && <span className="my-1 w-0.5 flex-1 bg-nt-border-2" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[0.8125rem] font-medium text-nt-fg">
                      {v.label || (i === 0 ? t("history.current") : t("history.version", { num: versions.length - i }))}
                    </span>
                    <span className="text-[0.6875rem] tabular-nums text-nt-fg-subtle">{t("history.words", { count: v.words })}</span>
                  </div>
                  <div className="mt-0.5 text-[0.71875rem] text-nt-fg-subtle">{fullDate(toMs(v.createdAt), locale)}</div>
                </div>
                {i !== 0 && (
                  <Button
                    variant="neutral"
                    size="sm"
                    onClick={() => {
                      onRestore(v.id);
                      onClose();
                    }}
                    className="self-center opacity-0 focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-100"
                  >
                    {t("history.restoreBtn")}
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </Overlay>
  );
}
