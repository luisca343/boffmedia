import { BadRequestException, HttpException } from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ChatappController } from './chatapp.controller';
import { ChatappFacadeService } from './chatapp.facade.service';
import { ChatService } from './services/chat.service';
import { BlockService } from './services/block.service';

const A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const C = 'cccccccc-3333-4333-8333-cccccccccccc';

const DM = 1;
const GROUP = 2;
const SAVED = 3;
const CHAT_TYPES: Record<number, number> = { [DM]: 2, [GROUP]: 3, [SAVED]: 1 };
const MEMBERS: Record<number, string[]> = {
  [DM]: [A, B],
  [GROUP]: [A, B, C],
  [SAVED]: [A],
};
const KEY = 'ticket-0001';
const SERVER_KEY = `chat_${KEY}`;

/** The shared money-card row, as the message table would keep it. */
type Row = {
  id: number;
  chatId: number;
  content: string;
  senderUUID: string;
  type: string;
};

function setup(blockedPairs: string[] = []) {
  const logger = { log: jest.fn(), error: jest.fn() } as never;
  const rows: Row[] = [];
  const chatRepo = {
    findChatById: jest.fn(async (id: number) =>
      id in CHAT_TYPES ? { id, type: CHAT_TYPES[id], name: 'c' } : null,
    ),
  };
  const memberRepo = {
    findUserInChat: jest.fn(async (chatId: number, uuid: string) =>
      MEMBERS[chatId]?.includes(uuid) ? { uuid } : null,
    ),
    findChatMembers: jest.fn(async (chatId: number) =>
      (MEMBERS[chatId] ?? []).map((uuid) => ({ uuid })),
    ),
  };
  const msgRepo = {
    createMessage: jest.fn(async (m: Omit<Row, 'id'>) => {
      rows.push({ ...m, id: rows.length + 100 });
      return { insertId: rows.length + 99 };
    }),
    findMoneyMessageByKey: jest.fn(
      async (chatId: number, sender: string, key: string) => {
        const row = rows.find(
          (r) =>
            r.chatId === chatId &&
            r.senderUUID === sender &&
            r.type === 'money' &&
            r.content.includes(`"idempotencyKey":"${key}"`),
        );
        return row
          ? {
              id: row.id,
              content: row.content,
              createdAt: new Date(),
              uuid: row.senderUUID,
              type: row.type,
              editedAt: null,
            }
          : null;
      },
    ),
  };
  const blockRepo = {
    isAnyBlockedEitherWay: jest.fn(async (actor: string, peers: string[]) =>
      peers.some(
        (p) =>
          blockedPairs.includes(`${actor}>${p}`) ||
          blockedPairs.includes(`${p}>${actor}`),
      ),
    ),
  };
  const blocks = new BlockService(blockRepo as never, {} as never);
  const chats = new ChatService(
    logger,
    chatRepo as never,
    memberRepo as never,
    blocks,
  );
  const starbank = {
    getMainAccount: jest.fn(async (uuid: string) =>
      uuid === A ? { id: 11, balance: 1000 } : { id: 22, balance: 5 },
    ),
    transfer: jest.fn(async () => ({ transactionId: 777 })),
  };
  const gateway = { emitToUuid: jest.fn(), users: new Map(), server: {} };
  const facade = new ChatappFacadeService(
    logger,
    chats,
    {} as never,
    {} as never,
    {} as never,
    blocks,
    {} as never,
    gateway as never,
    {} as never,
    msgRepo as never,
    memberRepo as never,
    { get: jest.fn(() => starbank) } as never,
    { notify: jest.fn() } as never,
  );
  return { facade, rows, msgRepo, starbank, gateway };
}

const body = { amount: 250, concept: 'cena' };

