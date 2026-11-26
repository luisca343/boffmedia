'use client';

import { useEffect, useRef } from 'react';
import type * as Leaflet from 'leaflet';
import type { HytaleBiomeDto, HytaleWorldDto } from '@boffmedia/shared';
import { hytaleClient } from '../client';
import { createRasterLayer, type MapProgress } from '../raster-layer';
import { enableDiagnostics } from '../diagnostics';
import type { PaintOptions } from '../paint';
import type { HytaleViewState } from '../view-state';
import 'leaflet/dist/leaflet.css';

export interface MapHover { x: number; z: number; biome?: string; surfaceY?: number; }
interface Props {
  world: HytaleWorldDto;
  initialView: HytaleViewState;
  options: PaintOptions;
  focus: { x: number; z: number; n: number } | null;
  tileAttempt: number;
  spawnLabel: string;
  templeLabel: string;
  mapLabel: string;
  onView: (x: number, z: number, zoom: number) => void;
  onPalette: (palette: HytaleBiomeDto[]) => void;
  onHover: (point: MapHover | null) => void;
  onInspect: (point: { x: number; z: number }) => void;
  onPending: (progress: MapProgress) => void;
  onError: (kind: 'initialization' | 'tiles') => void;
}

export function HytaleMap(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<ReturnType<typeof createRasterLayer> | null>(null);
  const handledTileAttempt = useRef(props.tileAttempt);
  const current = useRef(props);
  current.current = props;
  const sourceWorld = `${props.world.engine}:${props.world.seed}`;

  useEffect(() => {
    let disposed = false;
    let map: Leaflet.Map | null = null;
    let resize: ResizeObserver | null = null;
    enableDiagnostics();
    void import('leaflet').then((L) => {
      if (disposed || !container.current) return;
      const view = current.current.initialView;
      map = L.map(container.current, { crs: L.CRS.Simple, minZoom: -7, maxZoom: 2, zoomSnap: 1, attributionControl: false, maxBounds: [[-2000000, -2000000], [2000000, 2000000]], maxBoundsViscosity: 1 });
      const focus = current.current.focus ?? view;
      map.setView([-focus.z, focus.x], view.zoom);
      mapRef.current = map;
      const layer = createRasterLayer(L, {engine:current.current.world.engine,seed:current.current.world.seed}, current.current.world.coverage.includes('trees'), current.current.options, {
        palette: palette => current.current.onPalette(palette),
        progress: progress => current.current.onPending(progress),
        error: () => current.current.onError('tiles'),
      });
      layer.addTo(map); layerRef.current = layer;
      const markers = current.current.world.markers.filter((marker) => marker.category === 'temple').map((marker) => ({ ...marker, label: current.current.templeLabel }));
      for (const spawn of current.current.world.spawns) markers.push({ ...spawn, id: 'spawn', category: 'spawn', name: 'spawn', label: current.current.spawnLabel });
      for (const marker of markers) {
        const tooltip = document.createElement('span');
        tooltip.textContent = `${marker.label} · X ${Math.round(marker.x)}, Z ${Math.round(marker.z)}`;
        L.circleMarker([-marker.z, marker.x], { radius: 7, color: '#101820', weight: 2, fillColor: marker.category === 'spawn' ? '#ffd27a' : '#c5a4ff', fillOpacity: 1 }).bindTooltip(tooltip).addTo(map);
      }
      map.on('moveend', () => { if (!map) return; const point = map.getCenter(); hytaleClient.focus(point.lng, -point.lat); current.current.onView(point.lng, -point.lat, map.getZoom()); });
      hytaleClient.focus(focus.x, focus.z);
      if (current.current.focus) current.current.onView(focus.x, focus.z, map.getZoom());
      map.on('mousemove', (event: Leaflet.LeafletMouseEvent) => {
        const x = Math.floor(event.latlng.lng), z = Math.floor(-event.latlng.lat);
        const hover: MapHover = { x, z };
        Object.assign(hover, layer.hover(x,z));
        current.current.onHover(hover);
      });
      map.on('mouseout', () => current.current.onHover(null));
      map.on('click', (event: Leaflet.LeafletMouseEvent) => current.current.onInspect({ x: Math.floor(event.latlng.lng), z: Math.floor(-event.latlng.lat) }));
      resize = new ResizeObserver(() => map?.invalidateSize({ pan: false }));
      resize.observe(container.current);
    }).catch(() => {
      if (disposed) return;
      current.current.onError('initialization');
      teardown();
    });
    function teardown() {
      disposed = true;
      resize?.disconnect(); map?.remove(); mapRef.current = null; layerRef.current = null;
      resize = null; map = null;
    }
    return teardown;
  }, [sourceWorld]);

  useEffect(() => { layerRef.current?.repaint(props.options); }, [props.options.mode, props.options.shade, props.options.highlight, props.options.trees]);
  useEffect(() => { if (props.focus) mapRef.current?.setView([-props.focus.z, props.focus.x], mapRef.current.getZoom()); }, [props.focus]);
  useEffect(() => {
    if (handledTileAttempt.current === props.tileAttempt) return;
    handledTileAttempt.current = props.tileAttempt;
    layerRef.current?.retry();
  }, [props.tileAttempt]);
  return <div ref={container} role="region" aria-label={props.mapLabel} className="relative isolate h-full w-full bg-base-2" style={{ backgroundColor: '#111820' }} />;
}
