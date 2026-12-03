import { paintSamples, type PaintOptions } from './paint';
import type { WorldPage } from './world-page-source';
import { count } from './diagnostics';

interface Raster { canvas: HTMLCanvasElement; revision: number; levels: Map<number, HTMLCanvasElement>; bytes: number; }
/** Pixels, including relief and canopies, are filtered together rather than resampling tree columns. */
export class HytaleRasterCache {
  private readonly entries = new Map<string, Raster>();
  private bytes = 0;
  constructor(private readonly budget = 32 * 1024 * 1024) {}
  get retainedBytes(): number { return this.bytes; }
  image(page: WorldPage, options: PaintOptions, zoom: number): HTMLCanvasElement {
    const key = `${page.key}:${options.mode}:${options.shade}:${options.trees !== false}:${options.highlight}`;
    let raster = this.entries.get(key);
    if (!raster || raster.revision !== page.revision) {
      if (raster) this.remove(key, raster);
      const size = page.spec.preview ? page.grid.samples : page.grid.samples * 2;
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('2D canvas unavailable');
      context.putImageData(new ImageData(paintSamples(page.grid, options, size), size, size), 0, 0);
      raster = { canvas, revision: page.revision, levels: new Map(), bytes: size * size * 4 };
      this.entries.set(key, raster); this.bytes += raster.bytes; count('rasterPaints');
    } else { this.entries.delete(key); this.entries.set(key, raster); count('rasterHits'); }
    // Power-of-two image pyramid. Build each level from its parent so small trees contribute area.
    const target = page.spec.preview ? raster.canvas.width : Math.max(1, Math.min(raster.canvas.width, 2 ** Math.ceil(6 + zoom)));
    let image = raster.canvas;
    while (image.width > target) {
      const size = image.width / 2;
      let next = raster.levels.get(size);
      if (!next) {
        next = document.createElement('canvas'); next.width = next.height = size;
        const ctx = next.getContext('2d');
        if (!ctx) throw new Error('2D canvas unavailable');
        ctx.imageSmoothingEnabled = options.mode === 'terrain'; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(image, 0, 0, size, size);
        raster.levels.set(size, next); const cost = size * size * 4; raster.bytes += cost; this.bytes += cost;
      }
      image = next;
    }
    for (const [oldKey, old] of this.entries) {
      if (this.bytes <= this.budget) break;
      if (oldKey !== key) this.remove(oldKey, old);
    }
    return image;
  }
  private remove(key: string, raster: Raster): void {
    this.entries.delete(key); this.bytes -= raster.bytes;
    for (const canvas of [raster.canvas, ...raster.levels.values()]) { canvas.width = canvas.height = 0; }
  }
  dispose(): void { for (const [key, raster] of this.entries) this.remove(key, raster); }
}
