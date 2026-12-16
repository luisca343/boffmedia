"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useGetNotes } from "@/hooks/documents/useGetNotes";
import { getWaypoints, readPlayerPosition, type PlayerPosition, type Waypoint } from "@/services/mcef/mcefApi";
import { useCameraGalleryStore, type Screenshot } from "@/stores/cameraGalleryStore";
import { EMOJI_SET, STICKERS } from "../../_data/pickers";
import { buildDocument, buildImage, buildSticker, buildWaypoint, type Outgoing } from "../../_utils/payloads";
import { Ic } from "../ui";
import { coordsText } from "../conversation/cards";

/** The tray shell inside the dock: title, close, body. It never resizes the controls under it. */
export function TrayPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslations("chatapp");
  return (
    <div className="tray scroll">
      <div className="th">
        <h3>{title}</h3>
        <button type="button" className="ibtn sm" aria-label={t("common.close")} onClick={onClose}>
          <Ic name="x" className="s" />
        </button>
      </div>
      <div className="tb">{children}</div>
    </div>
  );
}

// ---- emojis and stickers --------------------------------------------------------------------------

export function EmojiTray({ onEmoji, onSticker }: { onEmoji: (emoji: string) => void; onSticker: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const [tab, setTab] = useState<"emoji" | "sticker">("emoji");
  return (
    <>
      <div className="segs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "emoji"} onClick={() => setTab("emoji")}>
          {t("composer.tabs.emoji")}
        </button>
        <button type="button" role="tab" aria-selected={tab === "sticker"} onClick={() => setTab("sticker")}>
          {t("composer.tabs.sticker")}
        </button>
      </div>
      {tab === "emoji" ? (
        <div className="egrid">
          {EMOJI_SET.map((e) => (
            <button key={e} type="button" aria-label={t("tray.insert", { emoji: e })} onClick={() => onEmoji(e)}>
              {e}
            </button>
          ))}
        </div>
      ) : (
        <div className="sgrid">
          {STICKERS.map((s) => (
            <button key={s.path} type="button" aria-label={t("tray.sendSticker", { name: s.name })} onClick={() => onSticker(buildSticker(s.path))}>
              <img src={s.path} alt="" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ---- capture --------------------------------------------------------------------------------------

export function CapturaTray({ onSend }: { onSend: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const gallery = useCameraGalleryStore((s) => s.gallery);
  const [sel, setSel] = useState<Screenshot | null>(null);
  const [caption, setCaption] = useState("");
  return (
    <>
      {gallery.length === 0 ? (
        <p className="note">{t("tray.noCaptures")}</p>
      ) : (
        <div className="ggrid">
          {gallery.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={sel?.id === g.id}
              aria-label={g.entities?.length ? t("tray.captureScanned") : t("gallery.selectCapture")}
              onClick={() => setSel(g)}
            >
              <img src={g.image} alt="" />
            </button>
          ))}
        </div>
      )}
      <div className="frow tfoot">
        <label className="grow">
          <span className="sr">{t("tray.comment")}</span>
          <span className="field">
            <input type="text" placeholder={t("gallery.addComment")} value={caption} onChange={(e) => setCaption(e.target.value)} />
          </span>
        </label>
        <button type="button" className="btn pri" disabled={!sel} onClick={() => sel && onSend(buildImage(sel, caption.trim() || undefined))}>
          {t("tray.sendCapture")}
        </button>
      </div>
      <p className="reason" style={{ margin: 0 }}>
        {t("tray.captureNote")}
      </p>
    </>
  );
}

// ---- place ----------------------------------------------------------------------------------------

export function LugarTray({ inGame, onSend }: { inGame: boolean; onSend: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const [here, setHere] = useState<PlayerPosition | null>(null);
  const [points, setPoints] = useState<Waypoint[] | null>(null);

  useEffect(() => {
    if (!inGame) return;
    let live = true;
    void readPlayerPosition().then((r) => live && r.data && !r.error && setHere(r.data));
    void getWaypoints().then((r) => live && setPoints(r.success ? (r.waypoints ?? []) : []));
    return () => {
      live = false;
    };
  }, [inGame]);

  return (
    <>
      <button
        type="button"
        className="pick"
        disabled={!inGame || !here}
        onClick={() => here && onSend(buildWaypoint({ name: t("tray.herePlace"), x: here.x, y: here.y, z: here.z, dimension: here.dimension }))}
      >
        <Ic name="compass" />
        <span className="tx">
          <b>{t("tray.here")}</b>
          <span>{!inGame ? t("tray.onlyInGame") : here ? coordsText(here) : t("tray.locating")}</span>
        </span>
      </button>
      <span className="lbl" style={{ margin: "4px 0 0" }}>
        {t("tray.mapPoints")}
      </span>
      {!inGame && <p className="note">{t("tray.mapPointsInGame")}</p>}
      {inGame && points && points.length === 0 && <p className="note">{t("tray.noMapPoints")}</p>}
      {inGame && points && points.length > 0 && (
        <div className="pgrid">
          {points.map((p) => (
            <button
              key={`${p.name}-${p.x}-${p.z}`}
              type="button"
              className="pick"
              onClick={() => onSend(buildWaypoint({ name: p.name, x: p.x, y: p.y, z: p.z, dimension: p.dimension, color: p.color }))}
            >
              <Ic name="mappin" />
              <span className="tx">
                <b>{p.name}</b>
                <span className="mono">{coordsText(p)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ---- note -----------------------------------------------------------------------------------------

type NoteRow = { id: number | string; title: string; snippet?: string };

export function NotaTray({ onSend }: { onSend: (out: Outgoing) => void }) {
  const t = useTranslations("chatapp");
  const { notes, isLoading } = useGetNotes();
  const list = (notes as NoteRow[] | null | undefined) ?? [];
  return (
    <>
      {isLoading && <p className="note">{t("notePicker.loading")}</p>}
      {!isLoading && list.length === 0 && <p className="note">{t("tray.noNotes")}</p>}
      {list.length > 0 && (
        <div className="pgrid">
          {list.map((n) => (
            <button
              key={n.id}
              type="button"
              className="pick"
              onClick={() => onSend(buildDocument({ id: String(n.id), title: n.title, content: n.snippet ?? "" }))}
            >
              <Ic name="note" />
              <span className="tx">
                <b>{n.title || t("notePicker.untitled")}</b>
                <span>{n.snippet}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <p className="reason" style={{ margin: 0 }}>
        {t("tray.notesNote")}
      </p>
    </>
  );
}
