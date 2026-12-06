"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Icon, IconButton } from "../ui";
import { useNotesTheme, ACCENT_OPTIONS, type Theme, type Reading, type Width } from "../../_hooks/useNotesTheme";

function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { v: T; l: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[0.78125rem] text-nt-fg-muted">{label}</span>
      <div className="flex gap-0.5 rounded-nt-md border border-nt-border bg-nt-bg-1 p-0.5">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            aria-pressed={value === o.v}
            onClick={() => onChange(o.v)}
            className={`h-8 rounded-nt-sm px-2.5 text-[0.75rem] transition-colors ${
              value === o.v ? "bg-nt-accent/15 text-nt-accent-fg" : "text-nt-fg-muted hover:text-nt-fg"
            }`}
          >
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TweaksPanel() {
  const [open, setOpen] = useState(false);
  const t = useTranslations("notas");
  const theme = useNotesTheme();

  return (
    <div className="fixed bottom-4 left-4 z-[80] max-md:hidden">
      {open && (
        <div className="mb-2 w-[17.5rem] rounded-nt-xl border border-nt-border-2 bg-nt-panel p-3.5 shadow-[0_18px_50px_-12px_rgba(0,0,0,.7)]">
          <div className="mb-3 font-nt-display text-[0.6875rem] font-semibold uppercase tracking-[.14em] text-nt-fg-subtle">
            {t("tweaks.appearance")}
          </div>
          <div className="flex flex-col gap-3">
            <Seg<Theme>
              label={t("tweaks.theme")}
              value={theme.theme}
              options={[
                { v: "dark", l: t("tweaks.dark") },
                { v: "light", l: t("tweaks.light") },
              ]}
              onChange={theme.setTheme}
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-[0.78125rem] text-nt-fg-muted">{t("tweaks.accent")}</span>
              <div className="flex gap-1.5">
                {ACCENT_OPTIONS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-pressed={theme.accent === hex}
                    onClick={() => theme.setAccent(hex)}
                    aria-label={`${t("tweaks.accent")} ${hex}`}
                    className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                      theme.accent === hex ? "border-nt-fg" : "border-transparent"
                    }`}
                    style={{ background: hex }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="mb-3 mt-4 font-nt-display text-[0.6875rem] font-semibold uppercase tracking-[.14em] text-nt-fg-subtle">
            {t("tweaks.reading")}
          </div>
          <div className="flex flex-col gap-3">
            <Seg<Reading>
              label={t("tweaks.typography")}
              value={theme.reading}
              options={[
                { v: "sans", l: "Sans" },
                { v: "serif", l: "Serif" },
              ]}
              onChange={theme.setReading}
            />
            <Seg<Width>
              label={t("tweaks.width")}
              value={theme.width}
              options={[
                { v: "normal", l: t("tweaks.normal") },
                { v: "wide", l: t("tweaks.wide") },
              ]}
              onChange={theme.setWidth}
            />
          </div>
        </div>
      )}
      <IconButton
        size="lg"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("tweaks.settingsLabel")}
        aria-expanded={open}
        className="!rounded-full !border-nt-border-2 bg-nt-elevated shadow-[0_10px_30px_-10px_rgba(0,0,0,.6)]"
      >
        <Icon name="settings" size={18} />
      </IconButton>
    </div>
  );
}
