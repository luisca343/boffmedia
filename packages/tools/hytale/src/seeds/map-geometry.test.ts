import {expect,it} from 'vitest';
import {tileGeometry,sampleIndex} from './map-geometry';
import {paintSamples} from './paint';

it('places raster pixels at their world coordinates across positive and negative Z tiles',()=>{
 for(const tileY of [-2,-1,0,1]){
  const geometry=tileGeometry(0,tileY,0,true);
  const n=geometry.samples,side=n+2;
  const tile={schema:1,engine:'test',...geometry,x0:0,z0:tileY*geometry.extent,palette:[{id:'north',name:'N',zone:'Z',color:0xff0000},{id:'south',name:'S',zone:'Z',color:0x0000ff}],biome:new Uint16Array(side*side),surfaceY:new Int32Array(side*side),fluid:new Uint8Array(side*side)};
  for(let row=1;row<=n;row++)for(let col=1;col<=n;col++)tile.biome[row*side+col]=row>n/2?1:0;
  const pixels=paintSamples(tile,{mode:'biome',shade:false,highlight:''});
  for(const [screenRow,color] of [[0,[255,0,0,255]],[n-1,[0,0,255,255]]] as const){
   const worldZ=tile.z0+screenRow*tile.step;
   // Leaflet's Simple transform applied to latitude=-worldZ gives screenY=worldZ.
   expect(Math.floor(worldZ/geometry.extent)).toBe(tileY);
   expect([...pixels.slice(screenRow*n*4,screenRow*n*4+4)]).toEqual(color);
   expect(tile.palette[tile.biome[sampleIndex(0,worldZ,tile)]].color).toBe(screenRow===0?0xff0000:0x0000ff);
  }
 }
});
it('keeps the same world extent between quick previews and 4x denser detail grids',()=>{
 for(let zoom=-7;zoom<=2;zoom++){
  const preview=tileGeometry(-1,-1,zoom,true),detail=tileGeometry(-1,-1,zoom);
  expect(preview.samples*preview.step).toBe(detail.samples*detail.step);
  expect(Number.isInteger(detail.step)).toBe(true);
  expect(detail.step).toBeGreaterThanOrEqual(1);
 }
});
