"use client";

import type { MouseEvent } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "./Icon";
import { rgbOf } from "../../_utils/colors";

// Tag chip (`.chip`): 24px pill on the hover tint, the tag's marker as a small dab, then "#label".
// The hue is data (inline style); the label stays ink so contrast never depends on it.
// With `onClick` the label is a real button; `removable` adds a second, labelled button
// whose 24px hit area is drawn inside the chip with negative margins.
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
  const body = (
    <>
      <span
        aria-hidden="true"
        className="inline-block h-[13px] w-[7px] flex-none -rotate-[8deg] rounded-[3px_5px_4px_6px]"
        style={{ background: `rgb(${rgbOf(color)})` }}
      />
      <span className="truncate">#{label}</span>
    </>
  );
  return (
    <span
      className={`inline-flex h-6 max-w-full items-center gap-[5px] whitespace-nowrap rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2 ${
        onClick || removable ? "m-phone:h-11" : ""
      }`}
    >
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="-mx-1 inline-flex h-6 min-w-0 items-center gap-[5px] rounded-full px-1 hover:text-nt-ink m-phone:h-11"
        >
          {body}
        </button>
      ) : (
        body
      )}
      {removable && (
        <button
          type="button"
          aria-label={t("common.removeTag", { label })}
          className="-my-1 -mr-[9px] -ml-0.5 inline-flex size-6 items-center justify-center rounded-md hover:bg-nt-hover-strong m-phone:size-11"
          onClick={(e) => {
            e.stopPropagation();
            onRemove?.();
          }}
        >
          <Icon name="x" size={12} />
        </button>
      )}
    </span>
  );
}
