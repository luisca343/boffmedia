import {expect,it} from 'vitest';
// @ts-expect-error Plain internal numerical module, tested directly.
import {rehash32} from './hash32.mjs';
// @ts-expect-error BigInt reference implementation.
import {hash64,hashValues} from './math.mjs';
it('preserves Hytale 64-bit rehash low bits across signed boundaries and cache collisions',()=>{
 let state=123456789;
 const next=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state|0;};
 const edge=[0,1,-1,-2147483648,2147483647,-65536,65535];
 for(let i=0;i<20000;i++){
  const a=i<edge.length?edge[i]:next(),b=next(),c=next();
  for(const values of [[a,b],[a,b,c]])expect(rehash32(...values)).toBe(Number(hash64(hashValues(...values))&BigInt('0xffffffff')));
 }
});
