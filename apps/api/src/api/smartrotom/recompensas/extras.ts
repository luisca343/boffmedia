import type { Fact } from './reward';

type Base = { clave: string; nombre: string };
export type Extra = Base &
  (
    | { tipo: 'titulo' }
    | { tipo: 'objeto'; item: string; cantidad: number }
    | { tipo: 'dinero'; cantidad: number }
  );
export type CatalogEntry = {
  servidor: string;
  campana: string;
  mision: string;
  huella: string;
  premios: readonly Extra[];
};

// Approval lives in server code. A hash supplied with the fact is not approval.
const approved: readonly CatalogEntry[] = [];

export function planExtras(
  f: Fact,
  catalog = approved,
): readonly Extra[] | null {
  const extras = f.regla.premios.filter((p) => p.tipo !== 'app');
  if (!extras.length) return [];
  if (
    f.periodo !== null ||
    f.etapa !== f.mision + '.entrega' ||
    f.final !== undefined
  )
    return null;
  const matches = catalog.filter(
    (x) =>
      x.servidor === f.servidor &&
      x.campana === f.campana &&
      x.mision === f.mision &&
      x.huella === f.regla.huella,
  );
  if (matches.length !== 1) return null;
  const lines = matches[0].premios;
  if (
    lines.length !== extras.length ||
    lines.filter((p) => p.tipo === 'dinero').length > 1
  )
    return null;
  for (const [i, p] of lines.entries()) {
    if (
      p.tipo !== extras[i].tipo ||
      p.clave !== extras[i].clave ||
      !p.nombre.trim() ||
      p.nombre.length > 64
    )
      return null;
    if (
      p.tipo !== 'titulo' &&
      (!Number.isSafeInteger(p.cantidad) || p.cantidad < 1)
    )
      return null;
    if (
      p.tipo === 'objeto' &&
      (!/^[a-z0-9_-]+:[a-z0-9_/-]+$/.test(p.item) ||
        p.item === 'minecraft:air' ||
        p.item.length > 256 ||
        p.cantidad > 64)
    )
      return null;
  }
  return lines;
}
