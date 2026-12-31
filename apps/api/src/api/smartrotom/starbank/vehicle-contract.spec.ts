import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { vehicleRequest, vehicleTransfer } from './vehicle-contract';
import { TransactionType } from './enums/transaction-type.enum';

jest.mock('@/config/env', () => ({
  env: {
    MC_WORLD: '12345678-0000-4000-8000-000000000000',
    STARBANK_VEHICLE_SERVER: '12345678-0000-4000-8000-000000000000',
  },
}));

const charge = {
  server: '12345678-0000-4000-8000-000000000000',
  uuid: '12345678-0000-4000-8000-000000000001',
  operationId: '12345678-0000-4000-8000-000000000002',
  orderId: '12345678-0000-4000-8000-000000000003',
  model: 'luxon',
  finish: '_ocean',
  kind: 'PURCHASE',
  plate: 'TRS 0001',
  amount: 32000,
};

describe('vehicle bank contract', () => {
  it('uses the same fingerprint input after a retry with reordered fields', () => {
    const reordered = Object.fromEntries(Object.entries(charge).reverse());
    const parsed = vehicleRequest('settle', charge);
    expect(JSON.stringify(vehicleRequest('settle', reordered))).toBe(
      JSON.stringify(parsed),
    );
    expect(vehicleTransfer(parsed, false)).toEqual({
      amount: 32000,
      reason: 'Compra de Luxon · TRS 0001',
      type: TransactionType.COMPRA,
    });
    expect(vehicleTransfer(parsed, true).type).toBe(
      TransactionType.TRANSFERENCIA,
    );
  });
  it.each([
    { amount: -1 },
    { amount: '32000' },
    { amount: 0.1 },
    { amount: 2 ** 53 },
    { price: 10 },
    { plate: 'TRS 0125' },
    { finish: '' },
    { kind: 'REFUND' },
  ])('rejects malformed or additional fields %j', (patch) => {
    expect(() => vehicleRequest('settle', { ...charge, ...patch })).toThrow(
      BadRequestException,
    );
  });
  it('cannot supply an amount or a target account for a refund', () => {
    const refund = {
      server: charge.server,
      originalOperationId: charge.operationId,
      operationId: charge.orderId,
    };
    expect(vehicleRequest('refund', refund)).toEqual(refund);
    expect(() => vehicleRequest('refund', { ...refund, amount: 1 })).toThrow(
      BadRequestException,
    );
    expect(() => vehicleRequest('refund', { ...refund, account: 1 })).toThrow(
      BadRequestException,
    );
  });
  it('rejects a different deployment even on read', () => {
    expect(() =>
      vehicleRequest('receipt', {
        server: charge.uuid,
        operationId: charge.operationId,
      }),
    ).toThrow(ForbiddenException);
  });
});