describe('ChatApp money cards (SL8)', () => {
  it('the same key twice transfers once and keeps one card', async () => {
    const { facade, rows, starbank, gateway } = setup();
    const first = await facade.sendMoney(DM, A, body, KEY);
    const second = await facade.sendMoney(DM, A, body, KEY);
    expect(starbank.transfer).toHaveBeenCalledTimes(1);
    expect(rows).toHaveLength(1);
    expect(second.id).toBe(first.id);
    expect(JSON.parse(first.text)).toEqual({
      amount: 250,
      concept: 'cena',
      fromUuid: A,
      toUuid: B,
      transactionId: 777,
      idempotencyKey: SERVER_KEY,
    });
    expect(first.type).toBe('money');
    // members only, once per member, for the first send
    expect(gateway.emitToUuid.mock.calls.map((c) => c[0]).sort()).toEqual(
      [A, B].sort(),
    );
  });

  it('uses the actor MAIN as from and the peer MAIN as to, under the chat_ key', async () => {
    const { facade, starbank } = setup();
    await facade.sendMoney(DM, A, body, KEY);
    expect(starbank.getMainAccount).toHaveBeenCalledWith(A);
    expect(starbank.getMainAccount).toHaveBeenCalledWith(B);
    expect(starbank.transfer).toHaveBeenCalledWith(
      11,
      22,
      250,
      'cena',
      { serverAuthed: false, mcUuid: A },
      SERVER_KEY,
    );
  });

  it('uses a default concept when none is given', async () => {
    const { facade, starbank } = setup();
    await facade.sendMoney(DM, A, { amount: 5 }, KEY);
    expect((starbank.transfer.mock.calls[0] as unknown[])[3]).toBe(
      'Envío por chat',
    );
  });

  it('a failed insert then a retry replays the transfer under the same key and posts the card once', async () => {
    const { facade, rows, msgRepo, starbank } = setup();
    msgRepo.createMessage.mockRejectedValueOnce(new Error('db down'));
    await expect(facade.sendMoney(DM, A, body, KEY)).rejects.toThrow();
    expect(rows).toHaveLength(0);
    await facade.sendMoney(DM, A, body, KEY);
    expect(starbank.transfer).toHaveBeenCalledTimes(2);
    const keys = starbank.transfer.mock.calls.map((c) => (c as unknown[])[5]);
    expect(keys).toEqual([SERVER_KEY, SERVER_KEY]);
    expect(rows).toHaveLength(1);
  });

  it('insufficient funds passes through and no card is posted', async () => {
    const { facade, rows, starbank, gateway } = setup();
    starbank.transfer.mockRejectedValueOnce(
      new BadRequestException({
        message: 'Insufficient funds',
        code: ApiErrorCode.BANK_INSUFFICIENT_FUNDS,
        userMessage: 'Saldo insuficiente.',
      }),
    );
    await expect(facade.sendMoney(DM, A, body, KEY)).rejects.toMatchObject({
      response: { code: ApiErrorCode.BANK_INSUFFICIENT_FUNDS },
    });
    expect(rows).toHaveLength(0);
    expect(gateway.emitToUuid).not.toHaveBeenCalled();
  });

  it.each([
    ['a group chat', GROUP, A],
    ['Mensajes guardados', SAVED, A],
  ])('%s is refused with 400 and moves nothing', async (_n, chat, actor) => {
    const { facade, starbank, rows } = setup();
    const err = await facade
      .sendMoney(chat, actor, body, KEY)
      .catch((e: HttpException) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect((err as HttpException).getResponse()).toMatchObject({
      userMessage: 'Solo en chats directos.',
    });
    expect(starbank.transfer).not.toHaveBeenCalled();
    expect(rows).toHaveLength(0);
  });

  it.each([
    ['the sender blocked the peer', [`${A}>${B}`]],
    ['the peer blocked the sender', [`${B}>${A}`]],
  ])('%s: 403 CHAT_BLOCKED, nothing moves', async (_n, pairs) => {
    const { facade, starbank, rows } = setup(pairs);
    await expect(facade.sendMoney(DM, A, body, KEY)).rejects.toMatchObject({
      status: 403,
      response: { code: ApiErrorCode.CHAT_BLOCKED },
    });
    expect(starbank.transfer).not.toHaveBeenCalled();
    expect(rows).toHaveLength(0);
  });

  it('a non-member gets 403 and nothing moves', async () => {
    const { facade, starbank } = setup();
    await expect(facade.sendMoney(DM, C, body, KEY)).rejects.toMatchObject({
      status: 403,
      response: { code: ApiErrorCode.CHAT_NOT_MEMBER },
    });
    expect(starbank.getMainAccount).not.toHaveBeenCalled();
    expect(starbank.transfer).not.toHaveBeenCalled();
  });

  it('an unknown chat is 404', async () => {
    const { facade } = setup();
    await expect(facade.sendMoney(99, A, body, KEY)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('the peer without a MAIN account is 404 and nothing moves', async () => {
    const { facade, starbank } = setup();
    starbank.getMainAccount.mockImplementation(async (u: string) =>
      u === A ? { id: 11, balance: 1 } : (null as never),
    );
    await expect(facade.sendMoney(DM, A, body, KEY)).rejects.toMatchObject({
      status: 404,
    });
    expect(starbank.transfer).not.toHaveBeenCalled();
  });

  it("another member's card under the same client key is not replayed for this actor", async () => {
    const { facade, starbank } = setup();
    await facade.sendMoney(DM, A, body, KEY);
    await facade.sendMoney(DM, B, body, KEY);
    expect(starbank.transfer).toHaveBeenCalledTimes(2);
  });

  it('a client cannot post a money card through the normal create route', async () => {
    const { facade, rows } = setup();
    await expect(
      facade.createMessage(DM, {
        uuid: A,
        type: 'money',
        message: JSON.stringify({ amount: 1_000_000 }),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(rows).toHaveLength(0);
  });
});

describe('money route Idempotency-Key', () => {
  const sendMoney = jest.fn();
  const controller = new ChatappController({ sendMoney } as never);

  beforeEach(() => sendMoney.mockClear());

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['too short', 'abc'],
    ['bad characters', 'has space and :colon'],
    ['too long', 'a'.repeat(65)],
    ['repeated header', ['ticket-0001', 'ticket-0002']],
  ])('%s key is 400 and calls nothing', async (_n, key) => {
    await expect(
      controller.sendMoney('1', body as never, key as never, A),
    ).rejects.toMatchObject({
      status: 400,
      response: { code: ApiErrorCode.BANK_IDEMPOTENCY_KEY_INVALID },
    });
    expect(sendMoney).not.toHaveBeenCalled();
  });

  it('a valid key reaches the facade with the session uuid', async () => {
    sendMoney.mockResolvedValue({ id: 1 });
    await controller.sendMoney('1', body as never, KEY, A);
    expect(sendMoney).toHaveBeenCalledWith(1, A, body, KEY);
  });
});
