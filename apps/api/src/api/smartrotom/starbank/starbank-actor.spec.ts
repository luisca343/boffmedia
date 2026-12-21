import { ForbiddenException } from '@nestjs/common';
import { isClientIdempotencyKey, requireStarbankActor } from './starbank-actor';

describe('isClientIdempotencyKey', () => {
  it.each(['ticket-1', '3f0c9a52-7d1e-4c58-9d0e-1a2b3c4d5e6f', 'A_b-c_D9'])(
    'accepts %s',
    (k) => {
      expect(isClientIdempotencyKey(k)).toBe(true);
    },
  );

  it.each([
    'archive:12',
    'request:5',
    'short',
    'x'.repeat(65),
    'has space1',
    'ñandú-1234',
  ])('rejects %s', (k) => {
    expect(isClientIdempotencyKey(k)).toBe(false);
  });
});

describe('requireStarbankActor', () => {
  it('passes the game server and a linked player', () => {
    expect(() =>
      requireStarbankActor({ serverAuthed: true } as never),
    ).not.toThrow();
    expect(() => requireStarbankActor({ mcUuid: 'u' } as never)).not.toThrow();
  });

  it('refuses a session without a linked Minecraft account with its own code', () => {
    try {
      requireStarbankActor({ serverAuthed: false } as never);
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(ForbiddenException);
      expect((e as ForbiddenException).getResponse()).toMatchObject({
        code: 'BANK_MC_ACCOUNT_REQUIRED',
      });
    }
  });
});
