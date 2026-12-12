import type { IconName } from "../_components/ui";
import type { MarkerKey } from "../_utils/colors";

export interface NoteTemplate {
  id: string;
  /** `notas` message key — the picker resolves it with `t(...)`. */
  nameKey: string;
  icon: IconName;
  descKey: string;
  contentKey: string;
  /** Marker hue of the card's preview strip (decoration only; the name is the label). */
  marker: MarkerKey;
}

// Built-in starter templates (client data, no storage; creating one POSTs a new note). All copy
// comes from `notas.templates.items.*` keys, so both locales stay in sync.
export const TEMPLATES: NoteTemplate[] = [
  {
    id: "set",
    nameKey: "templates.items.set.name",
    icon: "swatch",
    descKey: "templates.items.set.desc",
    contentKey: "templates.items.set.content",
    marker: "m4",
  },
  {
    id: "team",
    nameKey: "templates.items.team.name",
    icon: "layers",
    descKey: "templates.items.team.desc",
    contentKey: "templates.items.team.content",
    marker: "m2",
  },
  {
    id: "raid",
    nameKey: "templates.items.raid.name",
    icon: "zap",
    descKey: "templates.items.raid.desc",
    contentKey: "templates.items.raid.content",
    marker: "m5",
  },
  {
    id: "diary",
    nameKey: "templates.items.diary.name",
    icon: "file-text",
    descKey: "templates.items.diary.desc",
    contentKey: "templates.items.diary.content",
    marker: "m3",
  },
  {
    id: "blank",
    nameKey: "templates.items.blank.name",
    icon: "file",
    descKey: "templates.items.blank.desc",
    contentKey: "templates.items.blank.content",
    marker: "m1",
  },
];
