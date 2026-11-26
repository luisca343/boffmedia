import { ClimateEvaluator } from './climate.mjs';
import { BiomeSampler } from './biomes.mjs';
import { limit } from './math.mjs';
import { rangeValue, threshold } from './cells.mjs';
import { SurfaceSampler } from './surface.mjs';
import { heightLookup } from './height-lookup.mjs';
import { TreeSampler } from './decorations.mjs';

const f32 = Math.fround;
const lerp32=(a,b,t)=>f32(a+f32(f32(b-a)*t));
// Integer coordinates in the supported +/-2M extent fit losslessly in 44 bits.
const coordinateKey=(x,z)=>Number.isInteger(x)&&Number.isInteger(z)?(x+2097152)*4194304+z+2097152:`${x}:${z}`;
class FifoCache extends Map {
  constructor(capacity){super();this.capacity=capacity;this.order=new Array(capacity);this.cursor=0;}
  set(key,value){
    if(!this.has(key)){
      if(this.size===this.capacity)this.delete(this.order[this.cursor]);
      this.order[this.cursor]=key;this.cursor=(this.cursor+1)%this.capacity;
    }
    return super.set(key,value);
  }
}

/** Minimal seed-only evaluator: resolved immutable profile -> isolated per-seed world. */
export class HytaleEvaluator {
  static fromProfile(profile) { return new HytaleEvaluator(profile); }
  constructor(profile) {
    this.climate=ClimateEvaluator.fromProfile(profile);
    this.biomes=new BiomeSampler(this.climate);
    this.compiler=this.climate.compiler;
    this.surface=new SurfaceSampler(this);
    this.trees=new TreeSampler(this);
    this.heightModels=new WeakMap();
    this.biomeModels=new WeakMap();
  }
  heightModel(node) {
    let model=this.heightModels.get(node);
    if(model)return model;
    if(node.type==='BasicHeightThresholdInterpreter') {
      const values=Float32Array.from(node.interpolatedThresholds);
      const threshold=y=>y>node.highestNonZero?0:values[Math.max(0,Math.min(y,values.length-1))];
      model={ highest:node.highestNonZero, context:()=>0, threshold:(_s,_x,_z,y)=>threshold(y),bind:()=>threshold,solve:heightLookup(values,node.highestNonZero) };
    } else if(node.type==='NoiseHeightThresholdInterpreter') {
      const noise=this.compiler.compile(node.noise), children=node.values.map(v=>this.heightModel(v)), keys=Float32Array.from(node.keys);
      model={ highest:node.highestNonZero,context:noise,threshold:(s,x,z,y,context=noise(s,x,z))=>{
        if(y>node.highestNonZero)return 0;
        for(let i=0;i<keys.length;i++)if(context<=keys[i]) {
          if(i===0)return children[0].threshold(s,x,z,y);
          const distance=f32(f32(f32(context)-keys[i-1])/f32(keys[i]-keys[i-1]));
          return lerp32(children[i-1].threshold(s,x,z,y),children[i].threshold(s,x,z,y),distance);
        }
        return children[children.length-1].threshold(s,x,z,y);
      }};
      model.bind=(s,x,z,context=noise(s,x,z))=>{
        for(let i=0;i<keys.length;i++)if(context<=keys[i]){
          if(i===0)return children[0].bind(s,x,z);
          const t=f32(f32(f32(context)-keys[i-1])/f32(keys[i]-keys[i-1])),a=children[i-1].bind(s,x,z),b=children[i].bind(s,x,z);
          return y=>y>node.highestNonZero?0:lerp32(a(y),b(y),t);
        }
        return children[children.length-1].bind(s,x,z);
      };
    } else throw new Error(`Unsupported height interpreter: ${node.type}`);
    this.heightModels.set(node,model);return model;
  }
  biomeModel(biome) {
    let model=this.biomeModels.get(biome);
    if(!model){model={noise:this.compiler.compile(biome.heightmapNoise),height:this.heightModel(biome.heightmapInterpreter)};this.biomeModels.set(biome,model);}
    return model;
  }
  forSeed(seed) { return new HytaleSeededWorld(this,seed); }
}

