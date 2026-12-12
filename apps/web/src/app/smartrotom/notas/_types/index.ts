import type { NotePreview } from "@boffmedia/shared";

export type ViewType = "smart" | "folder" | "tag" | "trash";

// Smart-view ids: home (Inicio) | all (Todas las notas) | map (Mapa). Trash is its own type.
export interface View {
  type: ViewType;
  id: string | number;
}

// A note as the UI holds it: the preview fields plus optional loaded content and
// normalized epoch-ms timestamps for sorting/formatting.
export interface NoteVM extends NotePreview {
  content?: string;
  createdMs: number;
  updatedMs: number;
}

export type SortKey = "updated" | "created" | "title";

export type ModalKind = "cmdk" | "templates" | "settings";
