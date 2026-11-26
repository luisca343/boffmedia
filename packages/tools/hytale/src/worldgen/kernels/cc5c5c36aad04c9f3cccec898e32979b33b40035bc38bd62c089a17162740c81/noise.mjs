import { limit, simplex2D } from './math.mjs';
import { oldSimplex2D } from './old-simplex.mjs';

/** Compile supported noise nodes once; unsupported semantics always fail explicitly. */
export class NoiseCompiler {
  constructor() { this.cache = new WeakMap(); this.randomizers = new WeakMap(); this.compiling = new WeakSet(); }
  randomizer(node) {
    const cached = this.randomizers.get(node);
    if (cached) return cached;
    if (node.type === 'EmptyCoordinateRandomizer') return (_seed, x, z) => [x, z];
    if (node.type !== 'CoordinateRandomizer') throw new Error(`Unsupported randomizer: ${node.type}`);
    const axis = (entries) => entries.map((entry) => ({ amplitude: entry.amplitude, noise: this.compile(entry.property) }));
    const nx = axis(node.xNoise), nz = axis(node.yNoise);
    const result = (seed, x, z) => {
      let dx = 0, dz = 0;
      for (const entry of nx) dx += (entry.noise(seed, x, z) * 2 - 1) * entry.amplitude;
      for (const entry of nz) dz += (entry.noise(seed, x, z) * 2 - 1) * entry.amplitude;
      return [x + dx, z + dz];
    };
    this.randomizers.set(node, result);
    return result;
  }
  raw(node) {
    switch (node.type) {
      case 'SimplexNoise': return (_seed, offset, x, z) => simplex2D(offset, x, z);
      case 'OldSimplexNoise': return oldSimplex2D;
      case 'LoadedCellNoise': case 'LoadedDistanceNoise': {
        if (!this.cells) throw new Error('Cell sampler not initialized');
        return this.cells.raw(node);
      }
      case 'ConstantNoise': return () => node.value;
      case 'PointNoise': return (_seed, _offset, x, z) => {
        const dx = x - node.x, dz = z - node.y, distance = dx * dx + dz * dz;
        return distance <= node.innerRadius2 ? -1 : distance >= node.outerRadius2 ? 1 : -1 + 2 * (distance - node.innerRadius2) * node.invRange2;
      };
      case 'GridNoise': return (_seed, _offset, x, z) => {
        x -= Math.floor(x); z -= Math.floor(z);
        let d = 1;
        if (x < node.thicknessX) d = x / node.thicknessX;
        else if (x > node.thicknessX_m1) d = (1 - x) / node.thicknessX;
        if (z < node.thicknessY) { const t = z / node.thicknessY; if (t < d) d = t; }
        else if (z > node.thicknessY_m1) { const t = (1 - z) / node.thicknessY; if (t < d) d = t; }
        return d * 2 - 1;
      };
      default: throw new Error(`Unsupported raw noise: ${node.type}`);
    }
  }
  compile(node) {
    if (!node || typeof node.type !== 'string') throw new Error('Invalid noise node');
    const cached = this.cache.get(node);
    if (cached) return cached;
    if (this.compiling.has(node)) throw new Error('Cyclic noise graph');
    this.compiling.add(node);
    let result;
    const child = (key = 'noiseProperty') => this.compile(node[key]);
    switch (node.type) {
      case 'SingleNoiseProperty': {
        const raw = this.raw(node.function);
        result = (seed, x, z) => limit(raw(seed, (seed + node.seedOffset) | 0, x, z) * 0.5 + 0.5); break;
      }
      case 'FractalNoiseProperty': {
        const mode = node.fractalFunction.type;
        if (!['FbmFractalFunction', 'OldschoolFractalFunction', 'MinFractalFunction', 'MaxFractalFunction'].includes(mode)) throw new Error(`Unsupported fractal: ${mode}`);
        const raw = this.raw(node.function);
        result = (seed, x, z) => {
          if (mode === 'OldschoolFractalFunction') {
            let sum = 0, amplitude = 1, maxAmplitude = 0, frequency = 1, offset = (seed + node.seedOffset) | 0;
            for (let i = 0; i < node.octaves; i++) { sum += raw((seed - 1) | 0, offset, x * frequency, z * frequency) * amplitude; offset = (offset + 1) | 0; maxAmplitude += amplitude; amplitude *= node.persistence; frequency <<= 1; }
            return (sum / maxAmplitude) * 0.5 + 0.5;
          }
          let offset = (seed + node.seedOffset) | 0, sum = raw(seed, offset, x, z), amplitude = 1;
          for (let i = 1; i < node.octaves; i++) { x *= node.lacunarity; z *= node.lacunarity; amplitude *= node.persistence; offset = (offset + 1) | 0; const value = raw(seed, offset, x, z); sum = mode === 'MinFractalFunction' ? Math.min(sum, value) : mode === 'MaxFractalFunction' ? Math.max(sum,value) : sum + value * amplitude; }
          return limit(sum * 0.5 + 0.5);
        }; break;
      }
      case 'ScaleNoiseProperty': { const c = child(); result = (s, x, z) => c(s, x * node.scaleX, z * node.scaleY); break; }
      case 'InvertNoiseProperty': { const c=child();result=(s,x,z)=>1-c(s,x,z);break; }
      case 'GradientNoiseProperty': {
        if(node.mode!=='MAGNITUDE')throw new Error(`Unsupported gradient mode: ${node.mode}`);
        const c=child('noise');result=(s,x,z)=>{const v=c(s,x,z),dx=c(s,x+node.distance,z)-v,dz=c(s,x,z+node.distance)-v;return limit(Math.sqrt(dx*dx+dz*dz)*node.invNormalize);};break;
      }
      case 'OffsetNoiseProperty': { const c = child(); result = (s, x, z) => c(s, x + node.offsetX, z + node.offsetY); break; }
      case 'NormalizeNoiseProperty': { const c = child(); result = (s, x, z) => limit((c(s, x, z) - node.min) / node.range); break; }
      case 'RotateNoiseProperty': { const c = child('noise'), m = node.rotation.matrix; result = (s,x,z) => c(s,x*m[0]+z*m[2],x*m[6]+z*m[8]); break; }
      case 'CurveNoiseProperty': { const c = child('noise'), curve = node.function; if (curve.type !== 'PowerCurve') throw new Error(`Unsupported curve: ${curve.type}`); result = (s,x,z) => { const v=1-c(s,x,z); return 1-Math.pow(v,curve.a+curve.b*v); }; break; }
      case 'NoiseFormulaProperty': {
        const c=child('property'), formula=FORMULAS[node.formula.type];
        if (!formula) throw new Error(`Unsupported formula: ${node.formula.type}`);
        result = (s,x,z)=>formula(c(s,x,z)); break;
      }
      case 'MinNoiseProperty': case 'MaxNoiseProperty': case 'MultiplyNoiseProperty': {
        const children=node.noiseProperties.map((n)=>this.compile(n));
        result=(s,x,z)=>{
          let value=children[0](s,x,z);
          for(let i=1;i<children.length;i++) {
            if(node.type==='MinNoiseProperty'&&value<0.00001)return 0;
            if(node.type==='MaxNoiseProperty'&&value>0.999999)return 1;
            const v=children[i](s,x,z);value=node.type==='MinNoiseProperty'?Math.min(value,v):node.type==='MaxNoiseProperty'?Math.max(value,v):value*v;
          }
          return value;
        };break;
      }
      case 'DistortedNoiseProperty': { const c = child(), r = this.randomizer(node.randomizer); result = (s, x, z) => { const p = r(s, x, z); return c(s, p[0], p[1]); }; break; }
      case 'SumNoiseProperty': {
        const entries = node.entries.map((entry) => ({ factor: entry.factor, noise: this.compile(entry.noiseProperty) }));
        result = (s, x, z) => { let sum = 0; for (const entry of entries) sum += entry.noise(s, x, z) * entry.factor; return limit(sum); }; break;
      }
      case 'BlendNoiseProperty': {
        const alpha = this.compile(node.alpha), noises = node.noises.map((noise) => this.compile(noise));
        result = (s, x, z) => {
          if (!noises.length) return 0;
          const a = alpha(s, x, z), thresholds = node.thresholds;
          if (a <= thresholds[0]) return noises[0](s, x, z);
          if (a >= thresholds[thresholds.length - 1]) return noises[noises.length - 1](s, x, z);
          for (let i = 1; i < noises.length; i++) if (a <= thresholds[i]) { const t = (a - thresholds[i - 1]) * node.normalize[i]; const lo = noises[i - 1](s, x, z), hi = noises[i](s, x, z); return lo + (hi - lo) * t; }
          return 0;
        }; break;
      }
      default: throw new Error(`Unsupported noise property: ${node.type}`);
    }
    this.compiling.delete(node); this.cache.set(node, result);
    return result;
  }
}

const FORMULAS = {
  NormalFormula: (n)=>n, InvertedFormula:(n)=>1-n, SquaredFormula:(n)=>n*n, InvertedSquaredFormula:(n)=>1-n*n,
  SqrtFormula:Math.sqrt, InvertedSqrtFormula:(n)=>1-Math.sqrt(n), RidgedFormula:(n)=>Math.abs(n-0.5), InvertedRidgedFormula:(n)=>1-Math.abs(n-0.5),
  RidgedSqrtFormula:(n)=>Math.sqrt(Math.abs(n-0.5)), InvertedRidgedSqrtFormula:(n)=>1-Math.sqrt(Math.abs(n-0.5)),
  RidgedFixFormula:(n)=>Math.abs(n*2-1), InvertedRidgedFixFormula:(n)=>1-Math.abs(n*2-1),
  RidgedSqrtFixFormula:(n)=>Math.sqrt(Math.abs(n*2-1)), InvertedRidgedSqrtFixFormula:(n)=>1-Math.sqrt(Math.abs(n*2-1)),
  RidgedSquaredFixFormula:(n)=>(n*2-1)*(n*2-1), InvertedRidgedSquaredFixFormula:(n)=>1-(n*2-1)*(n*2-1),
};
