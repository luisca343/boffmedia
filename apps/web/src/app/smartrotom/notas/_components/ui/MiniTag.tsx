"use client";

import type { MouseEvent } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "./Icon";
import { rgbOf } from "../../_utils/colors";

// Tag pill: ink at full over the same hue at ~14% — one pattern for list, header,
// picker. Data-driven hue → inline style (Tailwind can't express arbitrary tints).
// With `onClick` the label is a real button; `removable` adds a second, labelled
// button (24px hit area, drawn inside the pill with negative margins).
export function MiniTag({
  label,
  color,
  onClick,
  removable,
  onRemove,
}: {
  label: string;
  color: string;
  onClick?: (e: MouseEvent) => void;
  removable?: boolean;
  onRemove?: () => void;
}) {
  const t = useTranslations("notas");
  const rgb = rgbOf(color);
  const body = (
    <>
      <span className="opacity-70">#</span>
      {label}
    </>
  );
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-[0.4375rem] py-px text-[0.6875rem] font-[550] leading-normal"
      style={{
        background: `rgb(${rgb} / .14)`,
        // The label is the tag colour shifted per theme (tokens in the Notas theme) so it reads on its tint.
        color: `color-mix(in srgb, rgb(${rgb}) var(--nt-tag-ink-keep), var(--nt-tag-ink-toward))`,
      }}
    >
      {onClick ? (
        <button type="button" onClick={onClick} className="inline-flex items-center gap-1 rounded-full">
          {body}
        </button>
      ) : (
        body
      )}
      {removable && (
        <button
          type="button"
          aria-label={t("common.removeTag", { label })}
          className="-my-1 -mr-1.5 ml-0 inline-flex size-6 items-center justify-center rounded-full hover:bg-nt-hover-strong"
          onClick={(e) => {
            e.stopPropagation();
            onRemove?.();
          }}
        >
          <Icon name="x" size={11} />
        </button>
      )}
    </span>
  );
}
