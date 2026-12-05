import { lazy } from 'react';
import type { ToolManifest } from '@boffmedia/tool-kit';

export const hytaleTools: ToolManifest[] = [{
  id: 'hytale.seeds', addedAt: "2026-11-26", keywords: ["seeds", "seed", "semillas", "semilla", "seed viewer", "biomes", "biomas", "map", "mapa", "world", "mundo"], domain: 'hytale', icon: 'map', route: '/hytale/seeds', layout: 'viewport',
  titleKey: 'tools.hytale.title', descriptionKey: 'tools.hytale.description', categoryKey: 'tools.hytale.category',
  requiredCapabilities: ['siteUrl'],
  component: lazy(() => import('./seeds/HytaleSeedViewer').then((module) => ({ default: module.HytaleSeedViewer }))),
}];
