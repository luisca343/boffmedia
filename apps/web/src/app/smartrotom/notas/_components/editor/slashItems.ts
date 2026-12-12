// D14: the "/" menu. Only block types the prebuilt CKEditor bundle can insert.
// Labels come from `notas.slash.<labelKey>`; keywords carry es + en for matching.
// `command` is the runner id the editor maps to an editor.execute() / model call.

export type SlashCommand =
  | "paragraph"
  | "heading1"
  | "heading2"
  | "heading3"
  | "bulletedList"
  | "numberedList"
  | "todoList"
  | "blockQuote"
  | "codeBlock"
  | "horizontalLine"
  | "insertTable"
  | "wikilink"
  | "callout"
  | "image"
  | "pokemon"
  | "location";

export interface SlashItem {
  id: string;
  /** key under `notas.slash` */
  labelKey: string;
  command: SlashCommand;
  /** es + en search terms (matching strips accents and case) */
  keywords: string[];
  /** Only offered inside the game (the stamp reads the player position from the mod). */
  inGameOnly?: boolean;
}

export const SLASH_ITEMS: SlashItem[] = [
  { id: "p", labelKey: "p", command: "paragraph", keywords: ["texto", "parrafo", "text", "paragraph"] },
  { id: "h1", labelKey: "h1", command: "heading1", keywords: ["titulo", "titulo 1", "encabezado", "heading", "h1", "title"] },
  { id: "h2", labelKey: "h2", command: "heading2", keywords: ["titulo 2", "subtitulo", "heading 2", "h2", "subtitle"] },
  { id: "h3", labelKey: "h3", command: "heading3", keywords: ["titulo 3", "heading 3", "h3"] },
  { id: "bullets", labelKey: "bullets", command: "bulletedList", keywords: ["lista", "viñetas", "bullets", "list"] },
  { id: "numbers", labelKey: "numbers", command: "numberedList", keywords: ["lista numerada", "numeros", "numbered", "ordered"] },
  { id: "todo", labelKey: "todo", command: "todoList", keywords: ["tareas", "pendientes", "todo", "tasks", "checklist"] },
  { id: "quote", labelKey: "quote", command: "blockQuote", keywords: ["cita", "quote", "blockquote"] },
  { id: "code", labelKey: "code", command: "codeBlock", keywords: ["codigo", "code", "bloque de codigo"] },
  { id: "divider", labelKey: "divider", command: "horizontalLine", keywords: ["separador", "linea", "divider", "line"] },
  { id: "table", labelKey: "table", command: "insertTable", keywords: ["tabla", "table", "cuadricula", "grid"] },
  { id: "link", labelKey: "link", command: "wikilink", keywords: ["enlazar", "enlace", "nota", "link", "wikilink"] },
  { id: "callout", labelKey: "callout", command: "callout", keywords: ["aviso", "nota destacada", "llamada", "callout", "notice", "admonition"] },
  { id: "image", labelKey: "image", command: "image", keywords: ["imagen", "foto", "captura", "image", "picture", "photo"] },
  { id: "pokemon", labelKey: "pokemon", command: "pokemon", keywords: ["pokemon", "tarjeta", "pokedex", "especie", "card", "species"] },
  { id: "location", labelKey: "location", command: "location", keywords: ["ubicacion", "lugar", "coordenadas", "posicion", "location", "place", "coordinates", "stamp"], inGameOnly: true },
];

/** Lowercase and strip accents so "Título" matches "titulo". */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/**
 * Items matching the text typed after "/". `labelOf` resolves the visible (translated) label so
 * the user can also type what they read. Empty query returns everything in order; prefix matches
 * come first.
 */
export function filterSlashItems(
  query: string,
  labelOf: (item: SlashItem) => string = (i) => i.labelKey,
  items: SlashItem[] = SLASH_ITEMS,
): SlashItem[] {
  const q = fold(query);
  if (!q) return items;
  const terms = (i: SlashItem) => [labelOf(i), ...i.keywords].map(fold);
  const hits = items.filter((i) => terms(i).some((k) => k.includes(q)));
  const starts = (i: SlashItem) => terms(i).some((k) => k.startsWith(q));
  return [...hits.filter(starts), ...hits.filter((i) => !starts(i))];
}
