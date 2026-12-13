import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { ActorContext } from '@api/_utils/auth/actor';
import { JusticiaService } from './justicia.service';

const PLAYER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const REACHED = 'reached business logic';

const NO_IDENTITY: ActorContext = { serverAuthed: false };
const SELF: ActorContext = { serverAuthed: false, mcUuid: PLAYER };
const SERVER: ActorContext = { serverAuthed: true };

// The first repository read after the ownership gate throws a sentinel: seeing it
// proves the request got past the gate, without faking the rest of the flow.
function build() {
  const hacienda = {
    findMulta: jest.fn().mockRejectedValue(new Error(REACHED)),
  };
  const service = new JusticiaService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    {} as any,
    hacienda as any,
    { findUsernames: jest.fn() } as any,
    { log: jest.fn() } as any,
    {} as any,
    { emit: jest.fn() } as any,
    { notify: jest.fn() } as any,
  );
  return { service, hacienda };
}

const apelacion = { playerUuid: PLAYER, multaId: 7, reason: 'unfair' };

describe('JusticiaService.createApelacion — actor identity', () => {
  it('a session without mcUuid is 403 ACTOR_NOT_SELF', async () => {
    const { service, hacienda } = build();
    const err = await service
      .createApelacion(apelacion as any, NO_IDENTITY)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(hacienda.findMulta).not.toHaveBeenCalled();
  });

  it('a linked user appealing their own fine is allowed', async () => {
    const { service } = build();
    await expect(
      service.createApelacion(apelacion as any, SELF),
    ).rejects.toThrow(REACHED);
  });

  it('the game server is allowed', async () => {
    const { service } = build();
    await expect(
      service.createApelacion(apelacion as any, SERVER),
    ).rejects.toThrow(REACHED);
  });
});

// ---- Appeal rules, reviewer rule and refund key ----

const OTHER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const OFFICER = 'cccccccc-3333-4333-8333-cccccccccccc';
const DAY = 24 * 60 * 60 * 1000;

function fine(over: Record<string, unknown> = {}) {
  return {
    id: 7,
    code: 'MUL-1',
    playerUuid: PLAYER,
    amount: 500,
    status: 'pending',
    issuedByUuid: OFFICER,
    paidAt: null,
    ...over,
  };
}

