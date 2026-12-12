"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { NoteFolder, NoteTag } from "@boffmedia/shared";
import { Icon, IconButton, MiniTag } from "./ui";
import { outline } from "../_utils/wikilinks";
import { wordCount } from "../_utils/content";
import { fullDate } from "../_utils/format";
import { MARKERS, markerOfType } from "../_utils/colors";
import type { NoteVM } from "../_types";

// The page's details panel (RF-14): Esquema (jump between headings) and Info. Info shows only
// what the API can back today: created / edited, size, folder, tags and marker colour. No links,
// sharing or history (those arrive with their slices).
//
// Layout: 300px beside the page (270 at m-compact). At m-narrow / m-compact it floats over the
// page's right edge, at m-phone it is a bottom sheet; the parent must be `relative`.
interface ContextPanelProps {
  note: NoteVM;
  /** Current HTML of the open note (outline + word count). */
  activeContent: string;
  /** Live word count from the editor; derived from `activeContent` when omitted. */
  words?: number;
  folders: NoteFolder[];
  tags: NoteTag[];
  onScrollTo: (title: string) => void;
  onClose?: () => void;
  /** Makes the Carpeta chip a button that opens "Mover a…". */
  onMove?: () => void;
  /** Makes the Color chip a button that opens the marker picker. */
  onColor?: () => void;
}

type Tab = "outline" | "info";

export function ContextPanel(props: ContextPanelProps) {
  const t = useTranslations("notas");
  const locale = useLocale();
  const { note, activeContent, folders, tags } = props;
  const [tab, setTab] = useState<Tab>("outline");
  const uid = useId();

  const headings = useMemo(() => outline(activeContent), [activeContent]);
  const folder = folders.find((f) => f.id === note.folderId);
  const marker = markerOfType((note as { type?: number | null }).type);
  const words = props.words ?? wordCount(activeContent);

  return (
    <aside
      aria-label={t("panel.label")}
      className="flex min-h-0 w-[300px] flex-none flex-col border-l border-nt-line bg-nt-paper m-compact:w-[270px] m-rail:absolute m-rail:inset-y-0 m-rail:right-0 m-rail:z-20 m-rail:border-nt-line2 m-rail:shadow-[var(--nt-shadow)] m-phone:absolute m-phone:inset-x-0 m-phone:bottom-0 m-phone:left-0 m-phone:top-auto m-phone:h-[72%] m-phone:w-auto m-phone:rounded-t-[18px] m-phone:border m-phone:border-nt-line2"
    >
      <div className="flex h-14 flex-none items-center gap-1 border-b border-nt-line px-2.5 m-compact:h-11">
        <div role="tablist" aria-label={t("panel.label")} className="inline-flex flex-1 gap-0.5 rounded-[9px] bg-nt-hover-strong p-[3px]">
          {(["outline", "info"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={`${uid}-tab-${k}`}
              aria-selected={tab === k}
              aria-controls={`${uid}-body`}
              onClick={() => setTab(k)}
              className={`inline-flex h-7 flex-1 items-center justify-center rounded-[7px] px-[11px] text-[13px] font-semibold m-phone:h-10 ${
                tab === k ? "bg-nt-raise text-nt-ink shadow-[0_1px_3px_rgb(20_27_45/.18)]" : "text-nt-ink2"
              }`}
            >
              {t(`panel.${k}`)}
            </button>
          ))}
        </div>
        {props.onClose && (
          <IconButton onClick={props.onClose} aria-label={t("page.closeDetails")}>
            <Icon name="x" size={18} />
          </IconButton>
        )}
      </div>

      <div
        id={`${uid}-body`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${tab}`}
        className="nt-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-[30px] pt-3.5 text-[13.5px]"
      >
        {tab === "outline" &&
          (headings.length ? (
            headings.map((h, i) => (
              <button
                key={i}
                type="button"
                onClick={() => props.onScrollTo(h.text)}
                className={`block w-full rounded-[7px] px-2 py-1.5 text-left font-[550] text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink ${
                  h.level === 1 ? "" : h.level === 2 ? "pl-4" : "pl-[22px] font-normal"
                }`}
              >
                {h.text}
              </button>
            ))
          ) : (
            <p className="mx-2 my-1.5 text-nt-ink3">{t("panel.outlineEmpty")}</p>
          ))}

        {tab === "info" && (
          <dl className="m-0 grid grid-cols-[96px_1fr] items-start gap-x-2.5 gap-y-[9px]">
            <Row label={t("panel.folder")}>
              <Chip onClick={props.onMove} aria-label={props.onMove ? t("page.moveTo") : undefined}>
                <Icon name="folder" size={13} />
                {folder?.name ?? t("move.root")}
              </Chip>
            </Row>
            <Row label={t("panel.color")}>
              <Chip onClick={props.onColor} aria-label={props.onColor ? t("page.color") : undefined}>
                {marker ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-[13px] w-[7px] -rotate-[8deg] rounded-[3px_5px_4px_6px]"
                    style={{ background: `rgb(${MARKERS[marker].rgb})` }}
                  />
                ) : (
                  <span aria-hidden="true" className="inline-block h-[13px] w-[7px] -rotate-[8deg] rounded-[3px_5px_4px_6px] shadow-[inset_0_0_0_1.5px_var(--nt-line2)]" />
                )}
                {t(`colors.${marker ?? "none"}`)}
              </Chip>
            </Row>
            <Row label={t("panel.tags")}>
              {note.tags.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {note.tags.map((id) => {
                    const tag = tags.find((x) => x.id === id);
                    return tag ? <MiniTag key={id} label={tag.label} color={tag.color} /> : null;
                  })}
                </span>
              ) : (
                <span className="text-nt-ink3">{t("panel.noTags")}</span>
              )}
            </Row>
            <Row label={t("panel.created")}>{fullDate(note.createdMs, locale)}</Row>
            <Row label={t("panel.edited")}>{fullDate(note.updatedMs, locale)}</Row>
            <Row label={t("panel.size")}>{t("panel.words", { count: words })}</Row>
          </dl>
        )}
      </div>
    </aside>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-nt-ink3">{label}</dt>
      <dd className="m-0 min-w-0">{children}</dd>
    </>
  );
}

// `.chip`: 24px pill. A button only when the page wired an action to it.
function Chip({
  children,
  onClick,
  ...rest
}: {
  children: ReactNode;
  onClick?: () => void;
  "aria-label"?: string;
}) {
  const cls = "inline-flex h-6 max-w-full items-center gap-[5px] whitespace-nowrap rounded-xl bg-nt-hover-strong px-[9px] text-xs font-semibold text-nt-ink2";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} hover:bg-nt-press hover:text-nt-ink`} {...rest}>
      {children}
    </button>
  ) : (
    <span className={cls}>{children}</span>
  );
}
