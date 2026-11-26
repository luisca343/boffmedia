import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLIENT_ENGINES } from './engines.generated';

const mock = vi.hoisted(() => ({ load: vi.fn(), tile: vi.fn(), world: vi.fn(), inspect: vi.fn(), cancel: vi.fn() }));
vi.mock('comlink', () => ({ wrap: () => mock, transfer: (value: unknown) => value, proxy: (value: unknown) => value }));
vi.mock('./engine-source', () => ({ loadEngineBytes: async () => new Uint8Array([1,2,3]) }));
import { HytalePool } from './pool';

class TestWorker extends EventTarget {
  static instances: TestWorker[] = [];
  terminate = vi.fn();
  constructor() { super(); TestWorker.instances.push(this); }
}
const request = { engine: CLIENT_ENGINES[0].id, seed: '12345', tileX: 0, tileZ: 0, samples: 16 as const, step: 16 as const };
const pools: HytalePool[] = [];
function pool() { const value = new HytalePool(1); pools.push(value); return value; }
beforeEach(() => { vi.stubGlobal('Worker', TestWorker); TestWorker.instances = []; vi.clearAllMocks(); mock.load.mockResolvedValue(undefined); mock.cancel.mockResolvedValue(undefined); });
afterEach(() => { for (const item of pools.splice(0)) item.dispose(); vi.unstubAllGlobals(); });

describe('local generation scheduling', () => {
  it('keeps nearby tiles in one worker sector and steals work when that sector is exhausted',async()=>{
    const finish=new Map<number,(value:unknown)=>void>();
    mock.tile.mockImplementation(req=>new Promise(resolve=>finish.set(req.tileX,resolve)));
    const local=new HytalePool(2);pools.push(local);
    const a=local.tile(request),b=local.tile({...request,tileX:-1});
    await vi.waitFor(()=>expect(mock.tile).toHaveBeenCalledTimes(2));
    const positive=local.tile({...request,tileX:1}),negative=local.tile({...request,tileX:-2});
    finish.get(0)!({});await vi.waitFor(()=>expect(mock.tile).toHaveBeenCalledTimes(3));
    expect(mock.tile.mock.calls[2][0].tileX).toBe(-2);
    finish.get(-2)!({});await vi.waitFor(()=>expect(mock.tile).toHaveBeenCalledTimes(4));
    expect(mock.tile.mock.calls[3][0].tileX).toBe(1);
    finish.get(1)!({});finish.get(-1)!({});await Promise.all([a,b,positive,negative]);
  });
  it('ignores late progress after active work is cancelled',async()=>{
    let finish!:(value:unknown)=>void,progress!:(value:unknown)=>Promise<void>;
    mock.tile.mockImplementation((_request,_preview,_id,onProgress)=>{progress=onProgress;return new Promise(resolve=>{finish=resolve;});});
    const local=pool(),cancel=new AbortController(),show=vi.fn(),active=local.tile(request,cancel.signal,false,show);
    await vi.waitFor(()=>expect(mock.tile).toHaveBeenCalledTimes(1));await progress({treeProgress:.25});expect(show).toHaveBeenCalledTimes(1);
    const rejection=expect(active).rejects.toMatchObject({name:'AbortError'});cancel.abort();await rejection;
    await progress({treeProgress:.75});expect(show).toHaveBeenCalledTimes(1);finish({});
  });
  it('removes cancelled queued work and reprioritizes tiles after a pan', async () => {
    let finish!: (value: unknown) => void;
    mock.tile.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValue({});
    const local = pool();
    const active = local.tile(request);
    await vi.waitFor(() => expect(mock.tile).toHaveBeenCalledTimes(1));
    const cancel = new AbortController();
    const cancelled = local.tile({ ...request, tileX: 3 }, cancel.signal);
    const rejection = expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
    cancel.abort(); await rejection;
    const nearOld = local.tile({ ...request, tileX: 1 });
    const nearNew = local.tile({ ...request, tileX: 100 });
    local.setFocus(100 * 256, 0);
    finish({}); await Promise.all([active, nearOld, nearNew]);
    expect(mock.tile.mock.calls.map(call => call[0].tileX)).toEqual([0, 100, 1]);
    expect(mock.load).toHaveBeenCalledWith(request.engine, CLIENT_ENGINES[0].kernelHash, expect.any(ArrayBuffer));
  });
  it('discards late results from aborted jobs and rejects pending work on worker failure', async () => {
    let finish!: (value: unknown) => void;
    mock.tile.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const local = pool(), cancel = new AbortController();
    const active = local.tile(request, cancel.signal);
    await vi.waitFor(() => expect(mock.tile).toHaveBeenCalledTimes(1));
    const rejection = expect(active).rejects.toMatchObject({ name: 'AbortError' });
    cancel.abort(); await rejection; finish({});
    expect(mock.cancel).toHaveBeenCalledWith(expect.any(Number));
    const pending = local.world({ engine: request.engine, seed: '0' });
    const failed = expect(pending).rejects.toBeInstanceOf(Error);
    TestWorker.instances[0].dispatchEvent(new Event('error'));
    await failed;
    expect(local.isDisposed).toBe(true);
    expect(TestWorker.instances[0].terminate).toHaveBeenCalled();
  });
  it('interleaves nearby detail before distant previews while keeping nearby previews first',async()=>{
    let finish!: (value: unknown) => void;
    mock.tile.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;})).mockResolvedValue({});
    const local=pool(),active=local.tile(request);
    await vi.waitFor(()=>expect(mock.tile).toHaveBeenCalledTimes(1));
    const detail=local.tile({...request,tileX:1});
    const preview=local.tile({...request,tileX:100},undefined,true);
    const nearPreview=local.tile({...request,tileX:0},undefined,true);
    local.setFocus(0,0);finish({});await Promise.all([active,detail,preview,nearPreview]);
    expect(mock.tile.mock.calls.map(call=>[call[0].tileX,call[1]])).toEqual([[0,false],[0,true],[1,false],[100,true]]);
  });
});
