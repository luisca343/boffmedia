import { afterEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ tile: vi.fn() }));
vi.mock('./client', () => ({ hytaleClient: mock }));
import { HytaleTileSource } from './tile-source';
afterEach(() => vi.resetAllMocks());
describe('map lifecycle', () => {
  it('forwards partial decorations without publishing them as completed cached tiles',async()=>{
    const partial={schema:1,engine:'progress-test',x0:0,z0:0,samples:16,step:1,palette:[],biome:new Uint16Array(324),surfaceY:new Int32Array(324),fluid:new Uint8Array(324),treeProgress:.5};
    const final={...partial,treeProgress:1},show=vi.fn();let finish!:(value:unknown)=>void;
    mock.tile.mockImplementation((_request,_signal,_preview,onProgress)=>{onProgress(partial);return new Promise(resolve=>{finish=resolve;});});
    const source=new HytaleTileSource({engine:'progress-test',seed:'0'}),pending=source.load(0,0,1,new AbortController().signal,16,false,show);
    expect(show).toHaveBeenCalledWith(partial);expect(source.peek(0,0,1,16)).toBeUndefined();
    finish(final);expect(await pending).toBe(final);expect(source.peek(0,0,1,16)).toBe(final);source.dispose();
  });
  it('crops exact zoomed-in detail from cached grids, including negative-coordinate neighbour rings',async()=>{
    const parent={schema:1,engine:'crop-test',x0:-64,z0:0,samples:64,step:1,palette:[],biome:new Uint16Array(66*66),surfaceY:Int32Array.from({length:66*66},(_,i)=>i),fluid:new Uint8Array(66*66),treeY:Int32Array.from({length:66*66},(_,i)=>i+10),treeColor:new Uint32Array(66*66).fill(0x407020)};
    mock.tile.mockResolvedValue(parent);
    const source=new HytaleTileSource({engine:'crop-test',seed:'0'});
    await source.load(-1,0,1,new AbortController().signal,64);
    const child=source.peek(-1,0,1,32)!;
    expect(child.x0).toBe(-32);expect(child.z0).toBe(0);
    expect(child.surfaceY).toHaveLength(34*34);
    expect(child.surfaceY[0]).toBe(parent.surfaceY[32]);
    expect(child.surfaceY[33*34+33]).toBe(parent.surfaceY[33*66+65]);
    expect(child.treeY?.[33*34+33]).toBe(parent.treeY[33*66+65]);
    expect(child.treeColor?.[0]).toBe(0x407020);
    await source.load(-1,0,1,new AbortController().signal,32);
    expect(mock.tile).toHaveBeenCalledTimes(1);
    source.dispose();
  });
  it('reuses explored detail across remounts without mixing seeds or preview quality',async()=>{
    const tile={schema:1,engine:'cache-test',x0:0,z0:0,samples:16,step:1,palette:[],biome:new Uint16Array(324),surfaceY:new Int32Array(324),fluid:new Uint8Array(324)};
    mock.tile.mockResolvedValue(tile);
    const first=new HytaleTileSource({engine:'cache-test',seed:'12345'});
    await first.load(0,0,1,new AbortController().signal,16);first.dispose();
    const second=new HytaleTileSource({engine:'cache-test',seed:'12345'});
    expect(second.peek(0,0,1,16)).toBe(tile);
    await second.load(0,0,1,new AbortController().signal,16);
    expect(mock.tile).toHaveBeenCalledTimes(1);
    await second.load(0,0,1,new AbortController().signal,16,true);
    await new HytaleTileSource({engine:'cache-test',seed:'0'}).load(0,0,1,new AbortController().signal,16);
    expect(mock.tile).toHaveBeenCalledTimes(3);
    second.dispose();
  });
  it('cancels both queued and active map work when the world is replaced', async () => {
    const signals: AbortSignal[] = [];
    mock.tile.mockImplementation((_request, signal: AbortSignal) => new Promise((_resolve, reject) => {
      signals.push(signal);
      signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError')), { once: true });
    }));
    const source = new HytaleTileSource({ engine: 'test', seed: '0' });
    const first = source.load(0,0,16,new AbortController().signal);
    const second = source.load(1,0,16,new AbortController().signal);
    const rejected = Promise.all([expect(first).rejects.toMatchObject({ name: 'AbortError' }), expect(second).rejects.toMatchObject({ name: 'AbortError' })]);
    source.dispose(); await rejected;
    expect(signals.every(signal => signal.aborted)).toBe(true);
    await expect(source.load(2,0,16,new AbortController().signal)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
