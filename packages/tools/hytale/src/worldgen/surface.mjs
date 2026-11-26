import {threshold,rangeValue} from './cells.mjs';

/** Undecorated top-material/tint rules; no full chunk, cave or prefab generation. */
export class SurfaceSampler {
  constructor(evaluator){this.evaluator=evaluator;this.compiler=evaluator.compiler;this.models=new WeakMap();}
  condition(node){
    if(node.type==='DefaultCoordinateCondition')return()=>node.result;
    if(node.type==='NoiseMaskCondition'){const noise=this.compiler.compile(node.noiseMask);return(s,x,z)=>threshold(node.condition,noise(s,x,z));}
    throw new Error(`Unsupported surface condition: ${node.type}`);
  }
  weighted(node,field){
    const entries=node[field].entries;
    if(!entries.length)throw new Error('Empty surface weighting');
    if(entries.length===1)return()=>entries[0].value;
    const noise=this.compiler.compile(node.valueNoise),sum=entries.reduce((n,e)=>n+e.weight,0);
    return(s,x,z)=>{let value=Math.min(noise(s,x,z),.99999)*sum;for(const e of entries)if((value-=e.weight)<=1-.99999)return e.value;throw new Error('Surface weighting did not select an entry');};
  }
  mapped(container,field){
    const fallback=this.weighted(container.defaultEntry,field),entries=container.entries.map(e=>({test:this.condition(e.mapCondition),value:this.weighted(e,field)}));
    return(s,x,z)=>{for(const e of entries)if(e.test(s,x,z))return e.value(s,x,z);return fallback(s,x,z);};
  }
  model(biome){
    let model=this.models.get(biome);if(model)return model;
    const rules=biome.surfaceLayers;
    if(!rules)return null;
    const layers=rules.layers.map(layer=>({test:this.condition(layer.condition),entries:layer.entries.map(entry=>({test:this.condition(entry.mapCondition),blocks:entry.blockArray.entries.map(block=>({id:block.blockEntry.blockId,repeat:block.repetitions.type==='Constant'?()=>block.repetitions.result:((noise)=>(s,x,z)=>rangeValue(block.repetitions,noise(s,x,z)))(this.compiler.compile(block.noise))}))}))}));
    model={constantTint:biome.tintContainer.entries.length===0&&biome.tintContainer.defaultEntry.colorMapping.entries.length===1,tint:this.mapped(biome.tintContainer,'colorMapping'),environment:this.mapped(biome.environmentContainer,'environmentMapping'),block:(s,x,z)=>{
      for(const layer of layers)if(layer.test(s,x,z))for(const entry of layer.entries)if(entry.test(s,x,z)){
        for(const block of entry.blocks)if(Math.floor(block.repeat(s,x,z))>0)return block.id;
        return 0;
      }
      return rules.filling;
    }};
    this.models.set(biome,model);return model;
  }
  sample(seed,biome,x,z,blendedTint){
    const model=this.model(biome);
    if(!model)return{groundColor:biome.color,tint:0xffffff,environment:0,topBlock:0};
    const topBlock=model.block(seed,x,z),tint=model.tint(seed,x,z),groundTint=blendedTint??tint,environment=model.environment(seed,x,z);
    return{groundColor:this.color(topBlock,groundTint),tint,environment,topBlock};
  }
  color(topBlock,groundTint){
    const style=this.evaluator.climate.roots.blockStyles[String(topBlock)];
    if(!style)throw new Error(`Missing ground material ${topBlock}`);
    let groundColor=0;
    if(topBlock!==0)for(const shift of [16,8,0]){
      const self=(style.tint>>>shift)&255,biomeTint=(groundTint>>>shift)&255,factor=Math.fround(style.biomeTint/100);
      let channel=Math.trunc(Math.fround(self+Math.fround((biomeTint-self)*factor)));
      if(factor<1)channel=Math.trunc(channel*((style.particle>>>shift)&255)/255);
      groundColor|=(channel&255)<<shift;
    }
    return groundColor;
  }
}
