import { rehash, coordinateRandom, limit } from './math.mjs';

function random2(a, b) { return Number(rehash(a, b) & BigInt('0xffffffff')) / 4294967295; }
export function rangeValue(range, value) {
  if (range.type === 'Constant') return range.result;
  if (range.type === 'Normal') return range.min + range.range * value;
  throw new Error(`Unsupported numeric range: ${range.type}`);
}
export function threshold(node, value, factor) {
  if (node.type === 'DoubleThresholdCondition') return threshold(node.threshold, value, factor);
  if (node.type === 'Multiple') return node.singles.some((single) => threshold(single, value, factor));
  if (node.type !== 'Single') throw new Error(`Unsupported threshold: ${node.type}`);
  return (node.min + (factor === undefined ? 0 : node.halfRange * factor)) <= value && value <= (node.max - (factor === undefined ? 0 : node.halfRange * factor));
}
function squirrel(seed, x, y) {
  let hash = (x + Math.imul(y, 198491317)) | 0;
  hash = (Math.imul(hash, 0xb5297a4d) + seed) | 0; hash ^= hash >> 8;
  hash = (hash + 0xb5297a4d) | 0; hash ^= hash << 8;
  hash = Math.imul(hash, 0xb5297a4d); return hash ^ (hash >> 8);
}
function density(node, hash) {
  if (node.type !== 'DensityCondition') throw new Error(`Unsupported density: ${node.type}`);
  return !node.threshold || threshold(node.threshold, random2(hash, -1694747730)); // signed 0x9afc33ae
}
function jitter(node) {
  if (node.type === 'JitterPointEvaluator') return [node.jitter.jitterX, node.jitter.jitterY];
  if (node.pointEvaluator) return jitter(node.pointEvaluator);
  return [1, 1];
}
function register(buffer, point, distance, second) {
  if (distance < buffer.distance) {
    if (second) { buffer.distance2 = buffer.distance; buffer.x2 = buffer.x; buffer.z2 = buffer.z; buffer.ix2 = buffer.ix; buffer.iz2 = buffer.iz; }
    Object.assign(buffer, point, { distance });
  } else if (second && distance < buffer.distance2) {
    buffer.distance2 = distance; buffer.x2 = point.x; buffer.z2 = point.z; buffer.ix2 = point.ix; buffer.iz2 = point.iz;
  }
}
function distanceFunction(node, dx, dz) {
  switch (node.type) {
    case 'EuclideanPointDistanceFunction': return dx * dx + dz * dz;
    case 'NaturalPointDistanceFunction': return Math.abs(dx) + Math.abs(dz) + dx * dx + dz * dz;
    case 'ManhattanPointDistanceFunction': return Math.abs(dx) + Math.abs(dz);
    case 'MaxPointDistanceFunction': return Math.max(Math.abs(dx), Math.abs(dz));
    default: throw new Error(`Unsupported cell metric: ${node.type}`);
  }
}
function evaluate(node, x, z, point, buffer, second) {
  if (node.type === 'JitterPointEvaluator') return evaluate(node.pointEvaluator, x, z, point, buffer, second);
  if (node.type === 'DensityPointEvaluator') { if (density(node.density, point.hash)) evaluate(node.pointEvaluator, x, z, point, buffer, second); return; }
  if (node.type === 'BorderPointEvaluator') {
    if (point.ix === buffer.ix2 && point.iz === buffer.iz2) return;
    const ax = (point.x + buffer.x2) * 0.5, az = (point.z + buffer.z2) * 0.5;
    const bx = ax - (point.z - buffer.z2), bz = az + (point.x - buffer.x2);
    const dx = bx - ax, dz = bz - az, t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);
    const px = x - (ax + t * dx), pz = z - (az + t * dz), d = px * px + pz * pz;
    if (d < buffer.distance) { if (second) buffer.distance2 = buffer.distance; buffer.distance = d; }
    else if (second && d < buffer.distance2) buffer.distance2 = d;
    return;
  }
  if (node.type !== 'NormalPointEvaluator' && node.type !== 'DistancePointEvaluator') throw new Error(`Unsupported point evaluator: ${node.type}`);
  let d = distanceFunction(node.distanceFunction, point.x - x, point.z - z);
  if (node.type === 'DistancePointEvaluator') {
    if (node.distanceMod.type !== 'DistanceModifier') throw new Error('Unsupported distance modifier');
    d *= rangeValue(node.distanceMod.range, random2(point.hash, 1495661265));
  }
  register(buffer, point, d, second);
}
const HEX_SCALE = (Math.sqrt(3) + 1.5) / 2;
export class CellSampler {
  constructor(compiler, offsets) { this.compiler = compiler; this.offsets = offsets; }
  at(node, seed, x, z, evaluator, second = false) {
    const buffer = { distance: Infinity, distance2: Infinity, hash: 0, ix: 0, iz: 0, x: 0, z: 0, ix2: 0, iz2: 0, x2: 0, z2: 0 };
    let base = node.type === 'BorderDistanceFunction' ? node.distanceFunction : node;
    const hex = base.type === 'HexCellDistanceFunction';
    if (!hex && base.type !== 'GridCellDistanceFunction') throw new Error(`Unsupported cells: ${base.type}`);
    if (hex) { x *= HEX_SCALE; z *= HEX_SCALE; }
    let cx = hex ? Math.floor(Math.sqrt(3) / 3 * x - z / 3 + 0.5) : Math.floor(x);
    let cz = hex ? Math.floor(2 / 3 * z + 0.5) : Math.floor(z);
    const visit = (ix, iz, targetEvaluator, withSecond) => {
      const hash = hex ? squirrel(seed, ix, iz) : Number(BigInt.asIntN(32, rehash(seed, ix, iz)));
      const vector = this.offsets[hash & 255], [jx, jz] = jitter(targetEvaluator);
      let px = ix + (vector.x - (hex ? 0.5 : 0)) * jx, pz = iz + (vector.y - (hex ? 0.5 : 0)) * jz;
      if (hex) { px = Math.sqrt(3) * px + Math.sqrt(3) / 2 * pz; pz *= 1.5; }
      evaluate(targetEvaluator, x, z, { hash, ix, iz, x: px, z: pz }, buffer, withSecond);
    };
    const neighborhood = (targetEvaluator, withSecond) => {
      for (let iz = cz - 1; iz <= cz + 1; iz++) for (let ix = cx - 1; ix <= cx + 1; ix++) visit(ix, iz, targetEvaluator, withSecond);
      if (hex && withSecond) {
        const [jx, jz] = jitter(targetEvaluator);
        if (jx > 0.5) for (const [dx,dz] of [[-2,-1],[-2,0],[-2,1],[2,0],[2,-1],[2,1]]) visit(cx+dx,cz+dz,targetEvaluator,true);
        if (jz > 0.5) for (const [dx,dz] of [[-1,-2],[0,-2],[1,-2],[-1,2],[0,2],[1,2]]) visit(cx+dx,cz+dz,targetEvaluator,true);
      }
      if (hex) { buffer.distance /= 3; if (withSecond) buffer.distance2 /= 3; }
    };
    if (node.type === 'BorderDistanceFunction') {
      neighborhood(node.cellEvaluator, false);
      if (!density(node.density, buffer.hash)) { buffer.distance = 0; return buffer; }
      cx = buffer.ix; cz = buffer.iz; buffer.ix2 = cx; buffer.iz2 = cz; buffer.x2 = buffer.x; buffer.z2 = buffer.z;
      buffer.distance = buffer.distance2 = Infinity;
      const [jx,jz] = jitter(node.borderEvaluator), dx = jx > 0.5 ? 2 : 1, dz = jz > 0.5 ? 2 : 1;
      for (let iz=cz-dz; iz<=cz+dz; iz++) for(let ix=cx-dx;ix<=cx+dx;ix++) visit(ix,iz,node.borderEvaluator,true);
    } else neighborhood(evaluator, second);
    if (hex) { buffer.x /= HEX_SCALE; buffer.z /= HEX_SCALE; }
    return buffer;
  }
  pointGenerator(node) {
    switch (node.type) {
      case 'DistortedPointGenerator': { const child = this.pointGenerator(node.pointGenerator), warp = this.compiler.randomizer(node.coordinateRandomizer); return (seed,x,z) => { const p=warp(seed,x,z);return child(seed,p[0],p[1]); }; }
      case 'ScaledPointGenerator': { const child=this.pointGenerator(node.pointGenerator);return(seed,x,z)=>{const p=child(seed,x*node.scale,z*node.scale);p.x/=node.scale;p.z/=node.scale;p.distance=Math.sqrt(p.distance)/node.scale;return p;}; }
      case 'SeedResourcePointGenerator': case 'PointGenerator': return(seed,x,z)=>this.at(node.cellDistanceFunction,(seed+node.seedOffset)|0,x,z,node.pointEvaluator);
      default: throw new Error(`Unsupported point generator: ${node.type}`);
    }
  }
  raw(node) {
    if (node.type === 'LoadedDistanceNoise') return(_seed,offset,x,z)=>{
      const p=this.at(node.cellDistanceFunction,offset,x,z,node.pointEvaluator,true), a=Math.sqrt(p.distance), b=Math.sqrt(p.distance2);
      const t=node.distance2Function.type;
      const value=t==='SubDistance2Function'?b-a:t==='DivDistance2Function'?a/b:t==='MinDistance2Function'?a:NaN;
      if(Number.isNaN(value)&&!['SubDistance2Function','DivDistance2Function','MinDistance2Function'].includes(t))throw new Error(`Unsupported distance pair: ${t}`);
      return limit(value)*2-1;
    };
    if(node.type === 'LoadedCellNoise') {
      const lookup = node.noiseLookup ? this.compiler.compile(node.noiseLookup) : null;
      return(seed,offset,x,z)=>{
        const p=this.at(node.distanceFunction,offset,x,z,node.pointEvaluator);
        switch(node.cellFunction.type) {
          case 'DistanceCellFunction':return limit(Math.sqrt(p.distance))*2-1;
          case 'CellValueCellFunction':return limit(coordinateRandom(offset,p.ix,p.iz))*2-1;
          case 'NoiseLookupCellFunction':if(!lookup)throw new Error('Missing cell noise lookup');return limit(lookup(seed,p.x,p.z))*2-1;
          default:throw new Error(`Unsupported cell output: ${node.cellFunction.type}`);
        }
      };
    }
    throw new Error(`Unsupported cellular noise: ${node.type}`);
  }
}