function buildFull(multa: unknown, existingAppeal: unknown = null) {
  const justicia = {
    findApelacionByMulta: jest.fn().mockResolvedValue(existingAppeal),
    createApelacion: jest.fn().mockResolvedValue({ id: 3, code: 'APE-1' }),
    findApelacion: jest.fn(),
    resolveApelacion: jest.fn().mockResolvedValue(undefined),
  };
  const hacienda = {
    findMulta: jest.fn().mockResolvedValue(multa),
    cancelMulta: jest.fn().mockResolvedValue(undefined),
  };
  const treasury = { debit: jest.fn().mockResolvedValue(99) };
  const auditoria = { log: jest.fn() };
  const appealRow = {
    id: 3,
    code: 'APE-1',
    multaId: 7,
    playerUuid: PLAYER,
    status: 'pending',
    grounds: 'g',
    reviewerUuid: null,
    decision: null,
    resolvedAt: null,
    refundTxId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  justicia.findApelacion.mockResolvedValue(appealRow);
  const notices = { notify: jest.fn() };
  const service = new JusticiaService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    justicia as any,
    hacienda as any,
    { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
    auditoria as any,
    treasury as any,
    { emit: jest.fn() } as any,
    notices as any,
  );
  return { service, justicia, hacienda, treasury, notices };
}

describe('JusticiaService.createApelacion — rules', () => {
  const dto = { playerUuid: PLAYER, multaId: 7, grounds: 'unfair' } as any;

  it("appealing another player's fine is 403 ACTOR_NOT_SELF", async () => {
    const { service, justicia } = buildFull(fine({ playerUuid: OTHER }));
    const err = await service.createApelacion(dto, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(403);
    expect(err.getResponse().code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(justicia.createApelacion).not.toHaveBeenCalled();
  });

  it('a voided fine is 400', async () => {
    const { service } = buildFull(fine({ status: 'cancelled' }));
    const err = await service.createApelacion(dto, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(400);
  });

  it('a second appeal on the same fine is 400', async () => {
    const { service, justicia } = buildFull(fine(), { id: 1 });
    const err = await service.createApelacion(dto, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(justicia.createApelacion).not.toHaveBeenCalled();
  });

  it('a fine paid more than 7 days ago is 400', async () => {
    const { service } = buildFull(
      fine({ status: 'paid', paidAt: new Date(Date.now() - 8 * DAY) }),
    );
    const err = await service.createApelacion(dto, SELF).catch((e) => e);
    expect(err.getStatus()).toBe(400);
  });

  it('a fine paid 3 days ago can be appealed', async () => {
    const { service, justicia } = buildFull(
      fine({ status: 'paid', paidAt: new Date(Date.now() - 3 * DAY) }),
    );
    await service.createApelacion(dto, SELF);
    expect(justicia.createApelacion).toHaveBeenCalledTimes(1);
  });

  it('a pending fine can be appealed', async () => {
    const { service, justicia } = buildFull(fine());
    await service.createApelacion(dto, SELF);
    expect(justicia.createApelacion).toHaveBeenCalledTimes(1);
  });
});

describe('JusticiaService.resolveApelacion — reviewer and refund', () => {
  const open = { id: 3, code: 'APE-1', multaId: 7, status: 'pending' };

  it('the officer who issued the fine cannot review its appeal (403)', async () => {
    const { service, justicia, treasury } = buildFull(fine());
    justicia.findApelacion.mockResolvedValue({ ...open });
    const err = await service
      .resolveApelacion(
        3,
        { outcome: 'overturned', decision: 'x' } as any,
        OFFICER,
      )
      .catch((e) => e);
    expect(err.getStatus()).toBe(403);
    expect(treasury.debit).not.toHaveBeenCalled();
    expect(justicia.resolveApelacion).not.toHaveBeenCalled();
  });

  it('an overturned appeal on a paid fine refunds once with the refund key', async () => {
    const { service, justicia, hacienda, treasury } = buildFull(
      fine({ status: 'paid', paidAt: new Date() }),
    );
    justicia.findApelacion.mockResolvedValue({
      ...open,
      playerUuid: PLAYER,
      grounds: 'g',
      reviewerUuid: null,
      decision: null,
      resolvedAt: null,
      refundTxId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await service.resolveApelacion(
      3,
      { outcome: 'overturned', decision: 'procede' } as any,
      'dddddddd-4444-4444-8444-dddddddddddd',
    );
    expect(treasury.debit).toHaveBeenCalledTimes(1);
    expect(treasury.debit.mock.calls[0][4]).toBe('refund:multa:7');
    expect(hacienda.cancelMulta).toHaveBeenCalledWith(7);
    expect(justicia.resolveApelacion).toHaveBeenCalledWith(
      3,
      'overturned',
      'procede',
      'dddddddd-4444-4444-8444-dddddddddddd',
      99,
    );
  });

  it('an overturned appeal on an unpaid fine voids it without a refund', async () => {
    const { service, justicia, hacienda, treasury } = buildFull(fine());
    justicia.findApelacion.mockResolvedValue({
      ...open,
      playerUuid: PLAYER,
      grounds: 'g',
      reviewerUuid: null,
      decision: null,
      resolvedAt: null,
      refundTxId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await service.resolveApelacion(
      3,
      { outcome: 'overturned', decision: 'procede' } as any,
      'dddddddd-4444-4444-8444-dddddddddddd',
    );
    expect(treasury.debit).not.toHaveBeenCalled();
    expect(hacienda.cancelMulta).toHaveBeenCalledWith(7);
  });
});
