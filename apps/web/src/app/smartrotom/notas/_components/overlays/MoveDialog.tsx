"use client";

import { useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import type { NoteFolder } from "@boffmedia/shared";
import { Button, IconButton, Icon, Overlay, MODAL_PANEL } from "../ui";
import { buildFolderTree, descendants, visibleRows } from "../../_utils/tree";
import { toMarkerKey, MARKERS } from "../../_utils/colors";

// "Mover a…" (RF-10): pick a folder (or the root) for one note, several notes, or a folder.
// The tree is fully open so every destination is one step away. A radio group: arrows move,
// Enter or "Mover aquí" confirms. When a folder is being moved, itself and its descendants are
// disabled (a folder cannot go inside itself) and the reason is spoken by `move.invalid`.
export function MoveDialog({
  folders,
  subject,
  currentFolderId,
  movingFolderId,
  busy = false,
  onPick,
  onClose,
}: {
  folders: NoteFolder[];
  /** What is being moved, shown under the title: a note title or "3 notas". */
  subject?: string;
  /** Where it is now; that row reads "Está aquí" and cannot be chosen. `undefined` = several places. */
  currentFolderId?: number | null;
  /** Set when the thing being moved is a folder. */
  movingFolderId?: number;
  busy?: boolean;
  onPick: (folderId: number | null) => void;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const group = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<number | null | undefined>(undefined);

  const rows = useMemo(() => {
    const tree = buildFolderTree(folders);
    const all = new Set(folders.map((f) => f.id));
    return visibleRows(tree, all);
  }, [folders]);
  const blocked = useMemo(
    () => (movingFolderId != null ? descendants(folders, movingFolderId) : new Set<number>()),
    [folders, movingFolderId],
  );

  type Opt = { id: number | null; label: string; depth: number; disabled: boolean; here: boolean; rgb?: string };
  const opts: Opt[] = [
    { id: null, label: t("move.root"), depth: 0, disabled: currentFolderId === null, here: currentFolderId === null },
    ...rows.map((f) => {
      const mk = toMarkerKey(f.color);
      return {
        id: f.id,
        label: f.name,
        depth: f.depth + 1,
        disabled: blocked.has(f.id) || currentFolderId === f.id,
        here: currentFolderId === f.id,
        rgb: mk ? MARKERS[mk].rgb : undefined,
      };
    }),
  ];

  const enabled = opts.filter((o) => !o.disabled);
  const canConfirm = sel !== undefined && enabled.some((o) => o.id === sel);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const at = enabled.findIndex((o) => o.id === sel);
    const next = e.key === "ArrowDown" ? (at + 1) % enabled.length : (at - 1 + enabled.length) % enabled.length;
    const o = enabled[Math.max(0, next)];
    if (!o) return;
    setSel(o.id);
    requestAnimationFrame(() => group.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  };

  const title = t("move.title");
  return (
    <Overlay onClose={onClose} label={title} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[520px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <div className="min-w-0 flex-1">
            <h2 className="m-0 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">{title}</h2>
            {subject && <p className="m-0 truncate text-[12.5px] text-nt-ink3">{subject}</p>}
          </div>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="nt-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <div ref={group} role="radiogroup" aria-label={title} onKeyDown={onKeyDown} className="flex flex-col">
            {opts.map((o) => {
              const checked = sel === o.id;
              return (
                <button
                  key={o.id ?? "root"}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  aria-disabled={o.disabled || undefined}
                  disabled={o.disabled}
                  tabIndex={checked || (sel === undefined && o === enabled[0]) ? 0 : -1}
                  onClick={() => setSel(o.id)}
                  onDoubleClick={() => !o.disabled && onPick(o.id)}
                  style={{ paddingLeft: 10 + o.depth * 18 }}
                  className={`flex min-h-10 w-full items-center gap-2.5 rounded-[9px] py-2 pr-2.5 text-left hover:bg-nt-hover-strong disabled:cursor-not-allowed disabled:opacity-50 m-phone:min-h-11 ${
                    checked ? "bg-nt-pen-soft shadow-[inset_0_0_0_2px_rgb(var(--nt-pen))]" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex size-[17px] flex-none items-center justify-center rounded-full border-[1.6px] ${
                      checked ? "border-nt-pen bg-nt-pen text-nt-paper" : "border-nt-line2 text-transparent"
                    }`}
                  >
                    <Icon name="check" size={11} />
                  </span>
                  {o.id === null ? (
                    <Icon name="home" size={16} />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-block h-[17px] w-[9px] flex-none -rotate-[8deg] rounded-[3px_5px_4px_6px]"
                      style={{ background: o.rgb ? `rgb(${o.rgb})` : "transparent", boxShadow: o.rgb ? undefined : "inset 0 0 0 1.5px var(--nt-line2)" }}
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate font-semibold">{o.label}</span>
                  {o.here && <span className="flex-none text-[12.5px] text-nt-ink3">{t("move.here")}</span>}
                </button>
              );
            })}
          </div>
          {blocked.size > 0 && <p className="mx-2.5 mb-0 mt-3 text-[12.5px] text-nt-ink3">{t("move.invalid")}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="neutral" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant="accent" disabled={!canConfirm} loading={busy} onClick={() => sel !== undefined && onPick(sel)}>
            {t("move.confirm")}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
