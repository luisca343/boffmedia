import {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  OrderActor,
  canTransition,
} from './order-transitions';

const ACTORS: OrderActor[] = ['buyer', 'seller', 'admin', 'system'];

// Written out by hand, not derived from the table, so the table cannot excuse itself.
const ALLOWED: Array<[string, string, OrderActor]> = [
  ['escrow', 'transferido', 'seller'],
  ['escrow', 'transferido', 'system'],
  ['escrow', 'completado', 'buyer'],
  ['escrow', 'cancelado', 'buyer'],
  ['escrow', 'cancelado', 'seller'],
  ['escrow', 'cancelado', 'system'],
  ['transferido', 'completado', 'buyer'],
  ['transferido', 'completado', 'system'],
  ['transferido', 'revision', 'buyer'],
  ['transferido', 'revision', 'seller'],
  ['transferido', 'revision', 'system'],
  ['transferido', 'cancelado', 'system'],
  ['revision', 'completado', 'admin'],
  ['revision', 'completado', 'system'],
  ['revision', 'cancelado', 'admin'],
  ['revision', 'cancelado', 'system'],
];

describe('order transitions', () => {
  it('allows exactly the pairs in the state machine', () => {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        for (const actor of ACTORS) {
          const expected = ALLOWED.some(
            ([f, t, a]) => f === from && t === to && a === actor,
          );
          expect({
            from,
            to,
            actor,
            ok: canTransition(from, to, actor),
          }).toEqual({ from, to, actor, ok: expected });
        }
      }
    }
  });

  it('closes cancel once the order is transferido or in revision (RF-20)', () => {
    for (const from of ['transferido', 'revision']) {
      for (const actor of ['buyer', 'seller', 'admin'] as OrderActor[]) {
        expect(canTransition(from, 'cancelado', actor)).toBe(
          from === 'revision' && actor === 'admin',
        );
      }
    }
  });

  it('only an admin resolves a revision; neither party can pay or refund it', () => {
    expect(canTransition('revision', 'completado', 'buyer')).toBe(false);
    expect(canTransition('revision', 'completado', 'seller')).toBe(false);
    expect(canTransition('revision', 'cancelado', 'buyer')).toBe(false);
    expect(canTransition('revision', 'cancelado', 'seller')).toBe(false);
  });

  it('treats completado and cancelado as terminal', () => {
    expect(ORDER_TRANSITIONS.completado).toEqual({});
    expect(ORDER_TRANSITIONS.cancelado).toEqual({});
  });

  it('refuses unknown states', () => {
    expect(canTransition('nope', 'completado', 'buyer')).toBe(false);
    expect(canTransition('escrow', 'nope', 'buyer')).toBe(false);
  });
});
