import type { GameEntry } from './types';

// Original map artwork; it does not use Hytale's logo or game assets.
const icon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="18" fill="#102b38"/><path d="m14 70 23-39 15 22 12-17 19 34Z" fill="#65bba8"/><path d="m37 31-8 14h17Z" fill="#d2eee4"/><circle cx="69" cy="23" r="7" fill="#ffd27a"/></svg>')}`;

export const hytale: GameEntry = {
  slug: 'hytale', nameKey: 'tools.hytale.gameName', icon, logo: icon, color: 'from-sky-800 to-cyan-500', bg: 'bg-sky-950', navHref: '/hytale',
  externalLinks: [],
  categories: [{ key: 'maps', nameKey: 'tools.hytale.category', tools: [{
    key: 'viewer', toolId: 'hytale.seeds', nameKey: 'tools.hytale.title', href: '/hytale/seeds', sidebarIcon: 'map', bleed: true,
    landing: { icon, fallbackIcon: 'map', fallbackIconColor: 'text-sky-400', color: 'from-sky-800 to-cyan-500', features: ['biomes', 'terrain', 'landmarks'], isNew: true, popularity: 'medium' },
  }] }],
};
