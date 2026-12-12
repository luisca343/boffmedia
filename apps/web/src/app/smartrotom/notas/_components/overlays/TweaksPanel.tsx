"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Icon, IconButton, Kbd, Overlay } from "../ui";
import { MARKER_KEYS, MARKERS } from "../../_utils/colors";
import { useNotesTheme, type Theme, type Reading, type Width } from "../../_hooks/useNotesTheme";

// The Ajustes sheet (RF-12): theme (follows SmartRotom), rotulador colour, page font, page width,
// the Papelera retention (only when the server purges, RF-45), and the shortcuts that work in this slice. Changes apply at once and persist on this device.
// The page renders it while Ajustes is open; Esc, the scrim and the close button all call onClose.

function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { v: T; l: string; icon?: "sun" | "moon" }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-0.5 rounded-[9px] bg-nt-hover-strong p-[3px]">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={`inline-flex h-7 items-center justify-center gap-[5px] rounded-[7px] px-[11px] text-[13px] font-semibold m-phone:h-10 ${
            value === o.v ? "bg-nt-raise text-nt-ink shadow-[0_1px_3px_rgb(20_27_45/.18)]" : "text-nt-ink2"
          }`}
        >
          {o.icon && <Icon name={o.icon} size={15} />}
          {o.l}
        </button>
      ))}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <span className="mb-[5px] block text-xs font-semibold text-nt-ink2">{label}</span>
      {children}
      {hint && <p className="m-0 mt-1.5 text-[12.5px] text-nt-ink3">{hint}</p>}
    </div>
  );
}

const SHORTCUTS: { id: "search" | "newNote" | "panel" | "back" | "forward" | "escape"; keys: string }[] = [
  { id: "search", keys: "Ctrl K" },
  { id: "newNote", keys: "Ctrl Alt N" },
  { id: "panel", keys: "Ctrl \\" },
  { id: "back", keys: "Alt ←" },
  { id: "forward", keys: "Alt →" },
  { id: "escape", keys: "Esc" },
];

export function TweaksPanel({ onClose, trashDays }: { onClose: () => void; trashDays?: number | null }) {
  const t = useTranslations("notas");
  const theme = useNotesTheme();

  return (
    <Overlay onClose={onClose} label={t("settings.title")} align="start">
      <aside className="fixed inset-y-0 right-0 z-[1] flex w-[380px] max-w-full animate-nt-in motion-reduce:animate-none flex-col border-l border-nt-line2 bg-nt-raise text-nt-ink shadow-[var(--nt-shadow)]">
        <div className="flex flex-none items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {t("settings.title")}
          </h2>
          <IconButton onClick={onClose} aria-label={t("settings.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="nt-scroll flex min-h-0 flex-1 flex-col gap-[22px] overflow-y-auto px-[18px] py-4">
          <Field label={t("settings.theme")} hint={t("settings.themeHint")}>
            <Seg<Theme>
              label={t("settings.theme")}
              value={theme.theme}
              options={[
                { v: "light", l: t("settings.light"), icon: "sun" },
                { v: "dark", l: t("settings.dark"), icon: "moon" },
              ]}
              onChange={theme.setTheme}
            />
          </Field>

          <Field label={t("settings.marker")} hint={t("settings.markerHint")}>
            <div role="group" aria-label={t("settings.marker")} className="flex flex-wrap items-center gap-2.5">
              {MARKER_KEYS.map((m) => {
                const on = theme.marker === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    aria-label={t(`colors.${m}`)}
                    title={t(`colors.${m}`)}
                    onClick={() => theme.setMarker(m)}
                    className={`size-[30px] -rotate-[4deg] rounded-[9px_12px_10px_13px] border-2 m-phone:size-10 ${
                      on ? "border-nt-ink shadow-[inset_0_0_0_2px_rgb(var(--nt-paper))]" : "border-transparent"
                    }`}
                    style={{ background: `rgb(${MARKERS[m].rgb})` }}
                  >
                    {on && <Icon name="check" size={14} className="mx-auto text-[#141B2D]" />}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label={t("settings.font")}>
            <Seg<Reading>
              label={t("settings.font")}
              value={theme.reading}
              options={[
                { v: "sans", l: t("settings.sans") },
                { v: "serif", l: t("settings.serif") },
              ]}
              onChange={theme.setReading}
            />
          </Field>

          <Field label={t("settings.width")}>
            <Seg<Width>
              label={t("settings.width")}
              value={theme.width}
              options={[
                { v: "normal", l: t("settings.widthNormal") },
                { v: "wide", l: t("settings.widthWide") },
              ]}
              onChange={theme.setWidth}
            />
          </Field>

          {trashDays != null && (
            <Field label={t("settings.trash")}>
              <p className="m-0 text-nt-ink2">{trashDays === 0 ? t("trash.noPurge") : t("trash.autoNote", { days: trashDays })}</p>
            </Field>
          )}

          <Field label={t("settings.shortcuts")}>
            <ul className="m-0 flex list-none flex-col gap-[7px] p-0">
              {SHORTCUTS.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-nt-ink2">{t(`keys.${s.id}`)}</span>
                  <Kbd>{s.keys}</Kbd>
                </li>
              ))}
            </ul>
          </Field>
        </div>
      </aside>
    </Overlay>
  );
}
