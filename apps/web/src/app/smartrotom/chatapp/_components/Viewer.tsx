"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { minecraftAvatarUrl } from "@boffmedia/asset-paths";
import { useCameraGalleryStore } from "@/stores/cameraGalleryStore";
import type { ChatVM, MsgVM } from "../_types/view";
import { memberName } from "../_utils/chat";
import { dayLabel, timeOf } from "../_utils/format";
import { sharedIn } from "../_utils/shared";
import { Ic } from "./ui";
import { coordsText } from "./conversation/cards";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Capture viewer inside the .ca root: prev/next across this chat's captures, caption, who and when,
 * the scan (position, block, Pokémon), Guardar en mi galería, Copiar coordenadas, Ver en el chat.
 * Escape closes; focus is trapped inside and goes back to where it was.
 */
export function Viewer({
  chat,
  myUuid,
  rows,
  startKey,
  onClose,
  onJump,
}: {
  chat: ChatVM;
  myUuid: string;
  rows: MsgVM[];
  startKey: string;
  onClose: () => void;
  /** Closes the viewer and highlights the message. */
  onJump: (key: string) => void;
}) {
  const t = useTranslations("chatapp");
  const locale = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const addScreenshot = useCameraGalleryStore((s) => s.addScreenshot);
  const list = useMemo(() => sharedIn(rows).captures, [rows]);
  const [key, setKey] = useState(startKey);
  const [note, setNote] = useState("");
  const at = Math.max(0, list.findIndex((c) => c.key === key));
  const cur = list[at];
  const row = rows.find((r) => (r.clientKey ?? String(r.id)) === cur?.key);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    root.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !root.current) return;
      const items = [...root.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !root.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !root.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (before?.isConnected) before.focus();
    };
  }, []);

  // The capture left the thread (deleted, or the list reloaded without it): nothing to show.
  useEffect(() => {
    if (!cur) onClose();
  }, [cur, onClose]);
  if (!cur) return null;

  const meta = cur.data.meta;
  const caption = meta?.caption || t("shared.capture");
  const pos = meta?.location?.playerPosition;
  const block = meta?.location?.lookingAt?.block?.replace("minecraft:", "").replace(/_/g, " ");
  const entities = meta?.entities ?? [];
  const scanned = !!pos || entities.length > 0;
  const go = (n: number) => {
    setKey(list[(n + list.length) % list.length].key);
    setNote("");
  };

  return (
    <div ref={root} className="viewer" role="dialog" aria-modal="true" aria-label={t("viewer.label")}>
      <button type="button" className="ibtn x" aria-label={t("common.close")} onClick={onClose}>
        <Ic name="x" />
      </button>
      <div className="stage">
        <img src={cur.data.imageUrl} alt={caption} />
        {list.length > 1 && (
          <>
            <button type="button" className="ibtn nav" style={{ left: 12 }} aria-label={t("viewer.prev")} onClick={() => go(at - 1)}>
              <Ic name="back" />
            </button>
            <button type="button" className="ibtn nav" style={{ right: 12 }} aria-label={t("viewer.next")} onClick={() => go(at + 1)}>
              <Ic name="next" />
            </button>
          </>
        )}
      </div>
      <div className="side scroll">
        <h3>{caption}</h3>
        {row && (
          <span className="kv">
            <span className="av s20">
              <img src={minecraftAvatarUrl(row.uuid)} alt="" />
            </span>
            {row.uuid === myUuid ? t("search.you") : memberName(chat, row.uuid)} · {dayLabel(row.createdAt, t, locale)}, {timeOf(row.createdAt)}
          </span>
        )}
        {scanned && (
          <>
            {pos && (
              <span className="kv">
                <Ic name="mappin" className="s" />
                <span className="mono">{coordsText(pos)}</span>
              </span>
            )}
            {block && (
              <span className="kv">
                <Ic name="cube" className="s" />
                {t("card.lookingAt", { block })}
              </span>
            )}
            {entities.map((e, i) => (
              <div key={i} className="ent">
                {e.type === "pokemon" ? (
                  <img src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${e.dex}.png`} alt="" />
                ) : (
                  <Ic name="user" />
                )}
                <b>{e.type === "pokemon" ? e.species : e.name}</b>
                <span className="mono">{Math.round(e.distance)} m</span>
                <span className="mono">{Math.round(e.coverage)} %</span>
              </div>
            ))}
          </>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: "auto" }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              addScreenshot(cur.data.imageUrl, meta?.location as never, meta?.entities as never);
              setNote(t("viewer.saved"));
            }}
          >
            <Ic name="download" className="s" />
            {t("message.saveToGallery")}
          </button>
          {pos && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                void navigator.clipboard?.writeText(`${Math.round(pos.x)} ${Math.round(pos.y)} ${Math.round(pos.z)}`);
                setNote(t("card.coordsCopied"));
              }}
            >
              <Ic name="copy" className="s" />
              {t("viewer.copyCoords")}
            </button>
          )}
          <button type="button" className="btn" onClick={() => onJump(cur.key)}>
            {t("viewer.inChat")}
          </button>
        </div>
        {note && (
          <span className="kv" role="status">
            <Ic name="check" className="s" />
            {note}
          </span>
        )}
      </div>
    </div>
  );
}
