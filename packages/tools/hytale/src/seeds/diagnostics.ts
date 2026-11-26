/** Opt-in local diagnostics. No network/telemetry or per-frame history allocation. */
export interface HytaleDiagnostics {
  counters: Record<string, number>;
  coverage: { key: string; x0: number; z0: number; span: number; decorated: boolean }[];
  pages: { key: string; preview: boolean; trees: boolean }[];
}
let state: HytaleDiagnostics | undefined;
export function enableDiagnostics(): void {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hytaleDebug') === '1') {
    state = { counters: {}, coverage: [], pages: [] };
    (window as unknown as { __hytaleDiagnostics: HytaleDiagnostics }).__hytaleDiagnostics = state;
  }
}
export function count(name: string, amount = 1): void {
  if (state) state.counters[name] = (state.counters[name] || 0) + amount;
}
export function diagnostics(): HytaleDiagnostics | undefined { return state; }
