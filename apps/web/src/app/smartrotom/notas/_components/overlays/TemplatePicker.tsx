"use client";

import { useTranslations } from "next-intl";
import { IconButton, Overlay, MODAL_PANEL, Icon } from "../ui";
import { TEMPLATES } from "../../_data/templates";
import { MARKERS } from "../../_utils/colors";

// "Desde plantilla" (RF-09): the built-in starters, from Nueva nota or the empty state. Choosing
// one closes the dialog and hands name + content to the page, which creates the note.
export function TemplatePicker({
  onClose,
  onPick,
  own = [],
}: {
  onClose: () => void;
  onPick: (tpl: { name: string; content: string }) => void;
  /** The player's own templates (RF-50), listed after the built-ins. */
  own?: { id: number; name: string; content: string }[];
}) {
  const t = useTranslations("notas");
  const title = t("editor.fromTemplate");
  return (
    <Overlay onClose={onClose} label={title} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[640px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">{title}</h2>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <ul className="nt-scroll m-0 grid min-h-0 flex-1 list-none grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3.5 overflow-y-auto p-[18px]">
          {TEMPLATES.map((tpl) => (
            <li key={tpl.id} className="flex">
              <button
                type="button"
                onClick={() => {
                  onPick({ name: t(tpl.nameKey), content: t(tpl.contentKey) });
                  onClose();
                }}
                className="flex w-full flex-col gap-2 rounded-[14px] border border-nt-line2 bg-nt-raise p-3.5 text-left hover:bg-nt-hover-strong"
              >
                <span aria-hidden="true" className="flex h-[92px] w-full flex-col gap-1.5 rounded-[9px] bg-nt-side p-[11px]">
                  <i className="block h-2.5 w-[55%] rounded-[3px]" style={{ background: `rgb(${MARKERS[tpl.marker].rgb})` }} />
                  <i className="block h-1.5 rounded-[3px] bg-nt-line2" />
                  <i className="block h-1.5 w-[80%] rounded-[3px] bg-nt-line2" />
                  <i className="block h-1.5 w-[65%] rounded-[3px] bg-nt-line2" />
                </span>
                <span className="text-[15px] font-bold text-nt-ink">{t(tpl.nameKey)}</span>
                <span className="text-[13px] text-nt-ink2">{t(tpl.descKey)}</span>
              </button>
            </li>
          ))}
          {own.map((tpl) => (
            <li key={`own-${tpl.id}`} className="flex">
              <button
                type="button"
                onClick={() => {
                  onPick({ name: tpl.name, content: tpl.content });
                  onClose();
                }}
                className="flex w-full flex-col gap-2 rounded-[14px] border border-nt-line2 bg-nt-raise p-3.5 text-left hover:bg-nt-hover-strong"
              >
                <span aria-hidden="true" className="flex h-[92px] w-full flex-col gap-1.5 rounded-[9px] bg-nt-side p-[11px]">
                  <i className="block h-2.5 w-[55%] rounded-[3px]" style={{ background: `rgb(${MARKERS.m3.rgb})` }} />
                  <i className="block h-1.5 rounded-[3px] bg-nt-line2" />
                  <i className="block h-1.5 w-[80%] rounded-[3px] bg-nt-line2" />
                  <i className="block h-1.5 w-[65%] rounded-[3px] bg-nt-line2" />
                </span>
                <span className="break-words text-[15px] font-bold text-nt-ink">{tpl.name}</span>
                <span className="text-[13px] text-nt-ink2">{t("templates.own")}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Overlay>
  );
}