export class HytaleSeededWorld {
  constructor(evaluator,seed) {
    this.evaluator=evaluator;this.climate=evaluator.climate.forSeed(seed);
    this.seed=this.climate.seed;this.effectiveSeed=this.climate.effectiveSeed;
    this.cache=new FifoCache(65536);this.heights=new FifoCache(8192);
    this.treeCache=new FifoCache(128);this.projectedChunks=0;
  }
  column(x,z) {
    const key=coordinateKey(x,z),cached=this.cache.get(key);
    if(cached)return cached;
    const climate=this.climate.sample(x,z),biome=this.evaluator.biomes.sample(this.climate,climate),model=this.evaluator.biomeModel(biome);
    const result={climate,biome,model,x,z};
    this.cache.set(key,result);
    return result;
  }
  values(column) {
    if(column.noise!==undefined)return column;
    const {x,z,model,biome,climate}=column,seed=this.effectiveSeed;
    let noise=model.noise(seed,x,z);
    const fade=biome.fadeContainer;
    if(fade.fadeHeightmap!=='-Infinity') {
      const factor=1-limit((climate.fade-fade.terrainFadeStart)/fade.terrainFadeLength);
      noise=noise*(1-factor)+fade.fadeHeightmap*factor;
    }
    column.noise=noise;column.context=model.height.context(seed,x,z);return column;
  }
  height(x,z,uniform=false,between=null) {
    const key=coordinateKey(x,z),cached=between?undefined:this.heights.get(key);if(cached!==undefined)return cached;
    if(uniform){const value=this.directHeight(this.column(x,z));this.heights.set(key,value);return value;}
    const center=this.column(x,z), radius=center.biome.interpolation.radius, counts=new Map(),columns=[center];
    let mixed=false;
    const add=(column)=>{
      const id=column.biome.biomeId,previous=counts.get(id);
      if(previous) {
        // Match the upstream AverageCollector.add call including its old-count argument.
        previous.noise=previous.noise-previous.noise/previous.count+column.noise/previous.count;previous.count++;
      } else counts.set(id,{column,noise:column.noise,count:1});
    };
    for(let dx=-radius;dx<=radius;dx++)for(let dz=-radius;dz<=radius;dz++) {
      if((dx===0&&dz===0)||dx*dx+dz*dz>radius*radius)continue;
      const c=this.column(x+dx,z+dz),specific=center.biome.interpolation.biomeRadii2.entries[String(c.biome.biomeId)];
      if(dx*dx+dz*dz>(specific===undefined?25:specific))continue;
      columns.push(c);if(c.biome.biomeId!==center.biome.biomeId)mixed=true;
    }
    if(mixed)for(const column of columns)add(this.values(column));
    else { this.values(center);counts.set(center.biome.biomeId,{column:center,noise:center.noise,count:1}); }
    let noise=0,total=0,highest=-1;
    for(const c of counts.values()){noise+=c.noise*c.count;total+=c.count;highest=Math.max(highest,c.column.model.height.highest);c.bound=c.column.model.height.bind(this.effectiveSeed,x,z,c.column.context);}
    noise/=total;
    let result=0;
    for(let y=highest;y>0;y--) {
      if(between&&(y<between.lowestNonOne||y>between.highestNonZero))continue;
      let sum=0;
      for(const c of counts.values())sum=f32(sum+f32(c.bound(y)*c.count));
      const t=f32(sum/total);if(t>noise||t===1){result=y;break;}
    }
    if(!between)this.heights.set(key,result);
    return result;
  }
  supplier(node,x,z) {
    if(node.type==='Constant')return node.result;
    if(node.type==='DoubleRangeNoiseSupplier')return rangeValue(node.range,this.evaluator.compiler.compile(node.noiseProperty)(this.effectiveSeed,x,z));
    throw new Error(`Unsupported water supplier: ${node.type}`);
  }
  fluid(column,height,x,z) {
    return this.fluidInfo(column,height,x,z,0).type;
  }
  fluidInfo(column,height,x,z,environment) {
    for(const entry of column.biome.waterContainer.entries) {
      if(entry.fluid===0)continue; // Empty is a clearing rule, never a visible fluid material.
      let populate;
      if(entry.mask.type==='DefaultCoordinateCondition')populate=entry.mask.result;
      else if(entry.mask.type==='NoiseMaskCondition')populate=threshold(entry.mask.condition,this.evaluator.compiler.compile(entry.mask.noiseMask)(this.effectiveSeed,x,z));
      else throw new Error(`Unsupported water mask: ${entry.mask.type}`);
      if(!populate)continue;
      const min=Math.floor(this.supplier(entry.min,x,z)),max=Math.floor(this.supplier(entry.max,x,z));
      if(min<=max&&max>height) {
        const fluid=this.evaluator.climate.roots.fluids[String(entry.fluid)];
        if(!fluid)throw new Error(`Unknown fluid ${entry.fluid}`);
        const type=fluid.toLowerCase().includes('lava')?2:1,roots=this.evaluator.climate.roots,style=roots.fluidStyles?.[String(entry.fluid)];
        let color=style?.color??(type===2?0xD75B25:0x346D9D);
        if(style?.water){const tint=roots.environmentStyles?.[String(environment)]?.waterTint??0xffffff;let mixed=0;for(const shift of [16,8,0])mixed|=Math.trunc(((color>>>shift)&255)*((tint>>>shift)&255)/255)<<shift;color=mixed;}
        return {type,color,depth:max-height,opaque:style?!style.water:type===2};
      }
    }
    return {type:0,color:0,depth:0,opaque:false};
  }
  directHeight(column) {
    const c=this.values(column),h=c.model.height;
    if(h.solve)return h.solve(c.noise);
    const bound=c.bound||(c.bound=h.bind(this.effectiveSeed,c.x,c.z,c.context));
    for(let y=h.highest;y>0;y--){const t=bound(y);if(t>c.noise||t===1)return y;}
    return 0;
  }
  blendedTint(x,z) {
    let r=0,g=0,b=0,n=0;
    for(let dx=-4;dx<=4;dx++)for(let dz=-4;dz<=4;dz++)if(dx*dx+dz*dz<=16){
      const c=this.column(x+dx,z+dz);
      if(c.tint===undefined){const model=this.evaluator.surface.model(c.biome);c.tint=model?model.tint(this.effectiveSeed,c.x,c.z):0xffffff;}
      r+=(c.tint>>>16)&255;g+=(c.tint>>>8)&255;b+=c.tint&255;n++;
    }
    return (Math.trunc(r/n)<<16)|(Math.trunc(g/n)<<8)|Math.trunc(b/n);
  }
  sample(x,z,preview=false,uniform=false) {
    const c=this.values(this.column(x,z)),height=preview?this.directHeight(c):this.height(x,z,uniform);
    const constant=uniform&&this.evaluator.surface.model(c.biome)?.constantTint;
    const surface=this.evaluator.surface.sample(this.effectiveSeed,c.biome,x,z,preview||constant?undefined:this.blendedTint(x,z)),fluid=this.fluidInfo(c,height,x,z,surface.environment);
    return {x,z,zone:c.climate.zone,biome:c.biome.name,biomeId:c.biome.biomeId,surfaceY:height,color:c.biome.color,fluid:fluid.type,fluidColor:fluid.color,fluidDepth:fluid.depth,fluidOpaque:fluid.opaque,...surface,heightNoise:c.noise,accuracy:'terrain-overview'};
  }
  metadata(engine) {
    const spawns=[],markers=[];
    for(const entry of this.evaluator.climate.roots.landmarks) {
      const zone=this.climate.uniqueZones.find(zone=>zone.name===entry.zone);
      if(!zone)throw new Error(`Missing landmark zone ${entry.zone}`);
      let x=zone.x,z=zone.z;
      for(let i=0;i<8;i++) {
        const [rx,rz]=this.evaluator.climate.warp(this.effectiveSeed,x,z);
        x-=Math.trunc((Math.floor(rx)-zone.x)/2);z-=Math.trunc((Math.floor(rz)-zone.z)/2);
      }
      const y=this.height(x,z);
      markers.push({id:`${entry.name}:${x}:${z}`,category:entry.isSpawn?'spawn':'temple',name:entry.name,x,y,z});
      if(entry.isSpawn) {
        let dx=entry.offsetX,dz=entry.offsetZ;
        switch(entry.rotation) {
          case 'ROTATION_0':break;
          case 'ROTATION_90':[dx,dz]=[dz,-dx];break;
          case 'ROTATION_180':[dx,dz]=[-dx,-dz];break;
          case 'ROTATION_270':[dx,dz]=[-dz,dx];break;
          default:throw new Error('Unsupported landmark rotation');
        }
        spawns.push({x:x+dx+0.5,y:y+entry.offsetY,z:z+dz+0.5});
      }
    }
    if(spawns.length!==1)throw new Error('This minimal profile requires exactly one default spawn');
    return {engine,seed:this.seed,effectiveSeed:this.effectiveSeed,spawns,markers,accuracy:'terrain-overview',coverage:['spawn','temple',...(this.evaluator.trees.biomes.length?['trees']:[])]};
  }
  tile(engine,query,options) {
    const iterator=this.tileSteps(engine,query,options);let result;
    do{result=iterator.next();}while(!result.done);
    return result.value;
  }
  get supportsSeparatedTrees() { return true; }
  *tileSteps(engine,{tileX,tileZ,samples,step},{preview=false,trees=true,terrain}={}) {
    if(![16,32,64].includes(samples)||!Number.isInteger(step)||step<1||step>1024||(step&(step-1))!==0||!Number.isInteger(tileX)||!Number.isInteger(tileZ))throw new Error('Invalid tile geometry');
    const x0=tileX*samples*step,z0=tileZ*samples*step;
    if([x0,z0].some(o=>o-step < -2000000 || o+samples*step>2000000))throw new Error('Tile exceeds supported extent');
    const side=samples+2,length=side*side,biome=terrain?.biome??new Uint16Array(length),surfaceY=terrain?.surfaceY??new Int32Array(length),fluid=terrain?.fluid??new Uint8Array(length),groundColor=terrain?.groundColor??new Uint32Array(length),fluidColor=terrain?.fluidColor??new Uint32Array(length),fluidDepth=terrain?.fluidDepth??new Uint16Array(length),fluidOpaque=terrain?.fluidOpaque??new Uint8Array(length),palette=[],indices=new Map();
    // At dense zoom levels, certify uniform biome neighbourhoods once. The
    // summed edge-difference table proves the whole 11x11 square is uniform,
    // allowing the exact single-biome height/tint path without 81 lookups/pixel.
    let uniformAt=()=>false;
    if(!terrain){
    if(!preview&&step<=2){
      const ox=x0-step-6,oz=z0-step-6,n=(samples+1)*step+13,stride=n+1;
      const ids=new Int32Array(n*n),edges=new Uint32Array(stride*stride);
      for(let z=0;z<n;z++)for(let x=0;x<n;x++){
        const id=this.column(ox+x,oz+z).biome.biomeId;ids[z*n+x]=id;
        const changed=(x>0&&ids[z*n+x-1]!==id?1:0)+(z>0&&ids[(z-1)*n+x]!==id?1:0),i=(z+1)*stride+x+1;
        edges[i]=changed+edges[i-1]+edges[i-stride]-edges[i-stride-1];
        if((x&7)===7||x===n-1)yield;
      }
      uniformAt=(x,z)=>{
        const ax=x-5-ox,az=z-5-oz,bx=x+6-ox,bz=z+6-oz;
        return edges[bz*stride+bx]-edges[az*stride+bx]-edges[bz*stride+ax]+edges[az*stride+ax]===0;
      };
    }
    for(let row=0;row<side;row++){
      for(let col=0;col<side;col++) {
      const x=x0+(col-1)*step,z=z0+(row-1)*step,p=this.sample(x,z,preview,uniformAt(x,z)),id=`${p.zone}/${p.biome}`;
      let index=indices.get(id);if(index===undefined){index=palette.length;indices.set(id,index);palette.push({id,name:p.biome,zone:p.zone,color:p.color});}
      const i=row*side+col;biome[i]=index;surfaceY[i]=p.surfaceY;fluid[i]=p.fluid;groundColor[i]=p.groundColor;fluidColor[i]=p.fluidColor;fluidDepth[i]=p.fluidDepth;fluidOpaque[i]=p.fluidOpaque?1:0;
      if((col&7)===7||col===side-1)yield;
      }
    }
    }
    let treeY,treeColor;
    const grid=terrain?{...terrain}:{schema:1,engine,x0,z0,samples,step,palette,biome,surfaceY,fluid,groundColor,fluidColor,fluidDepth,fluidOpaque,detail:preview?'preview':'full'};
    if(terrain&&(terrain.engine!==engine||terrain.x0!==x0||terrain.z0!==z0||terrain.samples!==samples||terrain.step!==step||terrain.detail!=='full'))throw new Error('Mismatched terrain page');
    if(!preview&&trees&&step<=4&&this.evaluator.trees.biomes.length){
      treeY=new Int32Array(length).fill(-1);treeColor=new Uint32Array(length);
      Object.assign(grid,{treeY,treeColor,treeProgress:0});
      yield grid;
      const chunks=new Map();
      for(let row=0;row<side;row++)for(let col=0;col<side;col++){
        const x=x0+(col-1)*step,z=z0+(row-1)*step,cx=Math.floor(x/32),cz=Math.floor(z/32),key=`${cx}:${cz}`;
        let chunk=chunks.get(key);if(!chunk){chunk={cx,cz,indices:[]};chunks.set(key,chunk);}chunk.indices.push({i:row*side+col,x,z});
      }
      let completed=0;
      // Interior chunks contribute visible pixels before the shading ring.
      const ordered=[...chunks].sort((a,b)=>Math.abs(a[1].cx*32+16-(x0+samples*step/2))+Math.abs(a[1].cz*32+16-(z0+samples*step/2))-Math.abs(b[1].cx*32+16-(x0+samples*step/2))-Math.abs(b[1].cz*32+16-(z0+samples*step/2)));
      for(const [key,chunk]of ordered){
        let projection=this.treeCache.get(key);if(!projection){projection=yield* this.evaluator.trees.projectSteps(this,chunk.cx,chunk.cz);this.treeCache.set(key,{heights:projection.heights,blocks:projection.blocks});this.projectedChunks++;}
        for(const {i,x,z}of chunk.indices){
          const index=(z-chunk.cz*32)*32+x-chunk.cx*32,height=projection.heights[index];
          if(height>=grid.surfaceY[i]){treeY[i]=height;treeColor[i]=this.evaluator.surface.color(projection.blocks[index],this.blendedTint(x,z));}
        }
        grid.treeProgress=++completed/chunks.size;
        yield grid;
      }
    }
    return grid;
  }
}
