// Exact unsigned 64-bit mixing represented as two 32-bit words. The hot cell
// path only needs the low 32 result bits; avoid BigInt and temporary pair objects.
let lo=0,hi=0;
const M1L=0x1ce4e5b9,M1H=0xbf58476d,M2L=0x133111eb,M2H=0x94d049bb;
function multiply(bl,bh){
 const al=lo,a0=al&65535,a1=al>>>16,b0=bl&65535,b1=bl>>>16;
 const carry=a1*b1+Math.floor((a1*b0+a0*b1+((a0*b0)>>>16))/65536);
 hi=(carry+Math.imul(hi,bl)+Math.imul(al,bh))|0;
 lo=Math.imul(al,bl);
}
function mix(){
 lo^=(lo>>>30)^(hi<<2);hi^=hi>>>30;multiply(M1L,M1H);
 lo^=(lo>>>27)^(hi<<5);hi^=hi>>>27;multiply(M2L,M2H);
 lo^=(lo>>>31)^(hi<<1);hi^=hi>>>31;
}
const SIZE=16384,MASK=SIZE-1;
const keys=new Int32Array(SIZE),lows=new Int32Array(SIZE),highs=new Int32Array(SIZE),used=new Uint8Array(SIZE);
function component(value){
 const index=Math.imul(value,0x9e3779b1)&MASK;
 if(used[index]&&keys[index]===value){lo=lows[index];hi=highs[index];return;}
 lo=value|0;hi=value<0?-1:0;mix();
 used[index]=1;keys[index]=value;lows[index]=lo;highs[index]=hi;
}
/** Same low bits as HashUtil.rehash(long,long[,long]) for signed-int inputs. */
export function rehash32(a,b,c){
 component(a);
 lo=(lo>>>30)^(hi<<2)^a;hi=(hi>>>30)^(a>>31);multiply(M1L,M1H);
 let firstLo=lo,firstHi=hi;component(b);
 if(c!==undefined){
  lo=(lo>>>27)^(hi<<5)^firstLo;hi=(hi>>>27)^firstHi;multiply(M2L,M2H);
  firstLo=lo;firstHi=hi;component(c);
 }
 lo=(lo>>>31)^(hi<<1)^firstLo;hi=(hi>>>31)^firstHi;mix();
 return lo>>>0;
}
