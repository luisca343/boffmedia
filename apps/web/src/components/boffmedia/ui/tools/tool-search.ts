/**
 * The web's catalogue search. The matcher itself lives in `@boffmedia/tool-kit`
 * (`search.ts`) so the desktop Tools section runs the same code; this file only
 * re-exports it under the path the hub and the domain landings already import.
 */
export {
  buildSearchText,
  filterTools,
  matchTool,
  normalizeSearch,
} from "@boffmedia/tool-kit"
export type { SearchFields } from "@boffmedia/tool-kit"
