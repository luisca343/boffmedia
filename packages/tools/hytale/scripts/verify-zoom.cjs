const {createRequire}=require('node:module'),{resolve}=require('node:path'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
const root=resolve(__dirname,'../../../..');
const output=process.argv.find(x=>x.startsWith('--out='))?.slice(6);
if(!output)throw new Error('Supply --out=<private-output-directory>; optional --url=<renderer-origin>, --web, --runs=5, --dpr=2, --low');
const out=resolve(output);
const {chromium}=createRequire(resolve(root,'apps/api/package.json'))('playwright');
const web=process.argv.includes('--web'),runs=Number(process.argv.find(x=>x.startsWith('--runs='))?.split('=')[1]||1),dpr=Number(process.argv.find(x=>x.startsWith('--dpr='))?.split('=')[1]||1),low=process.argv.includes('--low'),mobile=process.argv.includes('--mobile');
(async()=>{await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({headless:true});const all=[];try{for(let run=0;run<runs;run++){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:low?{width:980,height:720}:{width:1440,height:1000},deviceScaleFactor:dpr});
 if(low)await context.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:4}));
 const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/tools/hytale/'))requests.push(r.url());});
 await page.addInitScript(()=>{window.zoomTiming={start:performance.now()};new MutationObserver(()=>{const c=document.querySelector('.leaflet-hytale-raster');if(!c)return;const t=window.zoomTiming,elapsed=()=>Math.round(performance.now()-t.start);if(!t.first&&+c.dataset.pages>0)t.first=elapsed();if(!t.trees&&+c.dataset.decorated>0)t.trees=elapsed();}).observe(document,{subtree:true,attributes:true,childList:true});});
 const start=performance.now();const origin=process.argv.find(x=>x.startsWith('--url='))?.slice(6)||(web?'http://localhost:3000':'http://127.0.0.1:5274');await page.goto(new URL(web?'/hytale/seeds?hytaleDebug=1':'/?hytaleDebug=1',origin).href,{waitUntil:'domcontentloaded',timeout:120000});
 if(!web){await page.getByRole('button',{name:'Herramientas',exact:true}).click();await page.getByText('Visor de semillas de Hytale',{exact:true}).click();}
 const ready=()=>page.waitForFunction(()=>[...document.querySelectorAll('[role=status]')].some(e=>e.textContent==='Mapa listo'||e.textContent?.startsWith('Vista general lista')),{},{timeout:180000});
 await ready();await page.waitForTimeout(200);
 const inspect=()=>page.evaluate(()=>({timing:window.zoomTiming,debug:structuredClone(window.__hytaleDiagnostics),canvas:{...document.querySelector('.leaflet-hytale-raster').dataset},status:[...document.querySelectorAll('[role=status]')].map(e=>e.textContent)}));
 const initial=await inspect();assert.ok(+initial.canvas.detail>0);if(!low)assert.ok(+initial.canvas.decorated>=60);
 const result={run,web,dpr,low,mobile,engine:await page.getByRole('combobox',{name:'Versión del mundo',includeHidden:true}).inputValue(),coldMs:Math.round(performance.now()-start),initial,stages:[],errors,requests};
 console.log(JSON.stringify({phase:'initial',run,web,dpr,low,coldMs:result.coldMs,first:initial.timing.first,trees:initial.timing.trees}));
 await page.screenshot({path:`${out}/zoom-new-${web?'web':'desktop'}-${dpr}-${low}-initial.png`});
 const pixelBefore=await page.locator('.leaflet-hytale-raster').evaluate(c=>c.toDataURL());
 if(mobile)await page.getByRole('tab',{name:'Configuración',exact:true}).click();
 await page.getByRole('checkbox',{name:'Árboles',exact:true}).uncheck();await page.waitForTimeout(120);
 const pixelAfter=await page.locator('.leaflet-hytale-raster').evaluate(c=>c.toDataURL());assert.notEqual(pixelAfter,pixelBefore,'Tree coverage never contributed pixels');
 await page.getByRole('checkbox',{name:'Árboles',exact:true}).check();await page.waitForTimeout(120);await ready();
 if(mobile){await page.getByRole('tab',{name:'Mapa',exact:true}).click();assert.equal(await page.locator('.leaflet-hytale-raster').count(),1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
 const keys=initial.debug.coverage.filter(p=>p.decorated).map(p=>p.key),zoomStart=performance.now();
 await page.locator('.leaflet-control-zoom-out').click();
 for(const delay of [300,800,2000]){await page.waitForTimeout(delay);const state=await inspect(),actual=new Set(state.debug.coverage.filter(p=>p.decorated).map(p=>p.key));for(const key of keys)assert.ok(actual.has(key),`Lost completed coverage ${key} after zoom-out`);result.stages.push({ms:Math.round(performance.now()-zoomStart),...state});}
 await ready();result.zoomOutReadyMs=Math.round(performance.now()-zoomStart);result.out=await inspect();
 console.log(JSON.stringify({phase:'zoom-out-ready',run,ms:result.zoomOutReadyMs}));
 await page.screenshot({path:`${out}/zoom-new-${web?'web':'desktop'}-${dpr}-${low}-out.png`});
 await page.evaluate(()=>{const warm=window.warmPerformance={intervals:[],longTasks:[],start:performance.now(),running:true};let last;const tick=now=>{if(last)warm.intervals.push(now-last);last=now;if(warm.running)requestAnimationFrame(tick);};requestAnimationFrame(tick);window.warmObserver=new PerformanceObserver(list=>{for(const e of list.getEntries())warm.longTasks.push(e.duration);});window.warmObserver.observe({type:'longtask'});const canvas=document.querySelector('.leaflet-hytale-raster');const observer=new MutationObserver(()=>{if(!warm.firstTransformMs&&canvas.style.transform){warm.firstTransformMs=performance.now()-warm.start;observer.disconnect();}});observer.observe(canvas,{attributes:true,attributeFilter:['style']});});
 const before=result.out.debug.counters,back=performance.now();await page.locator('.leaflet-control-zoom-in').click();await page.waitForTimeout(650);await ready();result.backMs=Math.round(performance.now()-back);result.back=await inspect();
 assert.equal(result.back.debug.counters.detailJobs,before.detailJobs,'Warm zoom generated detail again');assert.equal(result.back.debug.counters.overviewJobs,before.overviewJobs,'Warm zoom regenerated overview');
 await page.locator('.leaflet-control-zoom-in').click();await page.waitForTimeout(650);await ready();const close=await inspect();assert.equal(close.debug.counters.detailJobs,before.detailJobs);assert.equal(close.canvas.zoom,'2');
 result.warm=await page.evaluate(()=>{window.warmPerformance.running=false;window.warmObserver.disconnect();return window.warmPerformance;});
 await page.locator('.leaflet-control-zoom-out').click();await page.waitForTimeout(400);await page.locator('.leaflet-control-zoom-out').click();await page.waitForTimeout(400);await page.locator('.leaflet-control-zoom-out').click();await page.waitForTimeout(400);await page.locator('.leaflet-control-zoom-out').click();await page.waitForTimeout(650);await ready();
 result.far=await inspect();assert.equal(result.far.canvas.zoom,'-2');for(const key of keys)assert.ok(result.far.debug.coverage.some(p=>p.key===key&&p.decorated),'Completed trees lost at far zoom');
 if(process.argv.includes('--stress')){
  for(let i=0;i<5;i++){await page.locator('.leaflet-control-zoom-out').click();await page.waitForTimeout(320);}await ready();assert.equal((await inspect()).canvas.zoom,'-7');
  const farPixels=await page.locator('.leaflet-hytale-raster').evaluate(c=>c.toDataURL());await page.getByRole('checkbox',{name:'Árboles',exact:true}).uncheck();await page.waitForTimeout(120);assert.notEqual(await page.locator('.leaflet-hytale-raster').evaluate(c=>c.toDataURL()),farPixels,'Known canopy pixels disappeared at minimum zoom');await page.getByRole('checkbox',{name:'Árboles',exact:true}).check();await page.waitForTimeout(120);
  for(let i=0;i<9;i++){await page.locator('.leaflet-control-zoom-in').click();await page.waitForTimeout(320);}await ready();assert.equal((await inspect()).canvas.zoom,'2');
  for(const [x,z] of [[1200,800],[-1300,-900],[-300,16]]){await page.getByRole('textbox',{name:'Coordenada X',exact:true}).fill(String(x));await page.getByRole('textbox',{name:'Coordenada Z',exact:true}).fill(String(z));await page.getByRole('button',{name:'Ir',exact:true}).click();await page.waitForTimeout(320);}await ready();
  await page.getByRole('textbox',{name:'Semilla',exact:true}).fill('0');await page.getByRole('button',{name:'Ver mundo',exact:true}).click();await page.waitForTimeout(320);
  await page.getByRole('textbox',{name:'Semilla',exact:true}).fill('12345');await page.getByRole('button',{name:'Ver mundo',exact:true}).click();await page.waitForTimeout(500);await ready();
  result.stress={minZoom:-7,maxZoom:2,cancelledPans:2,cancelledSeedChange:true,final:await inspect()};
  await page.getByRole('button',{name:'Compartir',exact:true}).click();assert.ok((await page.getByRole('textbox',{name:'Compartir',exact:true}).inputValue()).includes(result.engine));
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 all.push(result);await fs.writeFile(`${out}/zoom-new-${web?'web':'desktop'}-${dpr}-${low}.json`,JSON.stringify(all,null,2));
 console.log(JSON.stringify({run,web,dpr,low,coldMs:result.coldMs,first:initial.timing.first,trees:initial.timing.trees,zoomOutReadyMs:result.zoomOutReadyMs,backMs:result.backMs,counters:result.far.debug.counters,errors,requests}));
 await context.close();
 }}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
