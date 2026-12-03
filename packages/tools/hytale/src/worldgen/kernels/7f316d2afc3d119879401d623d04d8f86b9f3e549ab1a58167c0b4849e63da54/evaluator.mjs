import { ClimateEvaluator } from './climate.mjs';
import { BiomeSampler } from './biomes.mjs';
import { limit } from './math.mjs';
import { rangeValue, threshold } from './cells.mjs';

const f32 = Math.fround;
const lerp32=(a,b,t)=>f32(a+f32(f32(b-a)*t));

/** Minimal seed-only evaluator: resolved immutable profile -> isolated per-seed world. */
export class HytaleEvaluator {
  static fromProfile(profile) { return new HytaleEvaluator(profile); }
  constructor(profile) {
    this.climate=ClimateEvaluator.fromProfile(profile);
    this.biomes=new BiomeSampler(this.climate);
    this.compiler=this.climate.compiler;
    this.heightModels=new WeakMap();
    this.biomeModels=new WeakMap();
  }
  heightModel(node) {
    let model=this.heightModels.get(node);
    if(model)return model;
    if(node.type==='BasicHeightThresholdInterpreter') {
      const values=Float32Array.from(node.interpolatedThresholds);
      model={ highest:node.highestNonZero, context:()=>0, threshold:(_s,_x,_z,y)=>y>node.highestNonZero?0:values[Math.max(0,Math.min(y,values.length-1))] };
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
    this.cache=new Map();this.heights=new Map();
  }
  column(x,z) {
    const key=`${x}:${z}`,cached=this.cache.get(key);
    if(cached)return cached;
    const climate=this.climate.sample(x,z),biome=this.evaluator.biomes.sample(this.climate,climate),model=this.evaluator.biomeModel(biome),seed=this.effectiveSeed;
    let noise=model.noise(seed,x,z);
    const fade=biome.fadeContainer;
    if(fade.fadeHeightmap!=='-Infinity') {
      const factor=1-limit((climate.fade-fade.terrainFadeStart)/fade.terrainFadeLength);
      noise=noise*(1-factor)+fade.fadeHeightmap*factor;
    }
    const result={climate,biome,model,noise,context:model.height.context(seed,x,z)};
    this.cache.set(key,result);if(this.cache.size>65536)this.cache.delete(this.cache.keys().next().value);
    return result;
  }
  height(x,z) {
    const key=`${x}:${z}`,cached=this.heights.get(key);if(cached!==undefined)return cached;
    const center=this.column(x,z), radius=center.biome.interpolation.radius, counts=new Map();
    const add=(column)=>{
      const id=column.biome.biomeId,previous=counts.get(id);
      if(previous) {
        // Match the upstream AverageCollector.add call including its old-count argument.
        previous.noise=previous.noise-previous.noise/previous.count+column.noise/previous.count;previous.count++;
      } else counts.set(id,{column,noise:column.noise,count:1});
    };
    add(center);
    for(let dx=-radius;dx<=radius;dx++)for(let dz=-radius;dz<=radius;dz++) {
      if((dx===0&&dz===0)||dx*dx+dz*dz>radius*radius)continue;
      const c=this.column(x+dx,z+dz),specific=center.biome.interpolation.biomeRadii2.entries[String(c.biome.biomeId)];
      if(dx*dx+dz*dz>(specific===undefined?25:specific))continue;
      add(c);
    }
    if(counts.size===1){const value=counts.get(center.biome.biomeId);value.noise=center.noise;value.count=1;}
    let noise=0,total=0,highest=-1;
    for(const c of counts.values()){noise+=c.noise*c.count;total+=c.count;highest=Math.max(highest,c.column.model.height.highest);}
    noise/=total;
    let result=0;
    for(let y=highest;y>0;y--) {
      let sum=0;
      for(const c of counts.values())sum=f32(sum+f32(c.column.model.height.threshold(this.effectiveSeed,x,z,y,c.column.context)*c.count));
      const t=f32(sum/total);if(t>noise||t===1){result=y;break;}
    }
    this.heights.set(key,result);if(this.heights.size>8192)this.heights.delete(this.heights.keys().next().value);
    return result;
  }
  supplier(node,x,z) {
    if(node.type==='Constant')return node.result;
    if(node.type==='DoubleRangeNoiseSupplier')return rangeValue(node.range,this.evaluator.compiler.compile(node.noiseProperty)(this.effectiveSeed,x,z));
    throw new Error(`Unsupported water supplier: ${node.type}`);
  }
  fluid(column,height,x,z) {
    for(const entry of column.biome.waterContainer.entries) {
      let populate;
      if(entry.mask.type==='DefaultCoordinateCondition')populate=entry.mask.result;
      else if(entry.mask.type==='NoiseMaskCondition')populate=threshold(entry.mask.condition,this.evaluator.compiler.compile(entry.mask.noiseMask)(this.effectiveSeed,x,z));
      else throw new Error(`Unsupported water mask: ${entry.mask.type}`);
      if(!populate)continue;
      const min=Math.floor(this.supplier(entry.min,x,z)),max=Math.floor(this.supplier(entry.max,x,z));
      if(min<=max&&max>height) {
        const fluid=this.evaluator.climate.roots.fluids[String(entry.fluid)];
        if(!fluid)throw new Error(`Unknown fluid ${entry.fluid}`);
        return fluid.toLowerCase().includes('lava')?2:1;
      }
    }
    return 0;
  }
  sample(x,z) {
    const c=this.column(x,z),height=this.height(x,z);
    return {x,z,zone:c.climate.zone,biome:c.biome.name,biomeId:c.biome.biomeId,surfaceY:height,color:c.biome.color,fluid:this.fluid(c,height,x,z),heightNoise:c.noise,accuracy:'terrain-overview'};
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
    return {engine,seed:this.seed,effectiveSeed:this.effectiveSeed,spawns,markers,accuracy:'terrain-overview',coverage:['spawn','temple']};
  }
  tile(engine,{tileX,tileZ,samples,step}) {
    if(![16,32,64].includes(samples)||!Number.isInteger(step)||step<1||step>1024||(step&(step-1))!==0||!Number.isInteger(tileX)||!Number.isInteger(tileZ))throw new Error('Invalid tile geometry');
    const x0=tileX*samples*step,z0=tileZ*samples*step;
    if([x0,z0].some(o=>o-step < -2000000 || o+samples*step>2000000))throw new Error('Tile exceeds supported extent');
    const side=samples+2,length=side*side,biome=new Uint16Array(length),surfaceY=new Int32Array(length),fluid=new Uint8Array(length),palette=[],indices=new Map();
    for(let row=0;row<side;row++)for(let col=0;col<side;col++) {
      const x=x0+(col-1)*step,z=z0+(row-1)*step,p=this.sample(x,z),id=`${p.zone}/${p.biome}`;
      let index=indices.get(id);if(index===undefined){index=palette.length;indices.set(id,index);palette.push({id,name:p.biome,zone:p.zone,color:p.color});}
      const i=row*side+col;biome[i]=index;surfaceY[i]=p.surfaceY;fluid[i]=p.fluid;
    }
    return {schema:1,engine,x0,z0,samples,step,palette,biome,surfaceY,fluid};
  }
}
