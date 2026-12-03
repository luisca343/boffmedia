export interface HytaleViewState { engine: string; seed: string; x: number; z: number; zoom: number; mode: 'biome' | 'zone' | 'terrain'; }
export const DEFAULT_VIEW: HytaleViewState = { engine: '', seed: '12345', x: 0, z: 0, zoom: 1, mode: 'terrain' };

export function parseViewState(hash: string): HytaleViewState {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const number = (key: string, fallback: number, min: number, max: number) => {
    const raw = params.get(key);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) && value >= min && value <= max ? value : fallback;
  };
  const mode = params.get('mode');
  return { engine: params.get('engine') || '', seed: params.get('seed') || DEFAULT_VIEW.seed, x: number('x', 0, -2000000, 2000000), z: number('z', 0, -2000000, 2000000), zoom: number('zoom', DEFAULT_VIEW.zoom, -7, 2), mode: mode === 'zone' || mode === 'terrain' || mode === 'biome' ? mode : DEFAULT_VIEW.mode };
}
export function encodeViewState(state: HytaleViewState): string {
  return new URLSearchParams({ engine: state.engine, seed: state.seed, x: String(Math.round(state.x)), z: String(Math.round(state.z)), zoom: String(state.zoom), mode: state.mode }).toString();
}
export function normalizeSeed(input: string): string | null {
  const text = input.trim();
  if (!/^-?\d{1,19}$/.test(text)) return null;
  const value = BigInt(text);
  return value >= BigInt('-9223372036854775808') && value <= BigInt('9223372036854775807') ? value.toString() : null;
}
