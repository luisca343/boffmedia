"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import type { NoteFolder } from "@boffmedia/shared";
import { Button, Icon, IconButton } from "./ui";
import { descendants } from "../_utils/tree";
import { MARKERS, toMarkerKey } from "../_utils/colors";
import { buildGraph, filterNodes, layout, neighbours, noteNodeId, onlyNeighbours, type GraphNode } from "../_utils/graphLayout";
import type { LinkIndexEntry } from "../_utils/wikilinks";
import type { NoteVM } from "../_types";

// Mapa (RF-22, RF-24): every live note is a node coloured by its folder, every wikilink an edge, and a
// title nobody created yet is a dashed ghost node. Pan by dragging, zoom with the wheel or the controls,
// "Ajustar" refits. Selecting a node (click, or Enter on it) opens a card with Abrir / Crear; "Solo
// vecinas" keeps the selection and what it touches. Keyboard: every node is a button, the canvas pans
// with the arrow keys and zooms with + / -, 0 fits, Esc clears the selection; a note's Enlaces tab is
// the other keyboard path. Status never rides on colour alone: ghost = dashed outline, selected = ink
// outline + marker shadow, not-a-neighbour = muted ink (not opacity).
interface MapViewProps {
  notes: NoteVM[];
  folders: NoteFolder[];
  index: LinkIndexEntry[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  /** Note to select when the view opens (from "Ver en el Mapa"). */
  focusId?: number | null;
  onOpenNote: (id: number) => void;
  /** Creates the note for a ghost title. */
  onCreate: (title: string) => void;
}

interface View {
  x: number;
  y: number;
  z: number;
}

const MIN_Z = 0.34;
const MAX_Z = 2.2;
const DOTS: CSSProperties = {
  backgroundImage: "radial-gradient(var(--nt-dot) 1.2px, transparent 1.3px)",
  backgroundSize: "18px 18px",
};

const clampZ = (z: number) => Math.max(MIN_Z, Math.min(MAX_Z, z));

function topFolderId(folders: NoteFolder[], id: number | null): number | null {
  let f = folders.find((x) => x.id === id);
  const seen = new Set<number>();
  while (f && f.parentId != null && !seen.has(f.id)) {
    seen.add(f.id);
    f = folders.find((x) => x.id === f!.parentId);
  }
  return f ? f.id : null;
}

function folderPath(folders: NoteFolder[], id: number | null | undefined): string {
  const names: string[] = [];
  let f = folders.find((x) => x.id === id);
  const seen = new Set<number>();
  while (f && !seen.has(f.id)) {
    seen.add(f.id);
    names.unshift(f.name);
    f = f.parentId != null ? folders.find((x) => x.id === f!.parentId) : undefined;
  }
  return names.join(" / ");
}

export function MapView(props: MapViewProps) {
  const t = useTranslations("notas");
  const { notes, folders, index } = props;
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 600 });
  const [filter, setFilter] = useState<number | null>(null);
  const [near, setNear] = useState(false);
  const [selId, setSelId] = useState<string | null>(props.focusId != null ? noteNodeId(props.focusId) : null);
  const [manual, setManual] = useState<View | null>(null);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth || 900, h: el.clientHeight || 600 });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const full = useMemo(() => buildGraph(notes, index), [notes, index]);
  // The canvas grows with the library so a big notebook is not packed into the prototype's 1000 x 640.
  const dims = useMemo(() => {
    const w = Math.max(1000, Math.round(Math.sqrt(full.nodes.length) * 170));
    return { w, h: Math.round(w * 0.64) };
  }, [full.nodes.length]);
  const pos = useMemo(() => layout(full, { width: dims.w, height: dims.h, pad: 70 }), [full, dims]);

  const tops = useMemo(() => folders.filter((f) => f.parentId == null), [folders]);
  const byId = useMemo(() => new Map(full.nodes.map((n) => [n.id, n])), [full.nodes]);

  // Folder filter: notes in the folder (and its subfolders); a ghost stays when a visible note links to it.
  const graph = useMemo(() => {
    if (filter == null) return full;
    const set = descendants(folders, filter);
    const inFolder = (n: GraphNode) => !n.ghost && n.folderId != null && set.has(n.folderId);
    const withNotes = new Set(full.nodes.filter(inFolder).map((n) => n.id));
    const ghostsKept = new Set<string>();
    for (const e of full.edges) {
      if (e.ghost && withNotes.has(e.a)) ghostsKept.add(e.b);
    }
    return filterNodes(full, (n) => (n.ghost ? ghostsKept.has(n.id) : withNotes.has(n.id)));
  }, [full, filter, folders]);

  const sel = selId && graph.nodes.some((n) => n.id === selId) ? selId : null;
  const adjacent = useMemo(() => (sel ? neighbours(graph.edges, sel) : new Set<string>()), [graph.edges, sel]);
  const shown = useMemo(() => (near && sel ? onlyNeighbours(graph, sel) : graph), [graph, near, sel]);

  // Fit (the default view), recomputed from the box size until the player pans or zooms.
  const fit = useCallback(
    (focus?: string | null): View => {
      const phone = size.w < 640;
      if (phone && focus && pos.get(focus)) {
        const p = pos.get(focus)!;
        const z = 0.62;
        return { z, x: Math.round(size.w / 2 - p.x * z), y: Math.round(size.h / 2 - p.y * z) };
      }
      const z = clampZ(Math.min((size.w - (phone ? 60 : 200)) / dims.w, (size.h - 150) / dims.h, 1.1));
      return { z, x: Math.round((size.w - dims.w * z) / 2), y: Math.round(64 + (size.h - 124 - dims.h * z) / 2) };
    },
    [size, dims, pos],
  );
  const view = manual ?? fit(sel);

  const zoomTo = useCallback(
    (factor: number, at?: { x: number; y: number }) => {
      const cur = manual ?? fit(sel);
      const z = clampZ(cur.z * factor);
      const cx = at?.x ?? size.w / 2;
      const cy = at?.y ?? size.h / 2;
      setManual({ z, x: Math.round(cx - (cx - cur.x) * (z / cur.z)), y: Math.round(cy - (cy - cur.y) * (z / cur.z)) });
    },
    [manual, fit, sel, size],
  );

  // React registers wheel as passive; the page behind must not scroll while the map zooms.
  const zoomRef = useRef(zoomTo);
  zoomRef.current = zoomTo;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomRef.current(e.deltaY < 0 ? 1.08 : 1 / 1.08, { x: e.clientX - r.left, y: e.clientY - r.top });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-nodrag]")) return;
    const cur = view;
    drag.current = { x: e.clientX, y: e.clientY, ox: cur.x, oy: cur.y, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    d.moved = true;
    setManual({ z: view.z, x: d.ox + dx, y: d.oy + dy });
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.moved && selId) {
      setSelId(null);
      setNear(false);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && selId) {
      e.stopPropagation();
      setSelId(null);
      setNear(false);
      return;
    }
    if (e.target !== e.currentTarget) return;
    const step = 48;
    const v = view;
    if (e.key === "ArrowLeft") setManual({ ...v, x: v.x + step });
    else if (e.key === "ArrowRight") setManual({ ...v, x: v.x - step });
    else if (e.key === "ArrowUp") setManual({ ...v, y: v.y + step });
    else if (e.key === "ArrowDown") setManual({ ...v, y: v.y - step });
    else if (e.key === "+" || e.key === "=") zoomTo(1.2);
    else if (e.key === "-" || e.key === "_") zoomTo(1 / 1.2);
    else if (e.key === "0") setManual(null);
    else return;
    e.preventDefault();
  };

  // A focused node must not be hidden under the toolbar or off the edge: bring it into view.
  const reveal = (id: string) => {
    const el = box.current;
    if (el) {
      el.scrollLeft = 0;
      el.scrollTop = 0;
    }
    const p = pos.get(id);
    if (!p) return;
    const sx = p.x * view.z + view.x;
    const sy = p.y * view.z + view.y;
    const m = 60;
    if (sx < m || sx > size.w - m || sy < 70 || sy > size.h - m) {
      setManual({ z: view.z, x: Math.round(size.w / 2 - p.x * view.z), y: Math.round(size.h / 2 - p.y * view.z) });
    }
  };

  const colorOf = (n: GraphNode): string | null => {
    if (n.ghost) return null;
    const f = folders.find((x) => x.id === n.folderId);
    const m = f ? toMarkerKey(f.color) : null;
    return m ? MARKERS[m].rgb : null;
  };

  const links = shown.edges.length;
  const noteMap = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);
  const selNode = sel ? byId.get(sel) ?? null : null;
  const selNote = selNode?.noteId != null ? noteMap.get(selNode.noteId) ?? null : null;
  const neighbourCount = adjacent.size;
  const empty = notes.length === 0;

  const zoomPct = Math.round(view.z * 100);
  const pill = (on: boolean) =>
    `inline-flex h-7 items-center rounded-full border px-3 text-[13px] font-semibold m-phone:h-9 ${
      on ? "border-transparent bg-nt-btn text-nt-btn-ink" : "border-nt-line2 bg-nt-raise text-nt-ink2 hover:bg-nt-hover-strong hover:text-nt-ink"
    }`;

  return (
    <div
      ref={box}
      role="group"
      tabIndex={0}
      aria-label={t("map.canvas")}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={onKey}
      style={DOTS}
      className="relative min-h-0 flex-1 cursor-grab touch-none select-none overflow-hidden bg-nt-paper active:cursor-grabbing"
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ width: dims.w, height: dims.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
      >
        <svg aria-hidden="true" width={dims.w} height={dims.h} className="pointer-events-none absolute left-0 top-0 overflow-visible">
          {shown.edges.map((e) => {
            const a = pos.get(e.a);
            const b = pos.get(e.b);
            if (!a || !b) return null;
            const hot = !!sel && (e.a === sel || e.b === sel);
            return (
              <line
                key={`${e.a}>${e.b}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={hot ? "rgb(var(--nt-ink))" : "var(--nt-line2)"}
                strokeWidth={hot ? 2.5 : 2}
                strokeDasharray={e.ghost ? "6 5" : undefined}
                strokeLinecap="round"
                opacity={sel && !hot ? 0.4 : 1}
              />
            );
          })}
        </svg>
        {shown.nodes.map((n) => {
          const p = pos.get(n.id);
          if (!p) return null;
          const isSel = n.id === sel;
          const dim = !!sel && !isSel && !adjacent.has(n.id);
          const rgb = colorOf(n);
          const title = n.title || t("list.untitled");
          return (
            <button
              key={n.id}
              type="button"
              data-nodrag
              onClick={(e) => {
                e.stopPropagation();
                setSelId(n.id);
              }}
              onDoubleClick={() => (n.noteId != null ? props.onOpenNote(n.noteId) : props.onCreate(n.title))}
              onFocus={() => reveal(n.id)}
              aria-pressed={isSel}
              aria-label={`${n.ghost ? t("map.nodeGhost", { title }) : t("map.nodeNote", { title })}${dim ? `, ${t("map.nodeDimmed")}` : ""}`}
              title={title}
              style={{ left: p.x, top: p.y }}
              className={`absolute flex h-7 max-w-[230px] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-[18px] border-[1.5px] py-[5px] pl-[7px] pr-2.5 text-[12.5px] font-[650] ${
                n.ghost ? "border-dashed bg-nt-paper" : "bg-nt-raise"
              } ${
                isSel
                  ? "border-nt-ink text-nt-ink shadow-[3px_4px_0_rgb(var(--nt-mk))]"
                  : dim
                    ? "border-nt-line text-nt-ink3"
                    : `${n.ghost ? "border-nt-line2 text-nt-ink3" : "border-nt-line2 text-nt-ink"} hover:border-nt-ink`
              }`}
            >
              <i
                aria-hidden="true"
                className={`size-3 flex-none rounded-full ${n.ghost ? "border-[1.5px] border-dashed border-nt-ink3" : "bg-nt-line2"} ${dim ? "opacity-40" : ""}`}
                style={rgb ? { background: `rgb(${rgb})` } : undefined}
              />
              <span className="truncate">{title}</span>
            </button>
          );
        })}
      </div>

      <div data-nodrag className="pointer-events-none absolute inset-x-4 top-3.5 z-[5] flex flex-wrap items-center gap-2 [&>*]:pointer-events-auto">
        <h2 className="m-0 mr-1.5 font-nt-display text-2xl font-extrabold [font-variation-settings:'wdth'_84]">
          <span className="-mx-[.12em] bg-[linear-gradient(transparent_var(--nt-band),rgb(var(--nt-mk))_var(--nt-band))] px-[.12em]">{t("map.title")}</span>
        </h2>
        <div role="group" aria-label={t("map.filterLabel")} className="flex flex-wrap items-center gap-1 rounded-[11px] border border-nt-line2 bg-nt-raise p-[3px] shadow-[0_6px_18px_-8px_rgb(20_27_45/.3)]">
          <button
            type="button"
            aria-pressed={filter == null}
            onClick={() => {
              setFilter(null);
              setManual(null);
            }}
            className={pill(filter == null)}
          >
            {t("map.all")}
          </button>
          {tops.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => {
                setFilter(filter === f.id ? null : f.id);
                setSelId(null);
                setNear(false);
              }}
              className={pill(filter === f.id)}
            >
              {f.name}
            </button>
          ))}
        </div>
        <Button variant={near && sel ? "accent" : "neutral"} size="sm" aria-pressed={near && !!sel} disabled={!sel} onClick={() => setNear((v) => !v)}>
          {t("map.near")}
        </Button>
        <span className="grow" />
        <div role="group" aria-label={t("map.tools")} className="flex items-center gap-0.5 rounded-[11px] border border-nt-line2 bg-nt-raise p-[3px] shadow-[0_6px_18px_-8px_rgb(20_27_45/.3)]">
          <IconButton size="sm" onClick={() => zoomTo(1 / 1.2)} aria-label={t("map.zoomOut")}>
            <Icon name="minus" size={16} />
          </IconButton>
          <span className="min-w-[44px] text-center font-nt-mono text-xs" aria-label={t("map.zoomLevel", { pct: zoomPct })}>
            {zoomPct}%
          </span>
          <IconButton size="sm" onClick={() => zoomTo(1.2)} aria-label={t("map.zoomIn")}>
            <Icon name="plus" size={16} />
          </IconButton>
          <IconButton
            size="sm"
            className="!size-8 m-phone:!size-11"
            onClick={() => setManual(null)}
            aria-label={t("map.fitAria")}
            title={t("map.fitAria")}
          >
            <Icon name="maximize" size={16} />
          </IconButton>
        </div>
      </div>

      <div data-nodrag className="absolute bottom-3.5 left-3.5 z-[3] flex items-center gap-3.5 rounded-[10px] border border-nt-line bg-nt-raise px-3 py-[7px] text-xs text-nt-ink2 m-phone:hidden">
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden="true" className="inline-block size-3 rounded-full bg-nt-mk" />
          {t("map.legendFolder")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden="true" className="inline-block size-3 rounded-full border-[1.5px] border-dashed border-nt-ink3" />
          {t("map.legendGhost")}
        </span>
        <span role="status">{props.loading && index.length === 0 ? t("map.loading") : t("map.stats", { notes: shown.nodes.filter((n) => !n.ghost).length, links })}</span>
      </div>

      {selNode && (
        <div
          data-nodrag
          className="absolute bottom-4 right-4 z-[6] w-[300px] max-w-[calc(100%-32px)] rounded-[14px] border-[1.5px] border-nt-ink bg-nt-raise p-3.5 shadow-[4px_5px_0_rgb(var(--nt-mk))] m-phone:inset-x-3 m-phone:bottom-3 m-phone:w-auto m-phone:max-w-none"
        >
          <div className="flex items-start gap-2">
            <b className="min-w-0 flex-1 break-words text-[16px] leading-tight text-nt-ink">{selNode.title || t("list.untitled")}</b>
            <IconButton size="sm" onClick={() => { setSelId(null); setNear(false); }} aria-label={t("map.clearSel")}>
              <Icon name="x" size={16} />
            </IconButton>
          </div>
          <p className="m-0 mb-1 mt-1.5 line-clamp-3 text-[13px] text-nt-ink2">
            {selNote ? selNote.snippet || t("map.noSnippet") : t("map.ghostBody")}
          </p>
          <div className="text-[12.5px] text-nt-ink3">
            {t("map.neighbours", { count: neighbourCount })}
            {" · "}
            {selNote ? folderPath(folders, selNote.folderId) || t("map.noFolder") : t("links.uncreated")}
          </div>
          <div className="mt-3">
            <Button
              variant="accent"
              size="sm"
              onClick={() => (selNode.noteId != null ? props.onOpenNote(selNode.noteId) : props.onCreate(selNode.title))}
            >
              {selNote ? t("map.openNote") : t("map.createNote")}
            </Button>
          </div>
        </div>
      )}

      {props.failed && !empty && (
        <div data-nodrag className="absolute inset-x-4 top-[68px] z-[4] flex items-center gap-2.5 rounded-[10px] border border-nt-warn bg-nt-warn-soft px-3 py-2 text-[13px]" role="alert">
          <span className="flex-1">{t("map.failed")}</span>
          <Button variant="neutral" size="sm" onClick={props.onRetry}>
            {t("map.retry")}
          </Button>
        </div>
      )}

      {empty && (
        <div className="absolute inset-0 z-[4] flex flex-col items-center justify-center gap-2.5 bg-nt-paper px-6 text-center text-nt-ink2" style={DOTS}>
          <h3 className="m-0 font-nt-display text-[22px] font-bold text-nt-ink [font-variation-settings:'wdth'_82]">{t("map.emptyTitle")}</h3>
          <p className="m-0 max-w-[340px]">{t("map.emptyBody")}</p>
        </div>
      )}
    </div>
  );
}
