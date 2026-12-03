import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { parseArgs } from 'node:util';
import { HytaleEvaluator } from '../../../packages/tools/hytale/src/worldgen/evaluator.mjs';
import { verifyTrees } from './verify-trees.mjs';
import { compareLandmarks } from './verify-landmarks.mjs';
const { values } = parseArgs({options:{out:{type:'string'},trees:{type:'boolean',default:false}}});
if(!values.out||!process.env.HYTALE_SEED_TOKEN)throw new Error('Supply --out <private-directory> and HYTALE_SEED_TOKEN; start the reference with HYTALE_SEED_VERIFY=1');
const output=resolve(values.out),base=new URL(process.env.HYTALE_SEED_URL||'http://127.0.0.1:34315');
if(!['127.0.0.1','localhost','[::1]'].includes(base.hostname))throw new Error('Reference verification must use a loopback URL');
await mkdir(output,{recursive:true});
const headers={Authorization:`Bearer ${process.env.HYTALE_SEED_TOKEN}`,'Content-Type':'application/json'};
async function request(path,body){const r=await fetch(new URL(path,base),{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(45000)});if(!r.ok)throw new Error(`Reference ${path}: ${r.status}`);return r.json();}
const engine=await request('/engine'),profile=await request(values.trees?'/decoration-profile':'/profile');
await writeFile(join(output,'profile.json'),JSON.stringify(profile));
await writeFile(join(output,'engine.json'),JSON.stringify(engine,null,2)+'\n');
const evaluator=HytaleEvaluator.fromProfile(profile),fixtures=[],surfaceFixtures=[],failures=[];
const seeds=['12345','0','-2','-2147483648','2147483647','9007199254740993','-9223372036854775808','9223372036854775806'];
let random=123456789;const next=()=>{random^=random<<13;random^=random>>>17;random^=random<<5;return random>>>0;};
const start=performance.now();
const tiles=[];
for(const seed of seeds){
 const world=evaluator.forSeed(seed),referenceWorld=await request('/world',{engine:engine.id,seed});
 const actualWorld=world.metadata(engine.id);
 failures.push(...compareLandmarks(seed, actualWorld, referenceWorld));
 const points=[[0,0],[-1,-1],[-33,32],[1999990,-1999990],...actualWorld.spawns.map(p=>[Math.floor(p.x),Math.floor(p.z)]),...actualWorld.markers.map(p=>[p.x,p.z])];
 for(let i=0;i<24;i++){const bound=i<16?15000:200000;points.push([next()%(bound*2)-bound,next()%(bound*2)-bound]);}
 const samples=[],surfaceSamples=[];
 for(const [x,z]of points){
  try{
   const actual=world.sample(x,z),reference=await request('/probe',{engine:engine.id,seed,x,z});
   const climate=world.climate.sample(x,z);
   if(actual.biome!==reference.biome||actual.zone!==reference.zone||actual.surfaceY!==reference.surfaceY||Math.abs(actual.heightNoise-reference.heightNoise)>1e-11)failures.push({seed,x,z,actual,reference});
   for(const key of ['continent','temperature','intensity','rx','rz'])if(Math.abs(climate[key]-reference[key])>1e-12)failures.push({seed,x,z,kind:key,actual:climate[key],expected:reference[key]});
   if(profile.roots.blockStyles){
    const surface=world.sample(x,z,true);
    for(const key of ['topBlock','tint','environment'])if(surface[key]!==reference[key])failures.push({seed,x,z,kind:key,actual:surface[key],expected:reference[key]});
    surfaceSamples.push({x,z,topBlock:reference.topBlock,tint:reference.tint,environment:reference.environment,groundColor:surface.groundColor});
   }
   samples.push({x,z,zone:reference.zone,biome:reference.biome,surfaceY:reference.surfaceY,heightNoise:reference.heightNoise,continent:reference.continent,temperature:reference.temperature,intensity:reference.intensity});
  }catch(error){failures.push({seed,x,z,error:String(error)});}
 }
 fixtures.push({seed,world:referenceWorld,samples});
 if(surfaceSamples.length)surfaceFixtures.push({seed,samples:surfaceSamples});
 console.log(seed,'checked',samples.length,'cumulative failures',failures.length);
}
if(values.trees){const trees=await verifyTrees(evaluator,fixtures,engine,request,failures);await writeFile(join(output,'tree-fixtures.json'),JSON.stringify(trees));}
for(const query of [{tileX:0,tileZ:0,samples:16,step:16},{tileX:-1,tileZ:0,samples:16,step:16}]) {
 const world=evaluator.forSeed('12345'),actual=world.tile(engine.id,query),reference=await request('/tile',{engine:engine.id,seed:'12345',...query});
 for(let i=0;i<actual.biome.length;i++) {
  if(actual.palette[actual.biome[i]].id!==reference.palette[reference.biome[i]].id||actual.surfaceY[i]!==reference.surfaceY[i]||actual.fluid[i]!==reference.fluid[i])failures.push({kind:'tile',query,index:i,actual:{biome:actual.palette[actual.biome[i]].id,height:actual.surfaceY[i],fluid:actual.fluid[i]},expected:{biome:reference.palette[reference.biome[i]].id,height:reference.surfaceY[i],fluid:reference.fluid[i]}});
 }
 tiles.push({seed:'12345',query,reference});
}
await writeFile(join(output,'reference-fixtures.json'),JSON.stringify({engine,fixtures,tiles},null,2));
await writeFile(join(output,'reference-failures.json'),JSON.stringify(failures,null,2));
if(surfaceFixtures.length)await writeFile(join(output,'surface-fixtures.json'),JSON.stringify({engine,fixtures:surfaceFixtures},null,2));
console.log('Total elapsed ms',performance.now()-start,'Failures',failures.length);
if(failures.length){console.log(JSON.stringify(failures.slice(0,5),null,2));process.exitCode=1;}
else{const w=evaluator.forSeed('12345'),t=performance.now();w.tile(engine.id,{tileX:0,tileZ:0,samples:16,step:16});console.log('16x16 tile ms',performance.now()-t);}
