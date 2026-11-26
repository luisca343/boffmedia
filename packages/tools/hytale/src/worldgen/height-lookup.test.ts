import{expect,it}from'vitest';
// @ts-expect-error Internal ES numerical module.
import{heightLookup}from'./height-lookup.mjs';
it('inverts arbitrary non-monotonic threshold curves without changing the selected height',()=>{
 let state=987654321;const next=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return(state>>>0)/4294967295;};
 for(let n=0;n<100;n++){
  const values=Float32Array.from({length:256},()=>next());values[200]=1;
  const lookup=heightLookup(values,255);
  for(const noise of [-1,0,.5,1,2,...values,...Array.from({length:100},next)]){
   let expected=0;for(let y=255;y>0;y--)if(values[y]>noise||values[y]===1){expected=y;break;}
   expect(lookup(noise)).toBe(expected);
  }
 }
});
