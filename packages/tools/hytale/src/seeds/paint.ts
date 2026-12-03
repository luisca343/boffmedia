import type { HytaleTileDto } from '@boffmedia/shared';
export interface PaintOptions { mode: 'biome' | 'zone' | 'terrain'; shade: boolean; highlight: string; trees?: boolean; }
type PaintTile = Omit<HytaleTileDto, 'biome' | 'surfaceY' | 'fluid'> & { biome: ArrayLike<number>; surfaceY: ArrayLike<number>; fluid: ArrayLike<number>; groundColor?: ArrayLike<number>; fluidColor?: ArrayLike<number>; fluidDepth?: ArrayLike<number>; fluidOpaque?: ArrayLike<number>; treeY?: ArrayLike<number>; treeColor?: ArrayLike<number>; };

function zoneColor(zone: string): number {
  let hash = 0;
  for (const character of zone) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return 0x505050 | (hash & 0xAFAFAF);
}

/** Hytale ImageBuilder's eight-neighbour relief and sunlight, at each output pixel. */
function relief(tile: PaintTile, heights: ArrayLike<number>, i: number, stride: number, u: number, v: number): number {
  const h=heights[i], n=heights[i-stride], s=heights[i+stride], w=heights[i-1], e=heights[i+1];
  const nw=heights[i-stride-1], ne=heights[i-stride+1], sw=heights[i+stride-1], se=heights[i+stride+1];
  const ud=(u+v)/2,vd=(1-u+v)/2;
  const dx=(2*((h-w)*(1-u)+(e-h)*u)+(h-nw)*(1-ud)+(se-h)*ud)/tile.step;
  const dz=(2*((h-n)*(1-v)+(s-h)*v)+(h-ne)*(1-vd)+(sw-h)*vd)/tile.step;
  const lambert=Math.max(0,(-.2*dx+2.4+.5*dz)/Math.sqrt((dx*dx+9+dz*dz)*.93));
  return .4+.6*lambert;
}

/** Rows increase in world Z and screen Y. Larger outputs retain crisp materials with smooth relief. */
export function paintSamples(tile: PaintTile, options: PaintOptions, outputSize=tile.samples): Uint8ClampedArray<ArrayBuffer> {
  const pixels=new Uint8ClampedArray(outputSize*outputSize*4),stride=tile.samples+2,ratio=tile.samples/outputSize;
  const trees=options.mode==='terrain'&&options.trees!==false&&tile.treeY&&tile.treeColor;
  const heights=trees?Int32Array.from(tile.surfaceY,(height,i)=>Math.max(height,tile.treeY![i])):tile.surfaceY;
  for(let py=0;py<outputSize;py++)for(let px=0;px<outputSize;px++){
    const sx=(px+.5)*ratio,sz=(py+.5)*ratio,col=Math.min(tile.samples-1,Math.floor(sx)),row=Math.min(tile.samples-1,Math.floor(sz));
    const i=(row+1)*stride+col+1,biome=tile.palette[tile.biome[i]];
    let color=options.mode==='zone'?zoneColor(biome.zone):options.mode==='terrain'?(tile.groundColor?.[i]??biome.color):biome.color;
    const tree=trees&&tile.treeY![i]>=tile.surfaceY[i];
    if(tree)color=tile.treeColor![i];
    const light=options.shade?relief(tile,heights,i,stride,sx-col,sz-row):1;
    let r=((color>>>16)&255)*light,g=((color>>>8)&255)*light,b=(color&255)*light;
    const fluidDepth=(tile.fluidDepth?.[i]??0)-(tree?heights[i]-tile.surfaceY[i]:0);
    if(tile.fluid[i]&&(!tree||fluidDepth>0)){
      color=options.mode==='terrain'?(tile.fluidColor?.[i]??(tile.fluid[i]===2?0xD75B25:0x346D9D)):(tile.fluid[i]===2?0xD75B25:0x346D9D);
      const fr=(color>>>16)&255,fg=(color>>>8)&255,fb=color&255;
      if(options.mode==='terrain'&&tile.fluidDepth){
        const depth=fluidDepth;
        if(!(tile.fluidOpaque?.[i]??(tile.fluid[i]===2?1:0))){const blend=1/(depth+1);r=fr+(r-fr)*blend;g=fg+(g-fg)*blend;b=fb+(b-fb)*blend;}
        else{const shade=Math.max(.75,1-depth*.02);r=fr*shade;g=fg*shade;b=fb*shade;}
      }else{r=fr*light;g=fg*light;b=fb*light;}
    }
    const highlight=options.highlight&&biome.id!==options.highlight ? .23 : 1,offset=(py*outputSize+px)*4;
    pixels[offset]=r*highlight;pixels[offset+1]=g*highlight;pixels[offset+2]=b*highlight;pixels[offset+3]=255;
  }
  return pixels;
}
