import { validate, period } from './reward';
const example = {
  contrato: 'hecho-mision',
  version: 1,
  servidor: '00000000-0000-4000-8000-0000000000aa',
  clave: 'w2:00000000-0000-4000-8000-000000000001:vw.rotom',
  campana: 'w2',
  jugador: '00000000-0000-4000-8000-000000000001',
  mision: 'vw.rotom',
  etapa: 'vw.rotom.8',
  periodo: null,
  terminada_en: 1798700000000,
  regla: {
    version: 1,
    huella: '0411edc838029e3aa5caa167260e196dd47f827348079650447a20d84232ce19',
    premios: [{ tipo: 'app', app: 'pc' }],
  },
};
it('accepts the canonical Wingull rule and refuses altered facts', () => {
  expect(validate(example, example.servidor)).toEqual(example);
  for (const patch of [
    { clave: 'x' },
    { etapa: 'vw.otro.8' },
    { extra: true },
    { regla: { ...example.regla, version: 2 } },
  ])
    expect(() =>
      validate({ ...example, ...patch }, example.servidor),
    ).toThrow();
});
it('PT-26 rejects a different deployment', () =>
  expect(() => validate(example, example.jugador)).toThrow('Forbidden'));
it('resets at 06:00 Madrid even in summer', () => {
  expect(period(Date.parse('2026-06-01T03:59Z'), true)).toBe('W2026-05-25');
  expect(period(Date.parse('2026-06-01T04:00Z'), true)).toBe('W2026-06-01');
  expect(period(Date.parse('2026-12-01T04:59Z'), false)).toBe('D2026-11-30');
});
