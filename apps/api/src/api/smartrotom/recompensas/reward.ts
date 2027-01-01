import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { z } from 'zod';

const uuid = z.string().regex(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/);
const key = z.string().regex(/^[a-z0-9_-]{1,64}$/);
const mission = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(?:\.[a-z0-9_-]+)+$/);
const fact = z.strictObject({
  contrato: z.literal('hecho-mision'),
  version: z.literal(1),
  servidor: uuid,
  jugador: uuid,
  campana: z.string().regex(/^[a-z0-9]{1,16}$/),
  clave: z.string().max(140),
  mision: mission,
  etapa: mission,
  final: key.optional(),
  periodo: z.string().nullable(),
  terminada_en: z.int().positive().max(8640000000000000),
  regla: z.strictObject({
    version: z.int().positive(),
    huella: z.string().regex(/^[0-9a-f]{64}$/),
    premios: z
      .array(
        z.discriminatedUnion('tipo', [
          z.strictObject({ app: key, tipo: z.literal('app') }),
          z.strictObject({
            clave: key.max(60),
            tipo: z.enum(['titulo', 'objeto', 'dinero']),
          }),
        ]),
      )
      .min(1)
      .max(8),
  }),
});
export type Fact = z.infer<typeof fact>;
export type Line = {
  premio: string;
  estado: 'concedido' | 'ya_tenido' | 'sin_sitio';
};
export function period(ms: number, weekly: boolean) {
  const values = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    hourCycle: 'h23',
    hour: '2-digit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(ms);
  const n = (type: string) =>
    Number(values.find((v) => v.type === type)?.value);
  const d = new Date(
    Date.UTC(n('year'), n('month') - 1, n('day') - (n('hour') < 6 ? 1 : 0)),
  );
  if (weekly) d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return (weekly ? 'W' : 'D') + d.toISOString().slice(0, 10);
}
export function validate(raw: unknown, server: string) {
  const parsed = fact.safeParse(raw);
  if (!parsed.success) throw new BadRequestException();
  const f = parsed.data;
  if (server !== f.servidor) throw new ForbiddenException();
  const {
    mision,
    regla: { premios, version, huella },
  } = f;
  const expected = [
    f.campana,
    f.jugador,
    mision,
    ...(f.periodo === null ? [] : [f.periodo]),
  ].join(':');
  const hash = createHash('sha256')
    .update(
      JSON.stringify({
        mision,
        premios: premios.map((p) =>
          p.tipo === 'app'
            ? { app: p.app, tipo: p.tipo }
            : { clave: p.clave, tipo: p.tipo },
        ),
        version,
      }),
    )
    .digest('hex');
  if (
    expected !== f.clave ||
    !f.etapa.startsWith(mision + '.') ||
    hash !== huella ||
    new Set(
      premios.map((p) => p.tipo + ':' + (p.tipo === 'app' ? p.app : p.clave)),
    ).size !== premios.length ||
    (f.periodo !== null &&
      f.periodo !== period(f.terminada_en, f.periodo.startsWith('W')))
  )
    throw new BadRequestException();
  return f;
}
export function receipt(
  server: string,
  clave: string,
  lineas: Line[],
  motivo?: 'revision' | 'sin_perfil',
) {
  return {
    contrato: 'recibo',
    version: 1,
    servidor: server,
    clave,
    lineas,
    ...(motivo ? { estado: 'retenido', motivo } : { estado: 'resuelto' }),
  };
}
