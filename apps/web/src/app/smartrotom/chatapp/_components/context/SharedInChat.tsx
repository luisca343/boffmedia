"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { ChatVM, MsgVM } from "../../_types/view";
import { memberName } from "../../_utils/chat";
import { sharedIn, type SharedPlace } from "../../_utils/shared";
import { Ic } from "../ui";
import { coordsText } from "../conversation/cards";

type Tab = "places" | "shots" | "notes";
const STEPS = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

/**
 * «Compartido en este chat», built from the rows already loaded: a numbered chart of the shared
 * places (axes, scale, north), their list, the captures and the notes and links.
 */
export function SharedInChat({
  chat,
  myUuid,
  rows,
  onJump,
  onViewCapture,
  onFlash,
}: {
  chat: ChatVM;
  myUuid: string;
  rows: MsgVM[];
  /** Highlights a message in the thread (and closes the sheet on small windows). */
  onJump: (key: string) => void;
  onViewCapture: (key: string) => void;
  onFlash: (text: string) => void;
}) {
  const t = useTranslations("chatapp");
  const [tab, setTab] = useState<Tab>("places");
  const [sel, setSel] = useState<string | null>(null);
  const shared = useMemo(() => sharedIn(rows), [rows]);
  const { places, bounds, scale } = shared;
  const byKey = useMemo(() => new Map(rows.map((r) => [r.clientKey ?? String(r.id), r])), [rows]);
  const whoOf = (key: string) => {
    const r = byKey.get(key);
    if (!r) return "";
    return r.uuid === myUuid ? t("search.you") : memberName(chat, r.uuid);
  };

  // Corner coordinates and the scale bar of the chart (the mapping is shared.ts's: 10 % padding, centred).
  const span = scale * 80;
  const corner = (px: number, py: number) =>
    bounds
      ? {
          x: bounds.minX + ((px - 10) / 80 - (1 - (bounds.maxX - bounds.minX) / span) / 2) * span,
          z: bounds.minZ + ((py - 10) / 80 - (1 - (bounds.maxZ - bounds.minZ) / span) / 2) * span,
        }
      : { x: 0, z: 0 };
  const topLeft = corner(0, 0);
  const bottomRight = corner(100, 100);
  const step = [...STEPS].reverse().find((s) => s / scale <= 30) ?? STEPS[0];
  const selected: SharedPlace | undefined = places.find((p) => p.key === sel);
  const fmt = (n: number) => (n < 0 ? "\u2212" : "") + Math.abs(Math.round(n));

  const copy = (p: SharedPlace) => {
    void navigator.clipboard?.writeText(`${Math.round(p.x)} ${Math.round(p.y)} ${Math.round(p.z)}`);
    onFlash(t("card.coordsCopied"));
  };

  const tabs: Array<[Tab, string]> = [
    ["places", t("shared.places")],
    ["shots", t("shared.shots")],
    ["notes", t("shared.notes")],
  ];

  return (
    <section className="blk">
      <h5>{t("shared.title")}</h5>
      <div className="segs" role="tablist" style={{ marginBottom: 10 }}>
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "places" &&
        (places.length > 0 ? (
          <>
            <div className="chart" role="group" aria-label={t("shared.chart")}>
              <span className="ax" style={{ left: 8, top: 8 }}>
                X {fmt(topLeft.x)} · Z {fmt(topLeft.z)}
              </span>
              <span className="ax" style={{ right: 8, bottom: 8 }}>
                X {fmt(bottomRight.x)} · Z {fmt(bottomRight.z)}
              </span>
              <span className="north">
                <Ic name="up" className="xs" />N
              </span>
              <span className="scale" style={{ width: `${(step / scale).toFixed(1)}%` }}>
                <i />
                {t("shared.scale", { count: step })}
              </span>
              {places.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className="pt"
                  style={{ left: `${p.px.toFixed(1)}%`, top: `${p.py.toFixed(1)}%` }}
                  aria-pressed={sel === p.key}
                  aria-label={p.name}
                  onClick={() => setSel(sel === p.key ? null : p.key)}
                >
                  {p.n}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2, marginTop: 8 }}>
              {places.map((p) => (
                <button key={p.key} type="button" className="pl" aria-pressed={sel === p.key} onClick={() => setSel(sel === p.key ? null : p.key)}>
                  <span className="no">{p.n}</span>
                  <span className="tx">
                    <b>{p.name}</b>
                    <span>
                      {coordsText(p)} · {whoOf(p.key)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            {selected && (
              <div className="acts" style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button type="button" className="btn sm" onClick={() => copy(selected)}>
                  <Ic name="copy" className="s" />
                  {t("card.copy")}
                </button>
                <button type="button" className="btn sm" onClick={() => onJump(selected.key)}>
                  {t("shared.viewMessage")}
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="note">{t("shared.noPlaces")}</p>
        ))}

      {tab === "shots" &&
        (shared.captures.length > 0 ? (
          <div className="thumbs">
            {shared.captures.map((c) => (
              <button key={c.key} type="button" aria-label={c.data.meta?.caption || t("shared.capture")} onClick={() => onViewCapture(c.key)}>
                <img src={c.data.imageUrl} alt="" />
              </button>
            ))}
          </div>
        ) : (
          <p className="note">{t("shared.noShots")}</p>
        ))}

      {tab === "notes" && (
        <>
          {[
            ...shared.notes.map((n) => ({ key: n.key, title: n.title, icon: "note" as const, kind: t("shared.kindNote") })),
            ...shared.links.map((l) => ({ key: l.key, title: l.title || l.url, icon: (l.title ? "play" : "link") as "play" | "link", kind: t("shared.kindLink") })),
          ].map((n) => (
            <button key={`${n.kind}:${n.key}`} type="button" className="pl" onClick={() => onJump(n.key)}>
              <span className="no" style={{ border: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Ic name={n.icon} className="s" />
              </span>
              <span className="tx">
                <b>{n.title}</b>
                <span style={{ fontFamily: "var(--f)" }}>
                  {n.kind} · {whoOf(n.key)}
                </span>
              </span>
            </button>
          ))}
          {shared.notes.length + shared.links.length === 0 && <p className="note">{t("shared.noNotes")}</p>}
        </>
      )}
    </section>
  );
}
