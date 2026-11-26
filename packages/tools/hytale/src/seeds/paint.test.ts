import { expect, it } from 'vitest';
import type { HytaleTileDto } from '@boffmedia/shared';
import { paintSamples } from './paint';

it('paints north-up data and distinguishes lava from water without changing the source', () => {
  const tile: HytaleTileDto = { schema: 1, engine: 'test', x0: 0, z0: 0, samples: 2, step: 1, palette: [{ id: 'a', name: 'A', zone: 'Z', color: 0xff0000 }, { id: 'b', name: 'B', zone: 'Z', color: 0x00ff00 }], biome: Array(16).fill(0), surfaceY: Array(16).fill(100), fluid: Array(16).fill(0) };
  tile.biome[9] = 1;
  tile.fluid[10] = 2;
  tile.fluid[6] = 1;
  const before = structuredClone(tile);
  const pixels = paintSamples(tile, { mode: 'biome', shade: false, highlight: '' });
  expect([...pixels.slice(0, 4)]).toEqual([255, 0, 0, 255]);
  expect([...pixels.slice(4, 8)]).toEqual([52, 109, 157, 255]);
  expect([...pixels.slice(8, 12)]).toEqual([0, 255, 0, 255]);
  expect([...pixels.slice(12, 16)]).toEqual([215, 91, 37, 255]);
  expect(tile).toEqual(before);
});

it('renders ground-material colours and depth-blended water in the terrain view',()=>{
  const tile={schema:1,engine:'test',x0:0,z0:0,samples:1,step:1,palette:[{id:'grass',name:'Grass',zone:'Z',color:0xff0000}],biome:new Uint16Array(9),surfaceY:new Int32Array(9).fill(100),fluid:new Uint8Array(9),groundColor:new Uint32Array(9).fill(0x808080),fluidColor:new Uint32Array(9).fill(0x204080),fluidDepth:new Uint16Array(9).fill(3),fluidOpaque:new Uint8Array(9)};
  expect([...paintSamples(tile,{mode:'terrain',shade:false,highlight:''})]).toEqual([128,128,128,255]);
  tile.fluid[4]=1;
  expect([...paintSamples(tile,{mode:'terrain',shade:false,highlight:''})]).toEqual([56,80,128,255]);
  tile.fluidOpaque[4]=1;
  expect([...paintSamples(tile,{mode:'terrain',shade:false,highlight:''})]).toEqual([30,60,120,255]);
  expect(paintSamples(tile,{mode:'terrain',shade:true,highlight:''},128)).toHaveLength(128*128*4);
});

it('shades visible canopies above water and can hide them without changing terrain data',()=>{
  const tile={schema:1,engine:'trees',x0:0,z0:0,samples:1,step:1,palette:[{id:'grass',name:'Grass',zone:'Z',color:0xff0000}],biome:new Uint16Array(9),surfaceY:new Int32Array(9).fill(100),fluid:new Uint8Array(9).fill(1),groundColor:new Uint32Array(9).fill(0x808080),fluidColor:new Uint32Array(9).fill(0x204080),fluidDepth:new Uint16Array(9).fill(3),treeY:new Int32Array(9).fill(110),treeColor:new Uint32Array(9).fill(0x407020)};
  expect([...paintSamples(tile,{mode:'terrain',shade:false,highlight:''})]).toEqual([64,112,32,255]);
  expect([...paintSamples(tile,{mode:'terrain',shade:false,highlight:'',trees:false})]).toEqual([56,80,128,255]);
  expect(tile.surfaceY[4]).toBe(100);expect(tile.treeY[4]).toBe(110);
});
