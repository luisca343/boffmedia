/** Compare seed-based tree placement and isolated canopy stencils with native Java. */
export async function verifyTrees(evaluator, fixtures, engine, request, failures) {
 const captured=[];
 for(const fixture of fixtures){
  const world=evaluator.forSeed(fixture.seed),spawn=fixture.world.spawns[0],cx=Math.floor(spawn.x/32),cz=Math.floor(spawn.z/32);
  const queries=[[cx,cz],[cx+2,cz+2],[cx-5,cz-4],[-1,0],[0,-1]],seen=new Set();
  for(const point of fixture.samples){const biome=world.column(point.x,point.z).biome;if(biome.treeEntries?.length&&!seen.has(biome.biomeId)){seen.add(biome.biomeId);queries.push([Math.floor(point.x/32),Math.floor(point.z/32)]);}}
  for(const [chunkX,chunkZ]of queries){
   const native=await request('/tree-probe',{engine:engine.id,seed:fixture.seed,chunkX,chunkZ});
   const positions=evaluator.trees.candidates(world,chunkX,chunkZ),canopy=evaluator.trees.project(world,chunkX,chunkZ,positions);
   const identity=rows=>rows.map(({x,y,z,rotation,path})=>({x,y,z,rotation,path}));
   if(JSON.stringify(identity(positions))!==JSON.stringify(identity(native.positions)))failures.push({kind:'tree-positions',seed:fixture.seed,chunkX,chunkZ,actual:identity(positions),expected:identity(native.positions)});
   for(let i=0;i<1024;i++)if(canopy.heights[i]!==native.heights[i]||canopy.blocks[i]!==native.blocks[i])failures.push({kind:'tree-column',seed:fixture.seed,chunkX,chunkZ,i,actual:[canopy.heights[i],canopy.blocks[i]],expected:[native.heights[i],native.blocks[i]]});
   captured.push({seed:fixture.seed,...native});
  }
  console.log(fixture.seed,'tree chunks checked; cumulative failures',failures.length);
 }
 return{engine,fixtures:captured};
}
