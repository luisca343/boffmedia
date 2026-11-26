import type { WorldPage } from './world-page-source';
/** Painter order is coverage precedence. Fine terrain can never cover a decorated page. */
export function coverageOrder(pages: WorldPage[]): WorldPage[] {
  return pages.sort((a, b) => Number(a.decorated) - Number(b.decorated) || Number(!a.spec.preview) - Number(!b.spec.preview) || b.grid.step - a.grid.step || a.revision - b.revision);
}
