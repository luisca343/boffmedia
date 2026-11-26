import { coordinateRandom, limit } from './math.mjs';
import { threshold } from './cells.mjs';

export class BiomeSampler {
  constructor(evaluator) {
    this.evaluator = evaluator;
    this.zones = new Map();
    for (const zone of evaluator.roots.zones) {
      const pattern = zone.pattern;
      const nearest = evaluator.compiler.cells.pointGenerator(pattern.pointGenerator);
      const entries = pattern.tileBiomes.entries;
      const sum = entries.reduce((total, entry) => total + entry.weight, 0);
      const custom = pattern.customBiomes.map((biome) => {
        const gen = biome.customBiomeGenerator;
        if (gen.biomeMask.type !== 'HashSetIntCondition') throw new Error(`Unsupported biome mask: ${gen.biomeMask.type}`);
        return { biome, parents: new Set(gen.biomeMask.set), noise: evaluator.compiler.compile(gen.noiseProperty), threshold: gen.threshold };
      });
      this.zones.set(zone.name, { nearest, entries, sum, custom });
    }
  }
  parent(world, climate) {
    const pattern = this.zones.get(climate.zone);
    if (!pattern) throw new Error(`Unknown zone ${climate.zone}`);
    const { effectiveSeed: seed } = world, { x,z } = climate;
    const point = pattern.nearest(seed,x,z);
    let percent = Math.min(coordinateRandom(seed,point.ix,point.iz),0.99999)*pattern.sum;
    let parent;
    for (const entry of pattern.entries) if ((percent-=entry.weight)<=1-0.99999) { parent=entry.value;break; }
    if (!parent) throw new Error('Biome weighting did not select a parent');
    return parent;
  }
  sample(world, climate) {
    const pattern = this.zones.get(climate.zone),{effectiveSeed:seed}=world,{x,z}=climate,parent=this.parent(world,climate);
    for (const custom of pattern.custom) {
      if (!custom.parents.has(parent.biomeId)) continue;
      const noise = custom.noise(seed,x,z), fade=custom.biome.fadeContainer;
      // Hytale's unique mask path leaves the shared climate fade buffer intact;
      // evaluate base climate explicitly rather than sharing mutable global scratch state.
      const border=climate.fade;
      if (border<fade.maskFadeSum) {
        const factor=1-limit((border-fade.maskFadeStart)/fade.maskFadeLength);
        if(factor>=0.00001&&threshold(custom.threshold,noise,factor))return custom.biome;
      } else if(threshold(custom.threshold,noise))return custom.biome;
    }
    return parent;
  }
}
