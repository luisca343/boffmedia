// Run against a private export from the matching stable Java reference.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { parseArgs } from 'node:util';
import { HytaleEvaluator } from '../src/worldgen/evaluator.mjs';
import { threshold } from '../src/worldgen/cells.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const {values}=parseArgs({options:{profile:{type:'string'},engine:{type:'string'},out:{type:'string'}}});
if(!values.profile||!values.engine||!values.out)throw new Error('Supply --profile <private-export.json> --engine <engine.json> --out <static-directory>');
const source=JSON.parse(await readFile(resolve(values.profile),'utf8')),engine=JSON.parse(await readFile(resolve(values.engine),'utf8'));
if(source.schema!==1||engine.patchline!=='release'||engine.gameVersion!=='0.7.2')throw new Error('Only the validated 0.7.2 V1 profile is currently supported');
const nodes=[],ids=new Map();
function visit(value){
 if(Array.isArray(value))return value.map(visit);
 if(value&&typeof value==='object'){
  if(Object.keys(value).length===1&&'ref'in value){
   if(!Number.isInteger(value.ref)||!source.nodes[value.ref])throw new Error('Invalid profile reference');
   if(!ids.has(value.ref)){
    const id=nodes.length;ids.set(value.ref,id);nodes.push(null);
    const original={...source.nodes[value.ref]};
    if(['TileBiome','CustomBiome'].includes(original.type)){
     if(!original.color)throw new Error('Zero map colour requires tint support before exporting');
     // Tree entries retain their original ordinals for HashUtil seeding. The
     // rest of the prefab catalog is not needed by this vegetation-only pass.
     if(original.treeEntries){delete original.prefabContainer;if(!original.treeEntries.length)delete original.coverContainer;}
    }
    nodes[id]=visit(original);
   }
   return {ref:ids.get(value.ref)};
  }
  return Object.fromEntries(Object.keys(value).sort().map(key=>[key,visit(value[key])]));
 }
 return value;
}
const roots=visit(source.roots),profile={schema:1,provider:'Hytale',config:'Default',roots,nodes};
// Compile/probe every biome's active overview dependencies before publishing,
// including rare biomes that do not occur at the regression coordinates.
const evaluator=HytaleEvaluator.fromProfile(profile),world=evaluator.forSeed('12345');
const biomes=new Set();
for(const zone of evaluator.climate.roots.zones){
 for(const item of zone.pattern.tileBiomes.entries)biomes.add(item.value);
 for(const biome of zone.pattern.customBiomes)biomes.add(biome);
}
for(const biome of biomes){
 if(!Number.isInteger(biome.interpolation.radius)||biome.interpolation.radius>5||biome.interpolation.radius<0)throw new Error(`Unsupported interpolation radius: ${biome.name}`);
 if(biome.surfaceLayers)evaluator.surface.sample(12345,biome,17,-31);
 const model=evaluator.biomeModel(biome),context=model.height.context(12345,17,-31);
 if(![model.noise(12345,17,-31),context,model.height.threshold(12345,17,-31,model.height.highest,context)].every(Number.isFinite))throw new Error(`Non-finite overview model: ${biome.name}`);
 for(const entry of biome.waterContainer.entries){
  if(entry.mask.type==='NoiseMaskCondition'){threshold(entry.mask.condition,evaluator.compiler.compile(entry.mask.noiseMask)(12345,17,-31));}
  else if(entry.mask.type!=='DefaultCoordinateCondition')throw new Error(`Unsupported water mask: ${entry.mask.type}`);
  world.supplier(entry.min,17,-31);world.supplier(entry.max,17,-31);
  if(!evaluator.climate.roots.fluids[String(entry.fluid)])throw new Error(`Unknown fluid ${entry.fluid}`);
 }
}
for(const biome of evaluator.trees.biomes)for(const {entry}of biome.treeEntries){
 const model=evaluator.trees.model(entry);model.test(12345,17,-31);
 evaluator.trees.points(entry.prefabPatternGenerator.gridGenerator,12345,-33,-33,33,33).next();
 const p=entry.prefabPatternGenerator;
 if(p.deepSearch)evaluator.heightModel(p.heightThresholdInterpreter);
 if(p.heightCondition.type==='HeightCondition')evaluator.heightModel(p.heightCondition.interpreter);
 for(const cover of biome.coverContainer.entries){
  evaluator.surface.condition(cover.mapCondition)(12345,17,-31);
  if(cover.heightCondition.type==='HeightCondition')evaluator.heightModel(cover.heightCondition.interpreter);
 }
}
for(const node of profile.nodes)if(node.type==='PrefabAsset'&&node.tree){
 if(!node.columns||!node.children)throw new Error(`Missing tree stencil: ${node.path}`);
 for(const column of node.columns){if(column[4].length)throw new Error('Tree block chances require new native validation');for(let i=1;i<column[5].length;i+=2)if(column[5][i]>65535)throw new Error('Tree block ID exceeds verified storage');}
 for(const child of node.children)if(child.fitHeightmap)throw new Error('Child height fitting requires new native validation');
}
if(Buffer.byteLength(JSON.stringify(profile))>32*1024*1024)throw new Error('Profile exceeds browser inflate budget');
const packed=deflateRawSync(Buffer.from(JSON.stringify(profile)),{level:9}),dataHash=createHash('sha256').update(packed).digest('hex');
if(packed.length>2*1024*1024)throw new Error('Profile exceeds browser download budget');
const kernel=createHash('sha256');
for(const file of (await readdir(join(root,'src/worldgen'))).filter(file=>file.endsWith('.mjs')).sort())kernel.update(file).update((await readFile(join(root,'src/worldgen',file),'utf8')).replace(/\r\n/g,'\n'));
const kernelHash=kernel.digest('hex'),id=`hytale-${engine.gameVersion}-v1-${createHash('sha256').update(kernelHash+dataHash).digest('hex').slice(0,16)}`;
// Freeze executable semantics as well as data. Historical links must never use
// the current editable kernel just because its profile still loads.
const archive=join(root,'src/worldgen/kernels',kernelHash);
await mkdir(archive,{recursive:true});
for(const name of (await readdir(join(root,'src/worldgen'))).filter(name=>name.endsWith('.mjs')||name.endsWith('.d.mts'))){
 const content=Buffer.from((await readFile(join(root,'src/worldgen',name),'utf8')).replace(/\r\n/g,'\n'));
 try { if(!(await readFile(join(archive,name))).equals(content))throw new Error(`Immutable kernel collision: ${name}`); }
 catch(error){if(error.code!=='ENOENT')throw error;await writeFile(join(archive,name),content);}
}
const file=`hytale-${engine.gameVersion}-v1.${dataHash.slice(0,16)}.bin`;
await mkdir(resolve(values.out),{recursive:true});await writeFile(resolve(values.out,file),packed);
const moduleName=file.replace(/\.bin$/,'.generated');
await mkdir(join(root,'src/data'),{recursive:true});
await writeFile(join(root,'src/data',`${moduleName}.ts`),`// GENERATED: resolved Hytale 0.7.2 V1 seed rules, raw DEFLATE encoded as base64.\n// Loaded as a separate lazy chunk on web and desktop. No Java runtime is included.\nexport const PROFILE_BASE64 = ${JSON.stringify(packed.toString('base64'))};\n`);
const entry={id,gameVersion:engine.gameVersion,patchline:'release',provider:'Hytale',config:'Default',configVersion:engine.configVersion||'0.0.0',accuracy:'terrain-overview',chunkSize:32,maxCoordinate:2000000,schema:1,structureCategories:['spawn','temple'],file,sha256:dataHash,kernelHash,bytes:packed.length,sourceRevision:engine.sourceRevision,serverRevision:engine.serverRevision,serverHash:engine.serverHash,assetsHash:engine.assetsHash};
const manifest=join(root,'src/seeds/engines.manifest.json');
let previous=[];
try{previous=JSON.parse(await readFile(manifest,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const existing=previous.find(item=>item.id===id);
if(existing&&JSON.stringify(existing)!==JSON.stringify(entry))throw new Error('Immutable engine metadata changed; investigate provenance before publishing');
const entries=[entry,...previous.filter(item=>item.id!==id)];
for(const item of entries){
 await readFile(join(root,'src/data',item.file.replace(/\.bin$/,'.generated.ts')));
 await readFile(join(root,'src/worldgen/kernels',item.kernelHash,'evaluator.mjs'));
}
await writeFile(manifest,JSON.stringify(entries,null,2)+'\n');
await writeFile(join(root,'src/seeds/engines.generated.ts'),`// GENERATED by scripts/build-profile.mjs from validated private stable exports.\nimport type { HytaleEngineDto } from '@boffmedia/shared';\nexport type ClientEngine = HytaleEngineDto & { file: string; sha256: string; kernelHash: string; bytes: number; sourceRevision: string; serverRevision: string; serverHash: string; assetsHash: string; };\nexport const CLIENT_ENGINES: readonly ClientEngine[] = ${JSON.stringify(entries,null,2)};\n`);
await writeFile(join(root,'src/seeds/profile-loaders.generated.ts'),`// GENERATED. Keep historical data and kernels when publishing updates.\nexport const PROFILE_LOADERS: Record<string, () => Promise<string>> = {\n${entries.map(item=>`  ${JSON.stringify(item.id)}: () => import(${JSON.stringify('../data/'+item.file.replace(/\.bin$/,'.generated'))}).then(module => module.PROFILE_BASE64),`).join('\n')}\n};\n`);
await writeFile(join(root,'src/seeds/kernel-loaders.generated.ts'),`// GENERATED. Each hash loads its own frozen implementation.\nimport type { HytaleEvaluator } from '../worldgen/evaluator.mjs';\nexport const KERNEL_LOADERS: Record<string, () => Promise<{ HytaleEvaluator: typeof HytaleEvaluator }>> = {\n${[...new Set(entries.map(item=>item.kernelHash))].map(hash=>`  ${JSON.stringify(hash)}: () => import('../worldgen/kernels/${hash}/evaluator.mjs'),`).join('\n')}\n};\n`);
console.log(JSON.stringify({id,file,bytes:packed.length,nodes:nodes.length,validatedBiomes:biomes.size,kernelHash},null,2));
