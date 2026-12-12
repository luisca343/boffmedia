"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type { NoteTag } from "@boffmedia/shared";
import { Dab, Icon } from "../ui";
import { ThemedLayer } from "../ui/ThemedLayer";

export function TagPicker({
  tags,
  current,
  x,
  y,
  onClose,
  onToggle,
  onCreate,
}: {
  tags: NoteTag[];
  current: number[];
  x: number;
  y: number;
  onClose: () => void;
  onToggle: (tagId: number) => void;
  onCreate: (label: string) => void;
}) {
  const t = useTranslations("notas");
  const [q, setQ] = useState("");
  const filtered = tags.filter((t) => t.label.toLowerCase().includes(q.toLowerCase()));
  const canCreate = q.trim() && !tags.some((t) => t.label.toLowerCase() === q.trim().toLowerCase());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <ThemedLayer>
      <div className="fixed inset-0 z-[300]" onMouseDown={onClose}>
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute w-[15rem] overflow-hidden rounded-xl border border-nt-line2 bg-nt-raise text-nt-ink shadow-[var(--nt-shadow)]"
          style={{ left: Math.min(x, window.innerWidth - 250), top: Math.min(y, window.innerHeight - 300) }}
        >
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canCreate) {
                onCreate(q.trim());
                setQ("");
              }
            }}
            placeholder={t("tagPicker.placeholder")}
            aria-label={t("tagPicker.placeholder")}
            className="h-10 w-full border-b border-nt-line bg-transparent px-3 text-[0.8125rem] text-nt-ink placeholder:text-nt-ink3"
          />
          <div className="nt-scroll max-h-[13.75rem] overflow-auto p-1.5">
            {filtered.map((t) => {
              const on = current.includes(t.id);
              return (
                <button
                  type="button"
                  key={t.id}
                  aria-pressed={on}
                  onClick={() => onToggle(t.id)}
                  className="flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[0.8125rem] text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink"
                >
                  <Dab color={t.color} />
                  <span className="flex-1 truncate">{t.label}</span>
                  {on && <Icon name="check" size={14} />}
                </button>
              );
            })}
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  onCreate(q.trim());
                  setQ("");
                }}
                className="flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[0.8125rem] font-semibold text-nt-pen hover:bg-nt-hover-strong"
              >
                <Icon name="plus" size={14} />
                {t("tagPicker.create", { name: q.trim() })}
              </button>
            )}
          </div>
        </div>
      </div>
    </ThemedLayer>,
    document.body,
  );
}
