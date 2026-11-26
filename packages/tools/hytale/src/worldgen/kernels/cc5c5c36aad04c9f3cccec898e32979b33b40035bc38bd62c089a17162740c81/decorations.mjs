import { FastRandom, coordinateRandom, hashValues } from './math.mjs';
import { rehash32 } from './hash32.mjs';
import { rangeValue, threshold } from './cells.mjs';

const rotate=(x,z,r)=>r===1?[z,-x]:r===2?[-x,-z]:r===3?[-z,x]:[x,z];
const rotation=r=>Number(r?.split('_')[1]||0)/90;
function squirrel(seed,x,z){let h=(x+Math.imul(z,198491317))|0;h=(Math.imul(h,0xb5297a4d)+seed)|0;h^=h>>8;h=(h+0xb5297a4d)|0;h^=h<<8;h=Math.imul(h,0xb5297a4d);return h^(h>>8);}
function choose(map,random) {
  if(map.entries.length===1)return map.entries[0].value;
  let value=Math.min(random.nextDouble(),.99999)*map.entries.reduce((s,e)=>s+e.weight,0);
  for(const entry of map.entries)if((value-=entry.weight)<=1-.99999)return entry.value;
  return null;
}
function jitters(evaluator){return evaluator.jitter?[evaluator.jitter.jitterX,evaluator.jitter.jitterY]:evaluator.pointEvaluator?jitters(evaluator.pointEvaluator):[1,1];}
function activePoint(evaluator,hash) {
  if(evaluator.type==='JitterPointEvaluator')return activePoint(evaluator.pointEvaluator,hash);
  if(evaluator.type==='DensityPointEvaluator')return (!evaluator.density.threshold||threshold(evaluator.density.threshold,rehash32(hash,-1694747730)/4294967295))&&activePoint(evaluator.pointEvaluator,hash);
  if(['NormalPointEvaluator','DistancePointEvaluator'].includes(evaluator.type))return true;
  throw new Error(`Unsupported decoration point evaluator: ${evaluator.type}`);
}

