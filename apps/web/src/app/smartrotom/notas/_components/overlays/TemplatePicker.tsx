"use client";

import { useTranslations } from "next-intl";
import { IconButton, Overlay, MODAL_PANEL, Icon } from "../ui";
import { TEMPLATES } from "../../_data/templates";

export function TemplatePicker({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (tpl: { name: string; content: string }) => void;
}) {
  const t = useTranslations("notas");
  return (
    <Overlay onClose={onClose} label={t("templates.title")} align="center">
      <div className={`${MODAL_PANEL} w-[35rem] max-w-[92vw] max-h-[85dvh] overflow-auto`}>
        <div className="flex items-center gap-2.5 border-b border-nt-border px-[1.125rem] py-4">
          <Icon name="layers" size={18} className="text-nt-accent-fg" />
          <h3 className="m-0 flex-1 text-[1rem] font-[650] text-nt-fg">{t("commands.fromTemplate")}</h3>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="grid gap-2 p-[1.125rem] sm:grid-cols-2">
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              onClick={() => {
                onPick({ name: t(tpl.nameKey), content: t(tpl.contentKey) });
                onClose();
              }}
              className="flex items-start gap-3 rounded-nt-md border border-nt-border bg-nt-bg-1 p-3 text-left transition-colors hover:border-nt-border-2 hover:bg-nt-hover"
            >
              <span className="grid h-9 w-9 flex-none place-items-center rounded-nt-md bg-nt-accent/15 text-nt-accent-fg">
                <Icon name={tpl.icon} size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.84375rem] font-semibold text-nt-fg">{t(tpl.nameKey)}</span>
                <span className="mt-0.5 block text-[0.75rem] leading-[1.4] text-nt-fg-muted">{t(tpl.descKey)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </Overlay>
  );
}
