'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getToolHost } from '@boffmedia/tool-kit';
import { Button, CAPTION, Checkbox, Field, Input, Select, Tabs, ToolActions, ToolHeader } from '@boffmedia/ui';
import { cn } from '@boffmedia/ui/cn';
import type { ReactNode } from 'react';
import type { HytaleBiomeDto, HytaleEngineDto, HytalePointDto, HytaleWorldDto } from '@boffmedia/shared';
import { useHytaleT } from '../i18n';
import { hytaleClient } from './client';
import { DEFAULT_VIEW, encodeViewState, normalizeSeed, parseViewState, type HytaleViewState } from './view-state';
import type { MapProgress } from './raster-layer';
import { HytaleMap, type MapHover } from './_components/HytaleMap';

type ViewerError = 'noEngines' | 'catalogError' | 'engineUnavailable' | 'invalidSeed' | 'invalidCoordinates' | 'connectionError';
type MapError = { kind: 'initialization' | 'tiles' } | { kind: 'inspection'; position: { x: number; z: number } };

function GroupHead({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2.5"><span className={cn(CAPTION, 'text-txt-muted')}>{children}</span><span className="h-px flex-1 bg-line" /></div>;
}

export function HytaleSeedViewer() {
  const t = useHytaleT();
  const [engines, setEngines] = useState<HytaleEngineDto[]>([]);
  const [engine, setEngine] = useState('');
  const [seed, setSeed] = useState(DEFAULT_VIEW.seed);
  const [active, setActive] = useState({ engine: '', seed: DEFAULT_VIEW.seed });
  const [view, setView] = useState<HytaleViewState>(DEFAULT_VIEW);
  const [world, setWorld] = useState<HytaleWorldDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ViewerError | null>(null);
  const [mapError, setMapError] = useState<MapError | null>(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [worldAttempt, setWorldAttempt] = useState(0);
  const [mapAttempt, setMapAttempt] = useState(0);
  const [tileAttempt, setTileAttempt] = useState(0);
  const [pending, setPending] = useState<MapProgress>({overview:1,detail:0,limited:false});
  const [shade, setShade] = useState(true);
  const [trees, setTrees] = useState(true);
  const [highlight, setHighlight] = useState('');
  const [palette, setPalette] = useState<HytaleBiomeDto[]>([]);
  const [hover, setHover] = useState<MapHover | null>(null);
  const [point, setPoint] = useState<HytalePointDto | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [focus, setFocus] = useState<{ x: number; z: number; n: number } | null>(null);
  const [xInput, setXInput] = useState('0');
  const [zInput, setZInput] = useState('0');
  const [shareUrl, setShareUrl] = useState('');
  const [showShare, setShowShare] = useState(false);
  const [pane, setPane] = useState('map');
  const restoreView = useRef(false);
  const inspectController = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const saved = parseViewState(window.location.hash);
    restoreView.current = new URLSearchParams(window.location.hash.replace(/^#/, '')).has('x');
    setView(saved); setSeed(saved.seed); setLoading(true); setError(null);
    void hytaleClient.engines(controller.signal).then((available) => {
      if (controller.signal.aborted) return;
      setEngines(available);
      if (!available.length) { setError('noEngines'); setLoading(false); return; }
      const selected = saved.engine || available[0].id;
      setEngine(selected);
      if (!available.some((item) => item.id === selected)) { setError('engineUnavailable'); setLoading(false); return; }
      const normalized = normalizeSeed(saved.seed);
      if (normalized === null) { setError('invalidSeed'); setLoading(false); return; }
      setActive({ engine: selected, seed: normalized });
    }).catch(() => { if (!controller.signal.aborted) { setError('catalogError'); setLoading(false); } });
    return () => controller.abort();
  }, [catalogAttempt]);

  useEffect(() => {
    if (!active.engine) return;
    const controller = new AbortController();
    inspectController.current?.abort();
    setInspecting(false); setHover(null); setFocus(null);
    setWorld(null); setPalette([]); setHighlight(''); setPoint(null); setLoading(true); setError(null); setMapError(null); setPending({overview:1,detail:0,limited:false});
    void hytaleClient.world(active, controller.signal).then((next) => {
      if (controller.signal.aborted) return;
      if (!restoreView.current && next.spawns[0]) setView((previous) => ({ ...previous, x: next.spawns[0].x, z: next.spawns[0].z }));
      restoreView.current = true;
      setWorld(next); setLoading(false);
    }).catch(() => { if (!controller.signal.aborted) { setError('connectionError'); setLoading(false); } });
    return () => controller.abort();
  }, [active, worldAttempt]);

  useEffect(() => {
    if (!world || world.engine !== active.engine || world.seed !== active.seed) return;
    const hash = encodeViewState({ ...view, engine: active.engine, seed: active.seed });
    // Only update the route on the web. The desktop router owns its hash.
    const url = new URL(getToolHost().siteUrl(`/hytale/seeds#${hash}`), window.location.origin).href;
    setShareUrl(url);
    // The exact route: after Back the viewer is still mounted for a moment, and the
    // address is already the page being returned to.
    if (window.location.pathname === '/hytale/seeds') window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${hash}`);
  }, [world, active.engine, active.seed, view]);
  useEffect(() => () => { inspectController.current?.abort(); hytaleClient.dispose(); }, []);

  const onPalette = useCallback((incoming: HytaleBiomeDto[]) => setPalette((previous) => {
    const merged = new Map(previous.map((biome) => [biome.id, biome]));
    for (const biome of incoming) merged.set(biome.id, biome);
    return merged.size === previous.length ? previous : [...merged.values()].sort((a, b) => a.id.localeCompare(b.id));
  }), []);
  const onView = useCallback((x: number, z: number, zoom: number) => setView((previous) => ({ ...previous, x, z, zoom })), []);
  const onMapError = useCallback((kind: 'initialization' | 'tiles') => setMapError({ kind }), []);
  const inspect = useCallback((position: { x: number; z: number }) => {
    inspectController.current?.abort();
    const controller = new AbortController(); inspectController.current = controller;
    setInspecting(true); setPoint(null);
    setMapError((previous) => previous?.kind === 'inspection' ? null : previous);
    void hytaleClient.inspect({ ...active, ...position }, controller.signal).then((result) => { if (!controller.signal.aborted) setPoint(result); })
      .catch(() => { if (!controller.signal.aborted) setMapError({ kind: 'inspection', position }); })
      .finally(() => { if (!controller.signal.aborted) setInspecting(false); });
  }, [active]);
  const options = useMemo(() => ({ mode: view.mode, shade, highlight, trees }), [view.mode, shade, highlight, trees]);
  const actionLabels = useMemo(() => ({
    share: t('actions.share'), save: t('actions.save'), saves: t('actions.saves'), import: t('actions.import'), export: t('actions.export'),
    reset: t('actions.reset'), resetConfirm: t('actions.resetConfirm'), resetYes: t('actions.resetYes'), cancel: t('actions.cancel'),
    more: t('actions.more'), noSaves: t('actions.noSaves'),
  }), [t]);
  const selectedEngine = engines.find((item) => item.id === active.engine);
  const focusAt = (x: number, z: number) => {
    setFocus({ x, z, n: Date.now() });
    setPane('map');
    setError((previous) => previous === 'invalidCoordinates' ? null : previous);
  };
  const retryMap = (failure: MapError) => {
    setMapError(null);
    switch (failure.kind) {
      case 'initialization': setMapAttempt((value) => value + 1); break;
      case 'tiles': setTileAttempt((value) => value + 1); break;
      case 'inspection': inspect(failure.position); break;
    }
  };
  const openSeed = (value: string) => {
    const normalized = normalizeSeed(value);
    if (normalized === null) { setError('invalidSeed'); return; }
    if (!engines.some((item) => item.id === engine)) { setError('engineUnavailable'); return; }
    setPane('map');
    setSeed(normalized); setError(null);
    if (active.engine === engine && active.seed === normalized) {
      if (!world && !loading) setWorldAttempt((value) => value + 1);
      else if (mapError) retryMap(mapError);
      return;
    }
    restoreView.current = false; setActive({ engine, seed: normalized });
  };
  const randomizeSeed = () => {
    // Native V1 uses signed 32-bit seeds; -1 is its unsupported cache sentinel.
    const values = new Int32Array(1);
    const current = Number(BigInt.asIntN(32, BigInt(active.seed)));
    do { crypto.getRandomValues(values); } while (values[0] === -1 || values[0] === current);
    openSeed(values[0].toString());
  };

  return <section data-ds="boffmedia" className="flex min-h-0 flex-col overflow-hidden bg-base text-txt" style={{ height: 'var(--tool-vh, 100dvh)' }}>
    <ToolHeader sticky={false}
      density="bar"
      title={t('viewer.title')}
      actions={<ToolActions
        labels={actionLabels}
        onShare={world ? () => { setShowShare((value) => !value); void navigator.clipboard?.writeText(shareUrl).catch(() => {}); } : undefined}
      />}
    />
    {showShare && <label className="grid shrink-0 gap-2 border-b border-line bg-base-2 p-4 text-12 leading-4 text-txt-muted">{t('shareHint')}<Input size="sm" readOnly value={shareUrl} onFocus={(event) => event.target.select()} aria-label={t('share')} /></label>}
    {error && <div role="alert" className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-panel px-4 py-3 text-14 leading-5">
      <span>{t(error)}</span>
      {error === 'connectionError' && <Button size="sm" onClick={() => setWorldAttempt((value) => value + 1)}>{t('retry')}</Button>}
      {(error === 'catalogError' || error === 'noEngines') && <Button size="sm" onClick={() => setCatalogAttempt((value) => value + 1)}>{t('retry')}</Button>}
    </div>}
    <Tabs tabs={[{ value: 'settings', label: t('settingsTab') }, { value: 'map', label: t('mapTab') }]} value={pane} onChange={setPane} className="shrink-0 border-b border-line bg-base-2 px-3 pt-2 min-[821px]:hidden" />
    <div className="relative flex min-h-0 flex-1">
      <aside aria-label={t('settingsTab')} className={`absolute inset-0 flex flex-col gap-4 overflow-y-auto overflow-x-hidden bg-base-2 p-4 pb-[1.375rem] min-[821px]:static min-[821px]:w-[18.75rem] min-[821px]:shrink-0 min-[821px]:border-r min-[821px]:border-line min-[1181px]:w-[21rem] ${pane !== 'settings' ? 'invisible pointer-events-none min-[821px]:visible min-[821px]:pointer-events-auto' : ''}`}>
      <form className="flex flex-col gap-2.5" onSubmit={(event) => {
        event.preventDefault();
        openSeed(seed);
      }}>
        <GroupHead>{t('worldSection')}</GroupHead>
        <div className="flex items-end gap-2">
          <Field label={t('seed')} className="min-w-0 flex-1"><Input size="sm" value={seed} onChange={(event) => setSeed(event.target.value)} inputMode="numeric" aria-label={t('seed')} /></Field>
          <Button type="button" size="sm" onClick={randomizeSeed} disabled={!engines.length}>{t('randomSeed')}</Button>
        </div>
        <Select size="sm" label={t('version')} value={engine} onChange={setEngine} aria-label={t('version')} options={engines.map((item) => ({ value: item.id, label: `${item.gameVersion} · ${item.config}${engines.filter(other=>other.gameVersion===item.gameVersion&&other.config===item.config).length>1?` · ${item.id.slice(-8)}`:''}` }))} />
        <Button type="submit" size="sm" variant="pri" disabled={!engines.length} loading={loading}>{t('generate')}</Button>
      </form>
        <p className="text-12 leading-relaxed text-txt-muted">{t(world?.coverage.includes('trees') ? 'treeOverviewNote' : 'overviewNote')}</p>
        <div className="flex flex-col gap-2.5">
          <GroupHead>{t('mapTab')}</GroupHead>
          <Select size="sm" label={t('layer')} value={view.mode} onChange={(mode) => setView((previous) => ({ ...previous, mode: mode as HytaleViewState['mode'] }))} aria-label={t('layer')} options={[{ value: 'biome', label: t('biomes') }, { value: 'zone', label: t('zones') }, { value: 'terrain', label: t('terrain') }]} />
          <Checkbox checked={shade} onChange={setShade} label={t('hillshade')} />
          <Checkbox checked={trees} disabled={!world?.coverage.includes('trees')} onChange={setTrees} label={t('trees')} />
          {world?.coverage.includes('trees') && <p className="text-12 leading-relaxed text-txt-dim">{t('treesHint')}</p>}
        </div>
        <form className="flex flex-col gap-2.5" onSubmit={(event) => {
          event.preventDefault(); const x = Number(xInput), z = Number(zInput);
          if (xInput.trim() && zInput.trim() && Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) <= 1900000 && Math.abs(z) <= 1900000) focusAt(x, z);
          else setError('invalidCoordinates');
        }}><GroupHead>{t('coordinates')}</GroupHead><div className="flex gap-2"><Input size="sm" aria-label={t('xCoordinate')} value={xInput} onChange={(event) => setXInput(event.target.value)} /><Input size="sm" aria-label={t('zCoordinate')} value={zInput} onChange={(event) => setZInput(event.target.value)} /><Button size="sm" type="submit" disabled={!world}>{t('go')}</Button></div></form>
        <div className="flex flex-col gap-2.5"><GroupHead>{t('landmarks')}</GroupHead>
          {world?.spawns.map((spawn, index) => <Button key={`spawn-${index}`} size="sm" className="w-full justify-between" onClick={() => focusAt(spawn.x, spawn.z)}><span>{t('spawn')}</span><span className="font-mono text-12 leading-4">{Math.round(spawn.x)}, {Math.round(spawn.z)}</span></Button>)}
          {world?.markers.filter((marker) => marker.category === 'temple').map((marker) => <Button key={marker.id} size="sm" className="w-full justify-between" onClick={() => focusAt(marker.x, marker.z)}><span>{t('temple')}</span><span className="font-mono text-12 leading-4">{marker.x}, {marker.z}</span></Button>)}
        </div>
        <div className="flex flex-col gap-2.5"><GroupHead>{t('biomesSeen', { count: palette.length })}</GroupHead><Select size="sm" value={highlight} onChange={setHighlight} aria-label={t('highlight')} options={[{ value: '', label: t('allBiomes') }, ...palette.map((biome) => ({ value: biome.id, label: `${biome.zone} / ${biome.name}`.replaceAll('_', ' ') }))]} /></div>
        {inspecting && <p role="status" className="text-12 leading-4 text-txt-muted">{t('inspecting')}</p>}
        {point && <div className="space-y-1 text-12 leading-4"><h2 className="text-txt-muted">{t('selectedPoint')}</h2><p className="font-mono">{point.x}, {point.z} · {t('height', { height: point.surfaceY })}</p><p>{point.zone.replaceAll('_', ' ')}</p><p>{point.biome.replaceAll('_', ' ')}</p></div>}
        {selectedEngine && <p className="break-all font-mono text-10 text-txt-dim">{selectedEngine.id}</p>}
      </aside>
      <div className={`absolute isolate inset-0 min-h-0 min-w-0 min-[821px]:relative min-[821px]:inset-auto min-[821px]:flex-1 ${pane !== 'map' ? 'invisible pointer-events-none min-[821px]:visible min-[821px]:pointer-events-auto' : ''}`}>
        {world ? <HytaleMap key={`${world.engine}:${world.seed}:${mapAttempt}`} world={world} initialView={view} options={options} focus={focus} tileAttempt={tileAttempt} mapLabel={t('mapLabel')} spawnLabel={t('spawn')} templeLabel={t('temple')} onView={onView} onPalette={onPalette} onHover={setHover} onInspect={inspect} onPending={setPending} onError={onMapError} /> : <div role="status" className="flex h-full items-center justify-center p-6 text-14 leading-5 text-txt-muted">{t(loading ? 'loading' : 'empty')}</div>}
        {mapError && <div role="alert" className="absolute inset-x-3 top-3 z-local-1 flex items-center justify-between gap-3 border border-line bg-panel p-3 text-14 leading-5">
          <span>{t(mapError.kind === 'initialization' ? 'mapInitError' : mapError.kind === 'inspection' ? 'inspectError' : 'tileError')}</span>
          <Button size="sm" onClick={() => retryMap(mapError)}>{t('retry')}</Button>
        </div>}
        {world && <div className="pointer-events-none absolute inset-x-3 bottom-3 z-local-1 flex flex-wrap justify-between gap-2 text-12 leading-4"><span className="bg-panel px-3 py-2 font-mono">{hover ? `${hover.x}, ${hover.z}${hover.biome ? ` · ${hover.biome.replaceAll('_', ' ')} · ≈ ${hover.surfaceY}` : ''}` : t('mapHint')}</span><span role="status" className="bg-panel px-3 py-2">{pending.overview ? t('overviewLoading', { count: pending.overview }) : pending.detail ? t('detailLoading', { count: pending.detail }) : t(pending.limited ? 'overviewReady' : 'ready')}</span></div>}
      </div>
    </div>
  </section>;
}
