import { env } from '@/config/env';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { TransactionType } from './enums/transaction-type.enum';

export class CanonicalRefundConflict extends ConflictException {
  constructor(readonly canonicalOperationId: string) {
    super({ canonicalOperationId });
  }
}

export type Lookup = { server: string; operationId: string };
export type Refund = Lookup & { originalOperationId: string };
export type Charge = Lookup & {
  orderId: string;
  uuid: string;
  kind: 'PURCHASE' | 'REGISTRATION' | 'PAINT';
  model: string;
  finish: string;
  plate: string;
  amount: number;
};

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const v4 =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const keys = {
  ready: ['server'],
  receipt: ['server', 'operationId'],
  refund: ['server', 'operationId', 'originalOperationId'],
  settle: [
    'server',
    'operationId',
    'orderId',
    'uuid',
    'kind',
    'model',
    'finish',
    'plate',
    'amount',
  ],
};

export function vehicleRequest<T extends keyof typeof keys>(
  route: T,
  raw: unknown,
) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new BadRequestException();
  const data = raw as Record<string, unknown>;
  const fields = keys[route];
  if (Object.keys(data).length !== fields.length)
    throw new BadRequestException();
  for (const field of fields) {
    const value = data[field];
    if (
      !Object.prototype.hasOwnProperty.call(data, field) ||
      (field === 'amount'
        ? typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1
        : typeof value !== 'string')
    )
      throw new BadRequestException();
  }
  const d = raw as Charge & Refund;
  if (!uuid.test(d.server) || (route !== 'ready' && !v4.test(d.operationId)))
    throw new BadRequestException();
  if (
    route === 'refund' &&
    (!v4.test(d.originalOperationId) || d.operationId === d.originalOperationId)
  )
    throw new BadRequestException();
  if (
    route === 'settle' &&
    (!v4.test(d.orderId) ||
      !uuid.test(d.uuid) ||
      !['PURCHASE', 'REGISTRATION', 'PAINT'].includes(d.kind) ||
      !/^[a-z0-9_]{1,48}$/.test(d.model) ||
      !/^[a-z0-9_.-]{1,80}$/.test(d.finish) ||
      !/^TRS [0-9]{4}$/.test(d.plate) ||
      ['0000', '0125', '0412', '0416', '0472', '0903', '1990'].includes(
        d.plate.slice(4),
      ))
  )
    throw new BadRequestException();
  // GameServerAuthGuard authenticates the bearer. Also bind this bank to one deployment.
  if (d.server !== env.STARBANK_VEHICLE_SERVER || d.server !== env.MC_WORLD)
    throw new ForbiddenException();
  return Object.fromEntries(fields.map((k) => [k, data[k]])) as unknown as {
    ready: Pick<Lookup, 'server'>;
    receipt: Lookup;
    refund: Refund;
    settle: Charge;
  }[T];
}

export function vehicleTransfer(c: Charge, refund: boolean) {
  const title = {
    PURCHASE: 'Compra',
    REGISTRATION: 'Matriculación',
    PAINT: 'Pintura',
  }[c.kind];
  const model = c.model.charAt(0).toUpperCase() + c.model.slice(1);
  return {
    amount: c.amount,
    reason:
      (refund ? 'Devolución · ' : '') +
      title +
      ' de ' +
      model +
      ' · ' +
      c.plate,
    type: refund
      ? TransactionType.TRANSFERENCIA
      : c.kind === 'REGISTRATION'
        ? TransactionType.TASA
        : TransactionType.COMPRA,
  };
}
