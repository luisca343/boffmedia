"use client";

import { useTranslations } from "next-intl";
import { Icon, IconButton } from "./ui";
import { BULK_CAP } from "../_utils/bulk";

// The multi-select bar (RF-10): replaces the list header while selecting. Move, pin and trash run
// over the selection one note at a time; above BULK_CAP the three actions turn off and the bar says
// why (the page reports "N de M" afterwards when some of them fail).
export function BulkBar({
  count,
  allPinned,
  busy = false,
  onClear,
  onMove,
  onPin,
  onTrash,
}: {
  count: number;
  /** Every selected note is already pinned: the pin button then unpins. */
  allPinned: boolean;
  busy?: boolean;
  onClear: () => void;
  onMove: () => void;
  onPin: () => void;
  onTrash: () => void;
}) {
  const t = useTranslations("notas");
  const over = count > BULK_CAP;
  const off = count === 0 || over || busy;
  return (
    <div className="flex h-14 flex-none items-center gap-1 border-b border-nt-line bg-nt-pen-soft pl-3 pr-2.5 m-compact:h-11">
      <IconButton className="m-phone:!h-11 m-phone:!min-w-11" onClick={onClear} aria-label={t("list.exitSelect")}>
        <Icon name="x" size={18} />
      </IconButton>
      <b role="status" className={`min-w-0 flex-1 truncate ${over ? "text-nt-bad" : ""}`}>
        {over ? t("bulk.cap", { max: BULK_CAP }) : count ? t("bulk.selected", { count }) : t("bulk.none")}
      </b>
      <IconButton onClick={onMove} disabled={off} aria-label={t("bulk.move")} title={t("bulk.move")}>
        <Icon name="folder" size={18} />
      </IconButton>
      <IconButton
        onClick={onPin}
        disabled={off}
        aria-label={allPinned ? t("bulk.unpin") : t("bulk.pin")}
        title={allPinned ? t("bulk.unpin") : t("bulk.pin")}
      >
        <Icon name="pin" size={18} />
      </IconButton>
      <IconButton onClick={onTrash} disabled={off} aria-label={t("bulk.trash")} title={t("bulk.trash")}>
        <Icon name="trash" size={18} />
      </IconButton>
    </div>
  );
}
