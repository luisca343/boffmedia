import { lazy } from 'react';
import type { ToolManifest } from '@boffmedia/tool-kit';

export const hytaleTools: ToolManifest[] = [{
  id: 'hytale.seeds', domain: 'hytale', icon: 'map', route: '/hytale/seeds', layout: 'viewport',
  titleKey: 'tools.hytale.title', descriptionKey: 'tools.hytale.description', categoryKey: 'tools.hytale.category',
  requiredCapabilities: ['siteUrl'], isNew: true,
  component: lazy(() => import('./seeds/HytaleSeedViewer').then((module) => ({ default: module.HytaleSeedViewer }))),
}];
