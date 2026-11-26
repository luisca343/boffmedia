import type * as Leaflet from 'leaflet';
import type { HytaleBiomeDto, HytaleWorldRequestDto } from '@boffmedia/shared';
import { HytaleWorldPageSource, type WorldPage } from './world-page-source';
import { HytaleRasterCache } from './raster-cache';
import { coverageOrder } from './coverage';
import { boundsOf, intersects, renderPlan, screenRect, type WorldBounds } from './render-policy';
import { hytaleClient } from './client';
import { sampleIndex } from './map-geometry';
import { count, diagnostics } from './diagnostics';
import type { PaintOptions } from './paint';

export interface MapProgress { overview: number; detail: number; limited: boolean; }
interface RasterCallbacks { palette: (palette: HytaleBiomeDto[]) => void; progress: (progress: MapProgress) => void; error: () => void; }
/** Leaflet owns the camera; canonical pages and coverage outlive its zoom levels. */
export function createRasterLayer(L: typeof Leaflet, world: HytaleWorldRequestDto, treesSupported: boolean, options: PaintOptions, callbacks: RasterCallbacks): Leaflet.Layer & { repaint(options: PaintOptions): void; retry(): void; hover(x: number, z: number): { biome?: string; surfaceY?: number }; } {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;
  class RasterLayer extends L.Layer {
    private view: Leaflet.Map | null = null;
    private readonly canvas = L.DomUtil.create('canvas', 'leaflet-hytale-raster leaflet-zoom-animated');
    private readonly rasters = new HytaleRasterCache(memory <= 4 ? 8 * 1024 * 1024 : 32 * 1024 * 1024);
    private readonly source = new HytaleWorldPageSource(world, page => this.invalidate(page), callbacks.error);
    private paintOptions: PaintOptions = options;
    private frame = 0;
    private fullRedraw = true;
    private dirty: WorldBounds | undefined;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private zooming = false;
    private limited = false;
    private waiting = true;
    private origin: Leaflet.LatLng | null = null;
    private renderZoom = 1;
    private palette = new Set<string>();
    override onAdd(map: Leaflet.Map): this {
      this.view = map; this.canvas.setAttribute('aria-hidden', 'true'); this.canvas.style.pointerEvents = 'none';
      this.canvas.style.position = 'absolute'; this.getPane('tilePane')!.appendChild(this.canvas);
      map.on('move', this.schedule, this).on('moveend zoomend resize', this.settle, this).on('zoomstart', this.startZoom, this).on('zoomanim', this.animateZoom, this);
      this.settle(); return this;
    }
    override onRemove(map: Leaflet.Map): this {
      map.off('move', this.schedule, this).off('moveend zoomend resize', this.settle, this).off('zoomstart', this.startZoom, this).off('zoomanim', this.animateZoom, this);
      clearTimeout(this.timer); cancelAnimationFrame(this.frame); this.frame = 0;
      this.source.dispose(); this.rasters.dispose(); this.canvas.remove(); this.canvas.width = this.canvas.height = 0; this.view = null; return this;
    }
    private bounds(): WorldBounds {
      const bounds = this.view!.getBounds();
      return { x0: bounds.getWest(), z0: -bounds.getNorth(), x1: bounds.getEast(), z1: -bounds.getSouth() };
    }
    private wantsTrees(): boolean { return treesSupported && this.paintOptions.mode === 'terrain' && this.paintOptions.trees !== false; }
    private startZoom(): void { this.zooming = true; clearTimeout(this.timer); }
    private animateZoom(event: Leaflet.ZoomAnimEvent): void {
      const map = this.view; if (!map || !this.origin) return;
      const position = map.project(this.origin, event.zoom).subtract(map.project(event.center, event.zoom)).add(map.getSize().divideBy(2)).add(map.containerPointToLayerPoint([0, 0]));
      L.DomUtil.setTransform(this.canvas, position, map.getZoomScale(event.zoom, this.renderZoom));
    }
    private settle(): void {
      if (!this.view) return;
      this.zooming = false; this.waiting = true; this.schedule(); clearTimeout(this.timer);
      // Refinement is debounced; existing imagery is transformed and painted immediately.
      this.timer = setTimeout(() => this.request(), 150);
    }
    private request(): void {
      if (!this.view) return;
      const center = this.view.getCenter();
      // Focus before enqueuing, not after a grid layer has queued the old center.
      const plan = renderPlan(this.bounds(), this.view.getZoom(), memory <= 4);
      this.limited = plan.overview; this.waiting = false;
      // Pool affinity is world-based; priority remains camera-based.
      hytaleClient.focus(center.lng, -center.lat);
      const bounds = this.bounds(), known = this.source.pages(bounds);
      const knownDetail = this.source.retain(bounds), knownKeys = new Set(known.filter(p=>!p.spec.preview).map(p=>p.spec.key));
      let allowance = Math.max(0, (memory <= 4 ? 32 : 128) - knownDetail);
      const selected = plan.pages.filter(spec => {
        if (!spec.preview) return knownKeys.has(spec.key) || allowance-- > 0;
        // Fully detailed regions need neither another preview nor another worldgen request.
        const b = boundsOf(spec), span = b.x1-b.x0;
        if((span/64)**2>knownDetail)return true;
        for(let z=b.z0;z<b.z1;z+=64)for(let x=b.x0;x<b.x1;x+=64)if(!known.some(p=>!p.spec.preview&&p.grid.x0===x&&p.grid.z0===z&&(!this.wantsTrees()||p.decorated)))return true;
        return false;
      });
      this.source.reconcile(selected, this.wantsTrees()); this.schedule();
    }
    private invalidate(page?: WorldPage): void {
      if (!page) this.fullRedraw = true;
      else {
        const b=boundsOf(page.spec), old=this.dirty;
        this.dirty=old?{x0:Math.min(old.x0,b.x0),z0:Math.min(old.z0,b.z0),x1:Math.max(old.x1,b.x1),z1:Math.max(old.z1,b.z1)}:b;
      }
      this.enqueue();
    }
    private schedule(): void { this.fullRedraw=true;this.enqueue(); }
    private enqueue(): void {
      if (this.view && !this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; if (!this.zooming) this.draw(); });
    }
    private draw(): void {
      const map = this.view; if (!map) return;
      const start = performance.now(), size = map.getSize();
      const ratio = Math.min(memory <= 4 ? 1 : 2, window.devicePixelRatio || 1, Math.sqrt((memory<=4?4:16)*1024*1024/(4*Math.max(1,size.x*size.y))));
      const width = Math.max(1, Math.round(size.x * ratio)), height = Math.max(1, Math.round(size.y * ratio));
      if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; this.fullRedraw=true; }
      this.canvas.style.width = `${size.x}px`; this.canvas.style.height = `${size.y}px`;
      L.DomUtil.setTransform(this.canvas, map.containerPointToLayerPoint([0, 0]), 1);
      this.origin = map.containerPointToLatLng([0, 0]); this.renderZoom = map.getZoom();
      const ctx = this.canvas.getContext('2d'); if (!ctx) { callbacks.error(); return; }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const dirty=this.fullRedraw?undefined:this.dirty;
      const viewBounds=this.bounds();
      ctx.save();
      if(dirty){
        const rect=screenRect(dirty,viewBounds,map.getZoom());
        ctx.beginPath();ctx.rect(rect.x,rect.y,rect.width,rect.height);ctx.clip();count('dirtyFrames');
      }
      ctx.clearRect(0, 0, size.x, size.y);
      const pages = coverageOrder(this.source.pages(this.bounds()));
      const incoming: HytaleBiomeDto[] = [];
      for (const page of pages) {
        if(dirty&&!intersects(boundsOf(page.spec),dirty))continue;
        const rect=screenRect(boundsOf(page.spec),viewBounds,map.getZoom());
        // Raster density is independent of world sampling. DPR changes only image selection.
        const image = this.rasters.image(page, this.paintOptions, map.getZoom() + Math.log2(ratio));
        ctx.imageSmoothingEnabled = this.paintOptions.mode === 'terrain' && image.width > rect.width;
        ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height);
        for (const biome of page.grid.palette) if (!this.palette.has(biome.id)) { this.palette.add(biome.id); incoming.push(biome); }
      }
      ctx.restore();this.fullRedraw=false;this.dirty=undefined;
      if (incoming.length) callbacks.palette(incoming);
      const pending = this.source.pending(this.wantsTrees()); callbacks.progress({ ...pending, overview: this.waiting ? Math.max(1,pending.overview) : pending.overview, limited: this.limited });
      this.canvas.dataset.pages = String(pages.length); this.canvas.dataset.detail = String(pages.filter(p => !p.spec.preview).length);
      this.canvas.dataset.decorated = String(pages.filter(p => p.decorated).length); this.canvas.dataset.zoom = String(map.getZoom());
      Object.assign(this.canvas.dataset,{x0:String(this.bounds().x0),z0:String(this.bounds().z0),x1:String(this.bounds().x1),z1:String(this.bounds().z1)});
      const debug = diagnostics();
      if (debug) debug.coverage = pages.map(p => ({ key: p.key, x0: p.grid.x0, z0: p.grid.z0, span: p.grid.samples * p.grid.step, decorated: p.decorated }));
      const elapsed=performance.now()-start;
      count('frames'); count('paintMs', elapsed);
      if(debug){debug.counters.maxPaintMs=Math.max(debug.counters.maxPaintMs||0,elapsed);debug.counters.surfaceBytes=width*height*4;debug.counters.rasterBytes=this.rasters.retainedBytes;}
    }
    repaint(next: PaintOptions): void { this.paintOptions = next; this.request(); this.schedule(); }
    retry(): void { this.source.retry(); this.request(); }
    hover(x: number, z: number): { biome?: string; surfaceY?: number } {
      const pages = coverageOrder(this.source.pages({ x0: x, x1: x + 1, z0: z, z1: z + 1 }));
      const page = pages.at(-1); if (!page) return {};
      const i = sampleIndex(x, z, page.grid);
      return { biome: page.grid.palette[page.grid.biome[i]]?.name, surfaceY: page.grid.surfaceY[i] };
    }
  }
  return new RasterLayer();
}
