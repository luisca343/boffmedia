import { FastRandom, effectiveSeed, hashValues, javaInt } from './math.mjs';
import { NoiseCompiler } from './noise.mjs';
import { loadProfile } from './profile.mjs';
import { CellSampler } from './cells.mjs';

/** Seed-independent profile. Per-seed state lives in SeededClimate, like Deepslate's RandomState. */
export class ClimateEvaluator {
  static fromProfile(profile) { return new ClimateEvaluator(loadProfile(profile)); }
  constructor(roots) {
    this.roots = roots;
    this.compiler = new NoiseCompiler();
    this.compiler.cells = new CellSampler(this.compiler, roots.cell2d);
    this.warp = this.compiler.randomizer(roots.randomizer);
    const noise = roots.noise;
    if (noise.grid.grid.type !== 'DirectGrid') throw new Error(`Unsupported climate grid: ${noise.grid.grid.type}`);
    this.continent = this.compiler.compile(noise.continent);
    this.temperature = this.compiler.compile(noise.temperature);
    this.intensity = this.compiler.compile(noise.intensity);
    this.graph = roots.graph;
    this.thresholds = noise.thresholds;
    this.table = Int32Array.from(this.graph.table.values);
    this.fade = Float64Array.from(this.graph.fade.values);
    if (this.table.length !== this.graph.table.width * this.graph.table.height || this.fade.length !== this.table.length) throw new Error('Invalid climate lookup tables');
  }
  index(temperature, intensity) {
    const index = Math.floor(intensity * this.graph.height) * this.graph.table.width + Math.floor(temperature * this.graph.width);
    if (index < 0 || index >= this.table.length) throw new Error('Climate lookup outside graph');
    return index;
  }
  forSeed(seed) { return new SeededClimate(this, seed); }
}

export class SeededClimate {
  constructor(evaluator, seed) {
    Object.assign(this, effectiveSeed(seed));
    this.evaluator = evaluator;
    this.uniqueZones = [];
    const entries = evaluator.roots.unique.entries;
    const byName = new Map();
    for (let depth = 0; depth < 10 && byName.size < entries.length; depth++) {
      for (const entry of entries) {
        if (byName.has(entry.zone) || (entry.parent && !byName.has(entry.parent))) continue;
        const parent = byName.get(entry.parent);
        const position = this.search(entry, (parent?.x || 0) + entry.origin.x, (parent?.z || 0) + entry.origin.y);
        const unique = { name: entry.zone, color: entry.color, radius: entry.radius, ...position };
        this.uniqueZones.push(unique); byName.set(entry.zone, unique);
      }
    }
    if (byName.size !== entries.length) throw new Error('Unresolved unique-zone parents');
  }
  search(entry, cx, cz) {
    const e = this.evaluator, seed = this.effectiveSeed;
    const random = new FastRandom(hashValues(seed, BigInt('0x18273192381')));
    let bestScore = 0, x = cx, z = cz;
    for (let r = entry.minDistance; r <= Math.min(entry.maxDistance, 10000); r += 100) {
      const steps = Math.floor(Math.PI * 2 * r / 100), increment = Math.PI * 2 / steps, offset = Math.PI * 2 * random.nextDouble();
      for (let i = 0; i < steps; i++) {
        const t = i * increment + offset, px = cx + javaInt(Math.cos(t) * r), pz = cz + javaInt(Math.sin(t) * r);
        const continent = e.continent(seed, px, pz), rule = entry.rule;
        if (Math.abs(continent - rule.continent.value) > rule.continent.radius) continue;
        const temperature = e.temperature(seed, px, pz);
        if (Math.abs(temperature - rule.temperature.value) > rule.temperature.radius) continue;
        const intensity = e.intensity(seed, px, pz);
        if (Math.abs(intensity - rule.intensity.value) > rule.intensity.radius) continue;
        const fade = e.fade[e.index(temperature, intensity)];
        if (Math.abs(fade - rule.fade.value) > rule.fade.radius) continue;
        let sum = 0;
        for (const [key, value] of [['continent', continent], ['temperature', temperature], ['intensity', intensity], ['fade', fade]]) {
          const range = rule[key]; sum += (1 - Math.min(range.radius, Math.abs(value - range.value)) / range.radius) * range.weight;
        }
        const score = sum / rule.sumWeight;
        if (score > bestScore) { bestScore = score; x = px; z = pz; }
      }
      if (bestScore >= 0.75) break;
    }
    return { x, z, score: bestScore };
  }
  sample(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 2000000 || Math.abs(z) > 2000000) throw new Error('Coordinates outside supported extent');
    const e = this.evaluator, seed = this.effectiveSeed, [rx, rz] = e.warp(seed, x, z);
    const continent = e.continent(seed, rx, rz), temperature = e.temperature(seed, rx, rz), intensity = e.intensity(seed, rx, rz);
    const index = e.index(temperature, intensity), id = e.table[index], type = e.graph.id2TypeLookup[id], th = e.thresholds;
    const isLand = continent <= th.landShallowOceanOuter, isIsland = continent >= th.islandShallowOceanOuter;
    const isOcean = continent > th.land && continent < th.island;
    const isShore = (isLand && continent > th.landShoreInner) || (isIsland && continent < th.islandShoreInner);
    const flags = (isOcean ? -2147483648 : 0) | (isIsland ? 536870912 : 0) | (isShore ? 1073741824 : 0);
    let color;
    switch (flags) {
      case -2147483648: color = type.color.ocean; break;
      case 1073741824: color = type.color.shore; break;
      case -1073741824: color = type.color.shallowOcean; break;
      case 536870912: color = type.island.land; break;
      case 1610612736: color = type.island.shore; break;
      case -536870912: color = type.island.shallowOcean; break;
      default: color = type.color.land;
    }
    let uniqueZone;
    for (const unique of this.uniqueZones) {
      const dx = Math.floor(rx) - unique.x, dz = Math.floor(rz) - unique.z;
      if (Math.abs(dx) <= unique.radius && Math.abs(dz) <= unique.radius && dx * dx + dz * dz <= unique.radius * unique.radius) { uniqueZone = unique; color = unique.color; break; }
    }
    const names = e.roots.colors[String(color & 0xffffff)];
    if (!names?.length) throw new Error(`Unknown climate colour ${color}`);
    // Multiple-zone colour mappings require the separate zone point generator.
    if (names.length !== 1) throw new Error('Multiple zones per climate colour are not supported yet');
    return { x, z, rx, rz, climate: id | flags, continent, temperature, intensity, fade: e.fade[index] * e.graph.fadeDistance, color: color & 0xffffff, zone: names[0], uniqueZone: uniqueZone?.name };
  }
}
