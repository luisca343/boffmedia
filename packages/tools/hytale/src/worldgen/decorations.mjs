import { FastRandom, coordinateRandom, hashValues } from './math.mjs';
import { rehash32 } from './hash32.mjs';
import { rangeValue, threshold } from './cells.mjs';

const rotate=(x,z,r)=>r===1?[z,-x]:r===2?[-x,-z]:r===3?[-z,x]:[x,z];
const rotation=r=>Number(r?.split('_')[1]||0)/90;
const coordinateKey=(x,z)=>(x+2097152)*4194304+z+2097152;
class BoundedCache extends Map {
  constructor(capacity){super();this.capacity=capacity;this.order=new Array(capacity);this.cursor=0;}
  set(key,value){if(!this.has(key)){if(this.size===this.capacity)this.delete(this.order[this.cursor]);this.order[this.cursor]=key;this.cursor=(this.cursor+1)%this.capacity;}return super.set(key,value);}
}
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
    this.worlds=new WeakMap();this.coverTests=new WeakMap();this.masks=new WeakMap();
    this.voxels=new Uint16Array(320*1024);this.opacity=new Uint8Array(65536);
    for(const [block,opaque]of Object.entries(this.roots.treeOpacity||{}))this.opacity[Number(block)]=opaque?1:0;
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
  state(world){
    let state=this.worlds.get(world);
    if(!state){state={coarse:new BoundedCache(32768),candidates:new BoundedCache(65536),seeds:new WeakMap(),entries:new WeakMap(),nextEntry:0};this.worlds.set(world,state);}
    return state;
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
  collectedBiomes(world,cx,cz){return drain(this.collectedBiomesSteps(world,cx,cz));}
  *collectedBiomesSteps(world,cx,cz){
    const found=new Set(),state=this.state(world),x0=cx*32-5,z0=cz*32-5,x1=cx*32+36,z1=cz*32+36;
    for(let x=x0;x<=x1;x++){for(let z=z0;z<=z1;z++)found.add(world.column(x,z).biome);yield;}
    for(let z=z0-this.maxExtent;z<=z1+this.maxExtent;z+=8)for(let x=x0-this.maxExtent;x<=x1+this.maxExtent;x+=8){
      if(x>=x0&&x<=x1&&z>=z0&&z<=z1)continue;
      const key=coordinateKey(x,z);let coarse=state.coarse.get(key);
      if(!coarse){const climate=world.climate.sample(x,z),zone=this.zones.get(climate.zone),parent=this.evaluator.biomes.parent(world.climate,climate);coarse={zone,parent,custom:zone.pattern.customBiomes.filter(custom=>custom.customBiomeGenerator.biomeMask.set.includes(parent.biomeId))};state.coarse.set(key,coarse);}
      const {zone,parent,custom}=coarse,extent=zone.pattern.extents;
      if(x<x0-extent||x>x1+extent||z<z0-extent||z>z1+extent)continue;
      found.add(parent);for(const biome of custom)found.add(biome);yield;
    }
    return this.biomes.filter(b=>found.has(b));
  }
  candidates(world,cx,cz){return drain(this.candidatesSteps(world,cx,cz));}
  *candidatesSteps(world,cx,cz){
    const s=world.effectiveSeed,positions=[],state=this.state(world);
    for(const biome of (yield* this.collectedBiomesSteps(world,cx,cz)))for(const item of biome.treeEntries){
      const entry=item.entry,p=entry.prefabPatternGenerator,model=this.model(entry),extent=entry.extend;
      let ordinal=state.entries.get(item);if(ordinal===undefined){ordinal=state.nextEntry++;state.entries.set(item,ordinal);}
      let prefabSeed=state.seeds.get(item);if(prefabSeed===undefined){prefabSeed=hashValues(s,biome.biomeId,item.index);state.seeds.set(item,prefabSeed);}
      for(const [px,pz]of this.points(p.gridGenerator,s,cx*32-extent,cz*32-extent,cx*32+31+extent,cz*32+31+extent)){
        yield;
        const x=Math.floor(px),z=Math.floor(pz),key=`${ordinal}:${x}:${z}`;
        let position=state.candidates.get(key);
        if(position===undefined){position=this.candidate(world,biome,p,entry,model,prefabSeed,x,z);state.candidates.set(key,position);}
        if(!position)continue;
        const b=position.bounds;
        if(x+b[1]<cx*32||x+b[0]>cx*32+31||z+b[3]<cz*32||z+b[2]>cz*32+31)continue;
        positions.push(position);
      }
    }
    return positions;
  }
  candidate(world,biome,p,entry,model,prefabSeed,x,z){
        const s=world.effectiveSeed;
        // Each point owns its RNG. Rejecting an unrelated biome or non-tree
        // variant early cannot change any later point's random sequence.
        if(!model.test(s,x,z)||world.column(x,z).biome!==biome)return null;
        const random=new FastRandom(BigInt.asIntN(64,hashValues(prefabSeed,x,z)*BigInt(0x5feb8caf)));
        const asset=choose(entry.prefabs,random);if(!asset?.tree)return null;
        const rotations=p.rotations||['ROTATION_0','ROTATION_90','ROTATION_180','ROTATION_270'],r=rotation(rotations[random.nextInt(rotations.length)]);
        let y=world.height(x,z,false,p.deepSearch?p.heightThresholdInterpreter:null);
        if(p.displacement.type==='ConstantCoordinateDoubleSupplier')y+=Math.floor(p.displacement.value);
        else if(p.displacement.type==='RandomCoordinateDoubleSupplier')y+=Math.floor(rangeValue(p.displacement.range,coordinateRandom((s+p.seedOffset)|0,x,z)));
        else throw new Error(`Unsupported decoration displacement: ${p.displacement.type}`);
        if(!this.heightCondition(p.heightCondition,s,x,z,y,random))return null;
        let groundCover=null;
        // Preserve the runtime's cover RNG consumption even for constant parent conditions.
        for(const cover of biome.coverContainer.entries){
          let test=this.coverTests.get(cover);if(!test){test=this.evaluator.surface.condition(cover.mapCondition);this.coverTests.set(cover,test);}
          if(y<320&&random.nextDouble()<cover.coverDensity&&test(s,x,z)&&this.heightCondition(cover.heightCondition,s,x,z,y,random)){
            const part=choose(cover.entries,random);if(part&&part.offset===-1){groundCover=part.entry;break;}
          }
        }
        if(groundCover&&(groundCover.blockId||groundCover.fluidId)&&!this.parent(p.parentCondition,groundCover.blockId,groundCover.fluidId))return null;
        const block=this.evaluator.surface.model(biome).block(s,x,z);
        if(!this.parent(p.parentCondition,block,0))return null;
        const b=asset.bounds,[ax,az]=rotate(b[0],b[2],r),[bx,bz]=rotate(b[3],b[5],r);
        return {x,y,z,rotation:rotations.find(v=>rotation(v)===r)||`ROTATION_${r*90}`,path:asset.path,asset,pattern:p,bounds:[Math.min(ax,bx),Math.max(ax,bx),Math.min(az,bz),Math.max(az,bz)]};
  }
  replaces(node,current,next){
    if(node.always!==undefined)return node.always;
    let masks=this.masks.get(node);if(!masks){masks=new Map();this.masks.set(node,masks);}
    let test=masks.get(next);
    if(!test){const mask=node.specificMasks.entries[String(next*4294967296)]||node.defaultMask,entries=mask.entries.map(e=>({any:e.any,blocks:new Set(e.blocks?.entrySet||[]),replace:e.replace}));test=block=>{for(const entry of entries)if(entry.any||entry.blocks.has(block*4294967296))return entry.replace;return mask.matchEmpty;};masks.set(next,test);}
    return test(current); // Current fluid is empty in the canopy projection.
  }
  project(world,cx,cz,positions){return drain(this.projectSteps(world,cx,cz,positions));}
  *projectSteps(world,cx,cz,positions){
    if(!positions)positions=yield* this.candidatesSteps(world,cx,cz);
    const heights=new Int32Array(1024).fill(-1),blocks=new Uint32Array(1024);
    if(!positions.length)return{heights,blocks,positions};
    const voxels=this.voxels,opaque=this.opacity,tops=new Int16Array(1024).fill(-1);voxels.fill(0);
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
          voxels[v]=block;if(by>tops[i])tops[i]=by;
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
      paint(p.asset,p.x,p.y,p.z,rotation(p.rotation),p.pattern,new FastRandom(externalSeed),0);yield;
    }
    for(let i=0;i<1024;i++)for(let y=tops[i];y>=0;y--){const block=voxels[i*320+y];if(opaque[block]){heights[i]=y;blocks[i]=block;break;}}
    return{heights,blocks,positions};
  }
}

function drain(iterator){let next;do{next=iterator.next();}while(!next.done);return next.value;}
