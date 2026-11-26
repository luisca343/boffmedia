// Numerical subset of Hytale 0.7.2's Math/ProceduralLibrary, reinterpreted for seed sampling.
// Keep Java's signed overflow and even GeneralNoise.fastFloor's negative-integer behavior.
import { rehash32 } from './hash32.mjs';
export const limit = (value) => value < 0 ? 0 : value > 1 ? 1 : value;
export const javaInt = (value) => Number.isNaN(value) ? 0 : Math.max(-2147483648, Math.min(2147483647, Math.trunc(value)));
export const fastFloor = (value) => value >= 0 ? javaInt(value) : (javaInt(value) - 1) | 0;
const GRAD = [[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[-1,0],[0,1],[1,0]];
export function hash2D(seed, x, y) {
  let value = seed ^ Math.imul(1619, x) ^ Math.imul(31337, y);
  value = Math.imul(Math.imul(Math.imul(value, value), value), 60493);
  return (value >> 13) ^ value;
}
function grad(seed, x, y, dx, dy) {
  const vector = GRAD[hash2D(seed, x, y) & 7];
  return dx * vector[0] + dy * vector[1];
}
export function simplex2D(seed, x, y) {
  let t = (x + y) * 0.5;
  const i = fastFloor(x + t), j = fastFloor(y + t);
  t = (i + j) * 0.25;
  const x0 = x - (i - t), y0 = y - (j - t);
  const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
  const contribution = (dx, dy, ix, iy) => {
    let d = 0.5 - dx * dx - dy * dy;
    if (d < 0) return 0;
    d *= d;
    return d * d * grad(seed, ix, iy, dx, dy);
  };
  return 50 * (contribution(x0, y0, i, j) + contribution(x0 - i1 + 0.25, y0 - j1 + 0.25, i + i1, j + j1) + contribution(x0 - 0.5, y0 - 0.5, i + 1, j + 1));
}
const u64 = (value) => BigInt.asUintN(64, value);
const M1 = BigInt('0xbf58476d1ce4e5b9'), M2 = BigInt('0x94d049bb133111eb');
export function hash64(value) {
  value = u64(value);
  value = u64(((value >> BigInt(30)) ^ value) * M1);
  value = u64(((value >> BigInt(27)) ^ value) * M2);
  return u64((value >> BigInt(31)) ^ value);
}
export function hashValues(...values) {
  let result = u64(BigInt(values[0]));
  if (values.length === 1) return hash64(result);
  result = u64(((hash64(result) >> BigInt(30)) ^ result) * M1);
  if (values.length === 2) return u64((hash64(BigInt(values[1])) >> BigInt(31)) ^ result);
  result = u64(((hash64(BigInt(values[1])) >> BigInt(27)) ^ result) * M2);
  if (values.length !== 3) throw new Error('Only one to three hash components are supported');
  return u64((hash64(BigInt(values[2])) >> BigInt(31)) ^ result);
}
// Adjacent terrain columns revisit the same cell coordinates thousands of times.
// Bound this per-worker cache: it is only a speedup, never seed state.
const hashCache = new Map();
export function rehash(...values) {
  const key=values.join(':'),cached=hashCache.get(key);
  if(cached!==undefined)return cached;
  const result=hash64(hashValues(...values));hashCache.set(key,result);
  if(hashCache.size>32768)hashCache.delete(hashCache.keys().next().value);
  return result;
}
export function coordinateRandom(seed, x, z) { return rehash32(seed, x, z) / 4294967295; }
export class FastRandom {
  constructor(seed) { this.state = (BigInt(seed) ^ BigInt('0x5deece66d')) & BigInt('0xffffffffffff'); }
  next(bits) {
    this.state = (this.state * BigInt('0x5deece66d') + BigInt(11)) & BigInt('0xffffffffffff');
    return Number(this.state >> BigInt(48 - bits));
  }
  nextDouble() { return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992; }
  nextFloat() { return this.next(24)/16777216; }
  nextInt(bound) {
    if(!Number.isInteger(bound)||bound<=0)throw new Error('Invalid random bound');
    if((bound&-bound)===bound)return Math.floor(bound*this.next(31)/2147483648);
    let bits,value;do{bits=this.next(31);value=bits%bound;}while(((bits-value+bound-1)|0)<0);return value;
  }
}
export function effectiveSeed(seed) {
  const text = String(seed);
  if (!/^-?\d{1,19}$/.test(text)) throw new Error('Expected a signed 64-bit decimal seed');
  const value = BigInt(text);
  if (value < BigInt('-9223372036854775808') || value > BigInt('9223372036854775807')) throw new Error('Seed exceeds signed 64-bit bounds');
  return { seed: value.toString(), effectiveSeed: Number(BigInt.asIntN(32, value)) };
}
