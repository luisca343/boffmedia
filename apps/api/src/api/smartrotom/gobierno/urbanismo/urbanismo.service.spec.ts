import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { ActorContext } from '@api/_utils/auth/actor';
import { UrbanismoService } from './urbanismo.service';

const PLAYER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const REACHED = 'reached business logic';

const NO_IDENTITY: ActorContext = { serverAuthed: false };
const SELF: ActorContext = { serverAuthed: false, mcUuid: PLAYER };
const SERVER: ActorContext = { serverAuthed: true };

// The first repository read after the ownership gate throws a sentinel: seeing it
// proves the request got past the gate, without faking the rest of the flow.
function build() {
  const repo = {
    findSubasta: jest.fn().mockRejectedValue(new Error(REACHED)),
  };
  const service = new UrbanismoService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    {} as any,
    { findUsernames: jest.fn() } as any,
    { log: jest.fn() } as any,
    {} as any,
    {} as any,
    { notify: jest.fn() } as any,
  );
  return { service, repo };
}

const puja = { uuid: PLAYER, amount: 5000 };

describe('UrbanismoService.placeBid — actor identity', () => {
  it('a session without mcUuid is 403 ACTOR_NOT_SELF', async () => {
    const { service, repo } = build();
    const err = await service
      .placeBid(1, puja as any, NO_IDENTITY)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
    expect((err as ForbiddenError).code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    expect(repo.findSubasta).not.toHaveBeenCalled();
  });

  it('a linked user bidding as themselves is allowed', async () => {
    const { service } = build();
    await expect(service.placeBid(1, puja as any, SELF)).rejects.toThrow(
      REACHED,
    );
  });

  it('the game server is allowed', async () => {
    const { service } = build();
    await expect(service.placeBid(1, puja as any, SERVER)).rejects.toThrow(
      REACHED,
    );
  });
});

// ---- Bid rules ----

const LEADER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

function buildBid(subasta: Record<string, unknown>, balance: number) {
  const repo = {
    findSubasta: jest.fn().mockResolvedValue({
      id: 1,
      code: 'SUB-1',
      status: 'live',
      startBid: 1000,
      currentBid: 0,
      bidderUuid: null,
      ...subasta,
    }),
    placeBid: jest.fn().mockResolvedValue({
      id: 1,
      code: 'SUB-1',
      status: 'live',
      bids: 1,
      startBid: 1000,
      currentBid: 5000,
    }),
    listPujas: jest.fn().mockResolvedValue([]),
  };
  const treasury = { playerBalance: jest.fn().mockResolvedValue(balance) };
  const service = new UrbanismoService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    {} as any,
    { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
    { log: jest.fn() } as any,
    treasury as any,
    {} as any,
    { notify: jest.fn() } as any,
  );
  return { service, repo, treasury };
}

describe('UrbanismoService.placeBid — rules', () => {
  it('a first bid below the start price is 400 and records nothing', async () => {
    const { service, repo } = buildBid({}, 10000);
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 999 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.placeBid).not.toHaveBeenCalled();
  });

  it('a later bid under current + 200 is 400', async () => {
    const { service, repo } = buildBid(
      { currentBid: 2000, bidderUuid: LEADER },
      10000,
    );
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 2199 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.placeBid).not.toHaveBeenCalled();
  });

  it('exactly current + 200 is accepted', async () => {
    const { service, repo } = buildBid(
      { currentBid: 2000, bidderUuid: LEADER },
      10000,
    );
    await service.placeBid(1, { uuid: PLAYER, amount: 2200 } as any, SELF);
    expect(repo.placeBid).toHaveBeenCalledWith(
      1,
      PLAYER,
      2200,
      expect.any(Date),
    );
  });

  it('a bid refused by the UPDATE because another bid got there first says the new minimum', async () => {
    const { service, repo } = buildBid({}, 10000);
    repo.placeBid.mockResolvedValue(null);
    repo.findSubasta
      .mockResolvedValueOnce({
        id: 1,
        code: 'SUB-1',
        status: 'live',
        startBid: 1000,
        currentBid: 0,
        bidderUuid: null,
      })
      .mockResolvedValueOnce({
        id: 1,
        code: 'SUB-1',
        status: 'live',
        startBid: 1000,
        currentBid: 3000,
        bidderUuid: LEADER,
        endsAt: new Date(Date.now() + 3600_000),
      });
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 2500 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(err.getResponse().userMessage).toContain('3200');
  });

  it('a bid over the balance is 400 BANK_INSUFFICIENT_FUNDS with the missing amount', async () => {
    const { service, repo } = buildBid({}, 1200);
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 2000 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(err.getResponse().code).toBe(ApiErrorCode.BANK_INSUFFICIENT_FUNDS);
    expect(err.getResponse().userMessage).toContain('800');
    expect(repo.placeBid).not.toHaveBeenCalled();
  });

  it('the current leader cannot outbid themselves', async () => {
    const { service, repo } = buildBid(
      { currentBid: 2000, bidderUuid: PLAYER },
      10000,
    );
    const err = await service
      .placeBid(1, { uuid: PLAYER, amount: 5000 } as any, SELF)
      .catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.placeBid).not.toHaveBeenCalled();
  });
});
