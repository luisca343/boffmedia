export type Delivery =
  | { estado: 'pendiente' }
  | {
      estado: 'confirmada';
      ref?: string;
      lineas: {
        app: string;
        estado: 'concedido' | 'sin_sitio' | 'ya_tenido';
      }[];
    };

export function readDelivery(value: unknown): Delivery | undefined {
  if (!value || typeof value !== 'object' || !('estado' in value))
    return undefined;
  if (value.estado === 'pendiente') return { estado: 'pendiente' };
  if (
    value.estado !== 'confirmada' ||
    !('lineas' in value) ||
    !Array.isArray(value.lineas) ||
    value.lineas.length > 64
  )
    return undefined;
  const ref =
    'ref' in value &&
    typeof value.ref === 'string' &&
    /^[a-f0-9]{64}$/.test(value.ref)
      ? value.ref
      : undefined;
  if (!ref && !value.lineas.length) return undefined;
  const apps = new Set<string>();
  const lineas: Extract<Delivery, { estado: 'confirmada' }>['lineas'] = [];
  for (const line of value.lineas) {
    if (
      typeof line?.app !== 'string' ||
      !/^[a-z0-9_-]{1,64}$/.test(line.app) ||
      apps.has(line.app) ||
      !['concedido', 'sin_sitio', 'ya_tenido'].includes(line.estado)
    )
      return undefined;
    apps.add(line.app);
    lineas.push({ app: line.app, estado: line.estado });
  }
  return { estado: 'confirmada', lineas, ...(ref ? { ref } : {}) };
}
