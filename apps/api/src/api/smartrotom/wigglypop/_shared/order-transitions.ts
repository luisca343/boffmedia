// The order state machine, as data. Pure: no Nest, no IO, so it carries no exception type and
// check-domain-errors has nothing to say about it. The services decide what to throw.
//
// Writes still go through WigglypopOrdersRepository.setStatusIf (a conditional UPDATE), so two
// racing calls cannot both win; this table only says which (from, to, actor) triples are legal.

export type OrderStatus =
  | 'escrow'
  | 'transferido'
  | 'completado'
  | 'cancelado'
  | 'revision';

export type OrderActor = 'buyer' | 'seller' | 'admin' | 'system';

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'escrow',
  'transferido',
  'completado',
  'cancelado',
  'revision',
];

// from -> to -> who may make that move.
//
//   buyer   escrow|transferido -> completado   confirms receipt. Also allowed straight from
//                                              escrow (D4): releasing your own money is the
//                                              safe direction and saves a stuck order when the
//                                              seller forgets «Ya lo he entregado».
//   seller  escrow -> transferido              «Ya lo he entregado».
//   either  escrow -> cancelado                refund; closed for good once transferido (RF-20).
//   either  transferido -> revision            opens an incident; money stays in escrow.
//   admin   revision -> completado|cancelado   Liberar al vendedor / Devolver al comprador.
//   system  the atomic saga's own moves (finalizeAtomicOrder), never reachable from a route.
export const ORDER_TRANSITIONS: Readonly<
  Record<OrderStatus, Partial<Record<OrderStatus, readonly OrderActor[]>>>
> = {
  escrow: {
    transferido: ['seller', 'system'],
    completado: ['buyer'],
    cancelado: ['buyer', 'seller', 'system'],
  },
  transferido: {
    completado: ['buyer', 'system'],
    revision: ['buyer', 'seller', 'system'],
    cancelado: ['system'],
  },
  revision: {
    completado: ['admin', 'system'],
    cancelado: ['admin', 'system'],
  },
  completado: {},
  cancelado: {},
};

export function canTransition(
  from: string,
  to: string,
  actor: OrderActor,
): boolean {
  const row = ORDER_TRANSITIONS[from as OrderStatus];
  const actors = row?.[to as OrderStatus];
  return !!actors && actors.includes(actor);
}
