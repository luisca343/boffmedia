import type { MsgVM } from "../_types/view";
import type { ImageMessageData } from "../_types/Chat";
import { parseMeet } from "./meet";
import { parseDocument, parseImage, parseVideo, parseWaypoint } from "./messageContent";

export interface SharedPlace {
  key: string;
  /** 1-based, oldest first: the number drawn on the map. */
  n: number;
  name: string;
  x: number;
  y: number;
  z: number;
  dimension?: string;
  /** Position on the mini map, 0-100 from the top-left (X east, Z south). */
  px: number;
  py: number;
}

export interface SharedCapture {
  key: string;
  messageId: number | null;
  data: ImageMessageData;
}

export interface SharedNote {
  key: string;
  documentId: number;
  title: string;
}

export interface SharedLink {
  key: string;
  url: string;
  title?: string;
}

export interface Shared {
  places: SharedPlace[];
  /** Block bounds of the places, for the map legend. Null when there are none. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  /** Blocks per 1% of the mini map along its longest side. */
  scale: number;
  captures: SharedCapture[];
  notes: SharedNote[];
  links: SharedLink[];
}

const URL_RE = /https?:\/\/[^\s<>"']+/gi;
const PAD = 10;

const keyOf = (m: MsgVM) => m.clientKey ?? String(m.id);

/** "Compartido en este chat", built from the rows already loaded (oldest first in, newest first out). */
export function sharedIn(rows: MsgVM[]): Shared {
  const rawPlaces: Omit<SharedPlace, "px" | "py">[] = [];
  const captures: SharedCapture[] = [];
  const notes: SharedNote[] = [];
  const links: SharedLink[] = [];
  const seenLinks = new Set<string>();
  const addLink = (key: string, url: string, title?: string) => {
    if (seenLinks.has(url)) return;
    seenLinks.add(url);
    links.push({ key, url, title });
  };

  for (const m of rows) {
    const key = keyOf(m);
    if (m.type === "waypoint") {
      const w = parseWaypoint(m.content);
      if (w) rawPlaces.push({ key, n: rawPlaces.length + 1, name: w.name, x: w.x, y: w.y, z: w.z, dimension: w.dimension });
    } else if (m.type === "meet") {
      const e = parseMeet(m.content);
      if (e) rawPlaces.push({ key, n: rawPlaces.length + 1, name: e.place.name, x: e.place.x, y: e.place.y, z: e.place.z, dimension: e.place.dimension });
    } else if (m.type === "image") {
      const data = parseImage(m.content);
      if (data) captures.push({ key, messageId: m.id, data });
    } else if (m.type === "document") {
      const d = parseDocument(m.content);
      if (d) notes.push({ key, documentId: d.documentId, title: d.title });
    } else if (m.type === "video") {
      const v = parseVideo(m.content);
      if (v) addLink(key, v.url, v.title);
    } else if (m.type === "text" || m.type === "chat") {
      for (const url of m.content.match(URL_RE) ?? []) addLink(key, url.replace(/[.,;:!?)]+$/, ""));
    }
  }

  let bounds: Shared["bounds"] = null;
  if (rawPlaces.length > 0) {
    bounds = {
      minX: Math.min(...rawPlaces.map((p) => p.x)),
      maxX: Math.max(...rawPlaces.map((p) => p.x)),
      minZ: Math.min(...rawPlaces.map((p) => p.z)),
      maxZ: Math.max(...rawPlaces.map((p) => p.z)),
    };
  }
  const span = bounds ? Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ, 1) : 1;
  const inner = 100 - 2 * PAD;
  // Centred: a lone place (or a line of them) sits in the middle instead of on an edge.
  const w = bounds ? (bounds.maxX - bounds.minX) / span : 0;
  const h = bounds ? (bounds.maxZ - bounds.minZ) / span : 0;
  const places = rawPlaces.map((p) => ({
    ...p,
    px: PAD + inner * ((p.x - bounds!.minX) / span + (1 - w) / 2),
    py: PAD + inner * ((p.z - bounds!.minZ) / span + (1 - h) / 2),
  }));

  return {
    places,
    bounds,
    scale: span / inner,
    captures: captures.reverse(),
    notes: notes.reverse(),
    links: links.reverse(),
  };
}
