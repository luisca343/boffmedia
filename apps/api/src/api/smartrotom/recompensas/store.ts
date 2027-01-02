import { requiresRight } from '../apps/app-access';
// A known card and an active catalogue entry must agree before a free download.
// No downloadable app or public copy has been approved yet.
type App = { name: string; url: string | null; clave?: string | null };
type Card = { clave: string; url: string; es: string; en: string };
const cards: readonly Card[] = [];
const hidden = new Set([
  'cinder',
  'equipo',
  'guias',
  'karts',
  'admin',
  'administracion',
]);
export function visible(app: App) {
  return ![app.clave, app.url, app.name].some(
    (v) =>
      v &&
      hidden.has(
        v
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/^\/?(?:smartrotom\/)?/, '')
          .split(/[/?#]/)[0],
      ),
  );
}
export function download(app: App, approved = cards) {
  if (
    !visible(app) ||
    requiresRight(app.name, app.url) ||
    requiresRight(app.clave ?? '') ||
    !app.clave ||
    !app.url ||
    !/^[a-z0-9_-]+$/.test(app.url) ||
    !app.clave.match(/^[a-z0-9_-]+$/) ||
    [app.clave, app.url, app.name].some((value) =>
      ['pc', 'pcold', 'rotomstore'].includes(value.trim().toLowerCase()),
    )
  )
    return;
  const matches = approved.filter(
    (c) => c.clave === app.clave || c.url === app.url,
  );
  const [card] = matches;
  if (
    matches.length === 1 &&
    card.clave === app.clave &&
    card.url === app.url &&
    card.es.trim() &&
    card.en.trim()
  )
    return card;
}
export function storeEnabled() {
  return cards.length > 0;
}