/** V1's prefab placement subset. Keeps biome IDs and original entry ordinals. */
export class TreeSampler {
  constructor(evaluator){
    this.evaluator=evaluator;this.roots=evaluator.climate.roots;this.models=new WeakMap();
    this.biomes=[...new Set(this.roots.zones.flatMap(z=>[...z.pattern.tileBiomes.entries.map(e=>e.value),...z.pattern.customBiomes]))].filter(b=>b.treeEntries?.length).sort((a,b)=>a.biomeId-b.biomeId);
    this.maxExtent=Math.max(0,...this.roots.zones.map(z=>z.pattern.extents));
    this.zones=new Map(this.roots.zones.map(z=>[z.name,z]));
  }
  heightCondition(node,s,x,z,y,random){
    if(node.type==='DefaultCoordinateRndCondition')return node.result;
    if(node.type!=='HeightCondition')throw new Error(`Unsupported decoration height condition: ${node.type}`);
    const model=this.evaluator.heightModel(node.interpreter),t=model.threshold(s,x,z,y);
    return t>0&&(t>=1||t>random.nextDouble());
  }
  parent(node,block,fluid){
    if(node.type==='ConstantBlockFluidCondition')return node.result;
    if(node.type==='HashSetBlockFluidCondition')return node.set.includes(block*4294967296+(fluid>>>0));
    throw new Error(`Unsupported decoration parent condition: ${node.type}`);
  }
  model(entry){
    let model=this.models.get(entry);if(model)return model;
    const p=entry.prefabPatternGenerator;
    if(p.onWater||p.fitHeightmap||p.submerge||p.baseChecks.length||p.exclusionRadius||p.category.priority!==-2147483648)throw new Error('Unverified tree placement configuration');
    model={test:this.evaluator.surface.condition(p.mapCondition)};this.models.set(entry,model);return model;
  }
  *points(generator,seed,x0,z0,x1,z1){
    if(generator.type!=='ScaledPointGenerator')throw new Error(`Unsupported decoration grid: ${generator.type}`);
    const g=generator.pointGenerator,scale=generator.scale;
    const [jx,jz]=jitters(g.pointEvaluator),s=(seed+g.seedOffset)|0;
    if(g.cellDistanceFunction.type==='HexCellDistanceFunction'){
      const factor=(Math.sqrt(3)+1.5)/2,ax=x0*scale*factor,az=z0*scale*factor,bx=x1*scale*factor,bz=z1*scale*factor;
      const ix0=Math.floor(Math.sqrt(3)/3*ax-az/3+.5)-1,iz0=Math.floor(2/3*az+.5)-1,ix1=Math.floor(Math.sqrt(3)/3*bx-bz/3+.5)+1,iz1=Math.floor(2/3*bz+.5)+1;
      const height=iz1-iz0,width=ix1-ix0+(height>>1);
      for(let dz=0;dz<=height;dz++)for(let dx=0;dx<=width;dx++){
        const ix=ix0-(dz>>1)+dx,iz=iz0+dz,hash=squirrel(s,ix,iz),v=this.roots.cell2d[hash&255],px=ix+(v.x-.5)*jx,pz=iz+(v.y-.5)*jz,hx=Math.sqrt(3)*px+Math.sqrt(3)/2*pz,hz=1.5*pz;
        if(hx<ax||hx>bx||hz<az||hz>bz||!activePoint(g.pointEvaluator,hash))continue;
        yield[hx/factor/scale,hz/factor/scale];
      }
      return;
    }
    if(g.cellDistanceFunction.type!=='GridCellDistanceFunction')throw new Error('Unverified decoration cell layout');
    // Native Grid.collect enumerates inclusive cells; it does not clip jittered points to bounds.
    for(let iz=Math.floor(z0*scale);iz<=Math.floor(z1*scale);iz++)for(let ix=Math.floor(x0*scale);ix<=Math.floor(x1*scale);ix++){
      const hash=rehash32(s,ix,iz)|0;if(!activePoint(g.pointEvaluator,hash))continue;
      const v=this.roots.cell2d[hash&255];yield[(ix+v.x*jx)/scale,(iz+v.y*jz)/scale];
    }
  }
  collectedBiomes(world,cx,cz){
    const found=new Set(),x0=cx*32-5,z0=cz*32-5,x1=cx*32+36,z1=cz*32+36;
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)found.add(world.column(x,z).biome);
    for(let z=z0-this.maxExtent;z<=z1+this.maxExtent;z+=8)for(let x=x0-this.maxExtent;x<=x1+this.maxExtent;x+=8){
      if(x>=x0&&x<=x1&&z>=z0&&z<=z1)continue;
      const climate=world.climate.sample(x,z),zone=this.zones.get(climate.zone),extent=zone.pattern.extents;
      if(x<x0-extent||x>x1+extent||z<z0-extent||z>z1+extent)continue;
      const parent=this.evaluator.biomes.parent(world.climate,climate);found.add(parent);
      for(const custom of zone.pattern.customBiomes)if(custom.customBiomeGenerator.biomeMask.set.includes(parent.biomeId))found.add(custom);
    }
    return this.biomes.filter(b=>found.has(b));
  }
  candidates(world,cx,cz){
    const s=world.effectiveSeed,positions=[];
    for(const biome of this.collectedBiomes(world,cx,cz))for(const item of biome.treeEntries){
      const entry=item.entry,p=entry.prefabPatternGenerator,model=this.model(entry),prefabSeed=hashValues(s,biome.biomeId,item.index),extent=entry.extend;
      for(const [px,pz]of this.points(p.gridGenerator,s,cx*32-extent,cz*32-extent,cx*32+31+extent,cz*32+31+extent)){
        const x=Math.floor(px),z=Math.floor(pz),random=new FastRandom(BigInt.asIntN(64,hashValues(prefabSeed,x,z)*BigInt(0x5feb8caf)));
        if(!model.test(s,x,z)||world.column(x,z).biome!==biome)continue;
        const asset=choose(entry.prefabs,random);if(!asset)continue;
        const rotations=p.rotations||['ROTATION_0','ROTATION_90','ROTATION_180','ROTATION_270'],r=rotation(rotations[random.nextInt(rotations.length)]);
        let y=world.height(x,z,false,p.deepSearch?p.heightThresholdInterpreter:null);
        if(p.displacement.type==='ConstantCoordinateDoubleSupplier')y+=Math.floor(p.displacement.value);
        else if(p.displacement.type==='RandomCoordinateDoubleSupplier')y+=Math.floor(rangeValue(p.displacement.range,coordinateRandom((s+p.seedOffset)|0,x,z)));
        else throw new Error(`Unsupported decoration displacement: ${p.displacement.type}`);
        if(!this.heightCondition(p.heightCondition,s,x,z,y,random))continue;
        let groundCover=null;
        // Preserve the runtime's cover RNG consumption even for constant parent conditions.
        for(const cover of biome.coverContainer.entries){
          if(y<320&&random.nextDouble()<cover.coverDensity&&this.evaluator.surface.condition(cover.mapCondition)(s,x,z)&&this.heightCondition(cover.heightCondition,s,x,z,y,random)){
            const part=choose(cover.entries,random);if(part&&part.offset===-1){groundCover=part.entry;break;}
          }
        }
        if(groundCover&&(groundCover.blockId||groundCover.fluidId)&&!this.parent(p.parentCondition,groundCover.blockId,groundCover.fluidId))continue;
        const block=this.evaluator.surface.model(biome).block(s,x,z);
        if(!this.parent(p.parentCondition,block,0)||!asset.tree)continue;
        const b=asset.bounds,[ax,az]=rotate(b[0],b[2],r),[bx,bz]=rotate(b[3],b[5],r);
        if(x+Math.max(ax,bx)<cx*32||x+Math.min(ax,bx)>cx*32+31||z+Math.max(az,bz)<cz*32||z+Math.min(az,bz)>cz*32+31)continue;
        positions.push({x,y,z,rotation:rotations.find(v=>rotation(v)===r)||`ROTATION_${r*90}`,path:asset.path,asset,pattern:p});
      }
    }
    return positions;
  }
  replaces(node,current,next){
    if(node.always!==undefined)return node.always;
    const mask=node.specificMasks.entries[String(next*4294967296)]||node.defaultMask;
    for(const entry of mask.entries)if(entry.any||entry.blocks.entrySet.includes(current*4294967296))return entry.replace;
    return mask.matchEmpty; // current fluid is empty in the canopy projection.
  }
  project(world,cx,cz,positions=this.candidates(world,cx,cz)){
    const heights=new Int32Array(1024).fill(-1),blocks=new Uint32Array(1024),voxels=new Uint16Array(320*1024),opaque=this.roots.treeOpacity;
    const paint=(asset,x,y,z,r,pattern,childRandom,depth)=>{
      if(depth>10)throw new Error('Tree prefab recursion exceeds native limit');
      if(!asset.columns)throw new Error(`Missing tree canopy: ${asset.path}`);
      for(const [px,pz,_py,_block,chances,data] of asset.columns){
        if(chances.length)throw new Error('Tree block probabilities need independent native validation');
        const [dx,dz]=rotate(px,pz,r),lx=x+dx-cx*32,lz=z+dz-cz*32;
        if(lx<0||lx>31||lz<0||lz>31)continue;
        const i=lz*32+lx;
        for(let j=0;j<data.length;j+=2){
          const by=y+data[j],block=data[j+1];if(by<0||by>=320)continue;
          const v=i*320+by;
          if(!this.replaces(pattern.prefabPlacementConfiguration,voxels[v],block))continue;
          voxels[v]=block;
        }
      }
      for(const child of asset.children){
        if(child.fitHeightmap)throw new Error('Unverified child tree height fitting');
        const [dx,dz]=rotate(child.x,child.z,r),bx=x+dx,bz=z+dz,by=y+child.y;
        if(bx>=cx*32&&bx<cx*32+32&&bz>=cz*32&&bz<cz*32+32&&by>=0&&by<320)voxels[((bz-cz*32)*32+bx-cx*32)*320+by]=0;
        if(child.inheritHeightCondition&&!this.heightCondition(pattern.heightCondition,world.effectiveSeed,bx,bz,by,childRandom))continue;
        const choices=child.prefabs,weights=child.weights.entries;
        if(!choices.length)continue;
        let next;
        if(Object.keys(weights).length){
          const values=choices.map(a=>weights[a.name]??child.defaultWeight),sum=values.reduce((a,b)=>a+b,0);let value=Math.min(childRandom.nextDouble(),.99999)*sum;
          for(let i=0;i<choices.length;i++)if((value-=values[i])<=0){next=choices[i];break;}
        }
        if(!next)next=choices[childRandom.nextInt(choices.length)];
        paint(next,bx,by,bz,(r+rotation(child.rotation))%4,pattern,childRandom,depth+1);
      }
    };
    for(const p of positions){
      const externalSeed=BigInt.asIntN(64,hashValues(p.x,p.z)*BigInt(0xc0e394ca|0));
      paint(p.asset,p.x,p.y,p.z,rotation(p.rotation),p.pattern,new FastRandom(externalSeed),0);
    }
    for(let i=0;i<1024;i++)for(let y=319;y>=0;y--){const block=voxels[i*320+y];if(opaque[String(block)]){heights[i]=y;blocks[i]=block;break;}}
    return{heights,blocks,positions};
  }
}
