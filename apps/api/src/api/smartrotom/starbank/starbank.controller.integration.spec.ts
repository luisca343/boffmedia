import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const request = require('supertest') as typeof import('supertest');
import { StarbankController } from './starbank.controller';
import { StarbankFacadeService } from './starbank.facade.service';
import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter';
import { ResponseInterceptor } from '@api/_utils/interceptors/response.interceptor';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';
import { GameServerAuthGuard } from '@api/_utils/guards/game-server-auth.guard';
import { Reflector } from '@nestjs/core';

const mockLogger = {
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const mockFacade = {
  getAllAccounts: jest.fn(),
  getAccounts: jest.fn(),
  getBalance: jest.fn(),
  createAccount: jest.fn(),
  createMainAccount: jest.fn(),
  transfer: jest.fn(),
  transferFromMain: jest.fn(),
  shop: jest.fn(),
  settleShop: jest.fn(),
  settleMovement: jest.fn(),
  trainerDefeat: jest.fn(),
  getTransactions: jest.fn(),
  getTransactionsByUUID: jest.fn(),
  getTransfers: jest.fn(),
  getTransfersByUUID: jest.fn(),
  searchRecipients: jest.fn(),
};

const TEST_MC_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

describe('StarbankController — integration (ValidationPipe + GlobalExceptionFilter)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [StarbankController],
      providers: [
        { provide: StarbankFacadeService, useValue: mockFacade },
        { provide: Logger, useValue: mockLogger },
        ResponseInterceptor,
        Reflector,
      ],
    })
      // The money routes are guarded (transfer/accounts by GameOrUserAuthGuard;
      // shop/trainerdefeat by GameServerAuthGuard). This suite
      // exercises validation + envelope, so let both guards through.
      .overrideGuard(GameOrUserAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(GameServerAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();

    // These routes are not public: the identity that would otherwise come from

    // the URL or the body is taken from the authenticated principal.

    // This suite covers the ValidationPipe and the exception filter, so it

    // runs as a signed-in caller; the guards themselves are unit-tested.

    app.use((req: any, _res: any, next: any) => {
      req.user = {
        userId: 1,

        username: 'tester',

        roles: ['BOFF_ADMIN', 'WINGULL2_ADMIN'],

        mcUuid: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      };

      next();
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter(mockLogger as any));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('POST /smartrotom/starbank/transfer — CreateTransferDto validation', () => {
    const validBody = { from: 1, to: 2, amount: 100, concept: 'payment' };

    it('returns 400 when body is empty', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        statusCode: 400,
        error: expect.any(String),
        message: expect.any(String),
        timestamp: expect.any(String),
        path: '/smartrotom/starbank/transfer',
      });
    });

    it('returns 400 when amount is 0 (Min(1) violated)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .send({ ...validBody, amount: 0 });

      expect(res.status).toBe(400);
      expect(res.body.statusCode).toBe(400);
    });

    it('returns 400 when amount is negative', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .send({ ...validBody, amount: -50 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when from is missing', async () => {
      const { from: _from, ...body } = validBody;
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .send(body);

      expect(res.status).toBe(400);
    });

    it('returns 400 when concept is empty string', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .send({ ...validBody, concept: '' });

      expect(res.status).toBe(400);
    });

    it('returns 400 when unknown field is present (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .send({ ...validBody, hackerField: 'x' });

      expect(res.status).toBe(400);
    });

    it('answers the ledger id of the transfer', async () => {
      mockFacade.transfer.mockResolvedValue({ transactionId: 4821 });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .set('Idempotency-Key', 'ticket-1')
        .send(validBody);

      expect(res.status).toBeLessThan(300);
      expect(res.body).toEqual({ transactionId: 4821 });
      expect(mockFacade.transfer).toHaveBeenCalledWith(
        1,
        2,
        100,
        'payment',
        expect.anything(),
        'ticket-1',
      );
    });

    it.each(['archive:12', 'request:5', 'short'])(
      'rejects the reserved or malformed key %s',
      async (key) => {
        const res = await request(app.getHttpServer())
          .post('/smartrotom/starbank/transfer')
          .set('Idempotency-Key', key)
          .send(validBody);

        expect(res.status).toBe(400);
        expect(res.body.code).toBe('BANK_IDEMPOTENCY_KEY_INVALID');
        expect(mockFacade.transfer).not.toHaveBeenCalled();
      },
    );

    it('calls facade.transfer when body is valid', async () => {
      mockFacade.transfer.mockResolvedValue({ transactionId: 1 });

      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .send(validBody);

      expect(res.status).toBeLessThan(300);
      // The suite runs as a signed-in caller, so `resolveActor` carries their
      // mcUuid — which is what the ownership check downstream needs. It is
      // `undefined` only on a route reachable with no credential at all.
      expect(mockFacade.transfer).toHaveBeenCalledWith(
        1,
        2,
        100,
        'payment',
        {
          mcUuid: TEST_MC_UUID,
          serverAuthed: false,
        },
        undefined,
      );
    });
  });

  describe('GET /smartrotom/starbank/balance/:uuid', () => {
    it('returns balance from facade', async () => {
      mockFacade.getBalance.mockResolvedValue({ balance: 1500 });

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/starbank/balance/67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getBalance).toHaveBeenCalledWith(
        '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
      );
    });
  });

  // ── GET /smartrotom/starbank/accounts ────────────────────────────────────

  describe('GET /smartrotom/starbank/accounts', () => {
    it('returns 200 and delegates to facade.getAllAccounts', async () => {
      mockFacade.getAllAccounts.mockResolvedValue([
        { id: 1, uuid: 'test', balance: 100 },
      ]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/starbank/accounts',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getAllAccounts).toHaveBeenCalledTimes(1);
    });
  });

  // ── GET /smartrotom/starbank/accounts/:uuid ───────────────────────────────

  describe('GET /smartrotom/starbank/accounts/:uuid', () => {
    it('returns 200 and passes uuid to facade.getAccounts', async () => {
      const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
      mockFacade.getAccounts.mockResolvedValue([
        { id: 1, uuid: VALID_UUID, balance: 500 },
      ]);

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/starbank/accounts/${VALID_UUID}`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getAccounts).toHaveBeenCalledWith(VALID_UUID);
    });
  });

  // ── POST /smartrotom/starbank/transfer/from-main — TransferFromMainDto ────

  describe('POST /smartrotom/starbank/transfer/from-main — TransferFromMainDto validation', () => {
    const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
    const validBody = {
      uuid: VALID_UUID,
      to: 2,
      amount: 100,
      concept: 'payment',
    };

    it('returns 400 when uuid is missing', async () => {
      const { uuid: _uuid, ...body } = validBody;
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer/from-main')
        .send(body);

      expect(res.status).toBe(400);
    });

    it('returns 400 when uuid is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer/from-main')
        .send({ ...validBody, uuid: 'not-a-uuid' });

      expect(res.status).toBe(400);
    });

    it('returns 400 when amount is 0 (Min(1) violated)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer/from-main')
        .send({ ...validBody, amount: 0 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when concept is empty', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer/from-main')
        .send({ ...validBody, concept: '' });

      expect(res.status).toBe(400);
    });

    it('calls facade.transferFromMain when body is valid', async () => {
      mockFacade.transferFromMain.mockResolvedValue(undefined);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer/from-main')
        .send(validBody);

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.transferFromMain).toHaveBeenCalledWith(
        VALID_UUID,
        2,
        100,
        'payment',
        { mcUuid: TEST_MC_UUID, serverAuthed: false },
      );
    });
  });

  // ── POST /smartrotom/starbank/shop — CreateShopTransactionDto ────────────

  describe('POST /smartrotom/starbank/shop — CreateShopTransactionDto validation', () => {
    const validBody = {
      uuid: 'player-uuid',
      npcName: 'ShopKeeper',
      itemName: 'Potion',
      operation: 'COMPRA',
      unitPrice: 50,
      count: 3,
    };

    it('returns 400 when uuid is missing', async () => {
      const { uuid: _uuid, ...body } = validBody;
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/shop')
        .send(body);

      expect(res.status).toBe(400);
    });

    it('returns 400 when unitPrice is missing', async () => {
      const { unitPrice: _p, ...body } = validBody;
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/shop')
        .send(body);

      expect(res.status).toBe(400);
    });

    it('returns 400 when count is missing', async () => {
      const { count: _c, ...body } = validBody;
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/shop')
        .send(body);

      expect(res.status).toBe(400);
    });

    // The service treats any non-COMPRA value as VENTA, which mints money to the player.
    it.each(['buy', 'compra', 'SELL', ''])(
      'returns 400 for operation %p — only COMPRA/VENTA are accepted',
      async (operation) => {
        const res = await request(app.getHttpServer())
          .post('/smartrotom/starbank/shop')
          .send({ ...validBody, operation });

        expect(res.status).toBe(400);
      },
    );

    it('accepts VENTA', async () => {
      mockFacade.shop.mockResolvedValue(undefined);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/shop')
        .send({ ...validBody, operation: 'VENTA' });

      expect(res.status).toBeLessThan(300);
    });

    it('requires a valid key and positive integral quantities on the receipt route', async () => {
      const body = {
        ...validBody,
        uuid: '52e7103a-c3be-4851-a5fa-acee384b090a',
        operationId: '68011004-996f-46a5-857b-4bb427030677',
      };
      const path = '/smartrotom/starbank/shop/settle';
      for (const bad of [
        { operationId: undefined },
        { count: 0 },
        { count: 1.5 },
        { unitPrice: -1 },
        { operation: 'OTHER' },
      ]) {
        await request(app.getHttpServer())
          .post(path)
          .send({ ...body, ...bad })
          .expect(400);
      }
      expect(mockFacade.settleShop).not.toHaveBeenCalled();
      mockFacade.settleShop.mockResolvedValue({
        operationId: body.operationId,
        balance: 50,
        decision: 'accepted',
        transactionId: 7,
      });
      const res = await request(app.getHttpServer())
        .post(path)
        .send(body)
        .expect(200);
      expect(res.body.data ?? res.body).toMatchObject({
        operationId: body.operationId,
        transactionId: 7,
      });
    });

    it('takes a signed whole amount and a concept on the movement route', async () => {
      const body = {
        uuid: '52e7103a-c3be-4851-a5fa-acee384b090a',
        operationId: '68011004-996f-46a5-857b-4bb427030677',
        delta: -30,
        type: 'AJUSTE',
        concept: '[JUEGO] Pago en partida',
      };
      const path = '/smartrotom/starbank/movement/settle';
      for (const bad of [
        { operationId: undefined },
        { delta: 0 },
        { delta: 1.5 },
        { delta: '30' },
        { type: undefined },
        { type: 'TRANSFERENCIA' },
        { concept: '' },
      ]) {
        await request(app.getHttpServer())
          .post(path)
          .send({ ...body, ...bad })
          .expect(400);
      }
      expect(mockFacade.settleMovement).not.toHaveBeenCalled();
      mockFacade.settleMovement.mockResolvedValue({
        operationId: body.operationId,
        balance: 70,
        decision: 'accepted',
        transactionId: 7,
      });
      const res = await request(app.getHttpServer())
        .post(path)
        .send(body)
        .expect(200);
      expect(res.body.data ?? res.body).toMatchObject({ balance: 70 });
    });

    it('calls facade.shop when body is valid', async () => {
      mockFacade.shop.mockResolvedValue(undefined);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/shop')
        .send(validBody);

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.shop).toHaveBeenCalledWith(
        expect.objectContaining({
          uuid: 'player-uuid',
          itemName: 'Potion',
          count: 3,
        }),
      );
    });
  });

  // ── POST /smartrotom/starbank/trainerdefeat — TrainerDefeatMoneyDto ───────

  describe('POST /smartrotom/starbank/trainerdefeat — TrainerDefeatMoneyDto validation', () => {
    const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
    const validBody = { uuid: VALID_UUID, money: 500 };

    it('returns 400 when uuid is missing', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/trainerdefeat')
        .send({ money: 500 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when uuid is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/trainerdefeat')
        .send({ uuid: 'invalid', money: 500 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when money is 0 (Min(1) violated)', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/trainerdefeat')
        .send({ ...validBody, money: 0 });

      expect(res.status).toBe(400);
    });

    it('calls facade.trainerDefeat when body is valid', async () => {
      mockFacade.trainerDefeat.mockResolvedValue(undefined);

      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/trainerdefeat')
        .send(validBody);

      expect(res.status).toBeLessThan(300);
      expect(mockFacade.trainerDefeat).toHaveBeenCalledWith(500, VALID_UUID);
    });
  });

  // ── GET /smartrotom/starbank/transactions/:account ────────────────────────

  describe('GET /smartrotom/starbank/transactions/:account', () => {
    it('returns 200 and delegates to facade.getTransactions with default limit', async () => {
      mockFacade.getTransactions.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/starbank/transactions/1',
      );

      expect(res.status).toBe(200);
      // The caller's uuid is the third argument: these per-ACCOUNT reads take a
      // numeric id, so the facade has to look up who owns it. A handler that
      // forgets to thread it returns another player's history.
      expect(mockFacade.getTransactions).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ limit: 50 }),
        TEST_MC_UUID,
      );
    });

    it('forwards before, from and to as the range', async () => {
      mockFacade.getTransactions.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/starbank/transactions/1?limit=500&before=90&from=2026-12-01T00:00:00.000Z&to=2027-01-01',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getTransactions).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          limit: 500,
          before: 90,
          from: '2026-12-01T00:00:00.000Z',
          to: '2027-01-01',
        }),
        TEST_MC_UUID,
      );
    });

    it.each([
      ['limit above 500', 'limit=501'],
      ['limit below 1', 'limit=0'],
      ['a non-numeric limit', 'limit=lots'],
      ['a bad from date', 'from=yesterday'],
      ['a bad to date', 'to=2026-13-45'],
      ['a before cursor below 1', 'before=0'],
      ['an unknown parameter', 'offset=10'],
    ])('returns 400 for %s', async (_label, query) => {
      const res = await request(app.getHttpServer()).get(
        `/smartrotom/starbank/transactions/1?${query}`,
      );

      expect(res.status).toBe(400);
      expect(mockFacade.getTransactions).not.toHaveBeenCalled();
    });

    it('returns 400 when the account id is not a number', async () => {
      const res = await request(app.getHttpServer()).get(
        '/smartrotom/starbank/transactions/abc',
      );

      expect(res.status).toBe(400);
      expect(mockFacade.getTransactions).not.toHaveBeenCalled();
    });

    it('passes custom limit query param to facade', async () => {
      mockFacade.getTransactions.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/starbank/transactions/1?limit=10',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getTransactions).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ limit: 10 }),
        TEST_MC_UUID,
      );
    });
  });

  // ── GET /smartrotom/starbank/transactions/user/:uuid ─────────────────────

  describe('GET /smartrotom/starbank/transactions/user/:uuid', () => {
    it('returns 200 and delegates to facade.getTransactionsByUUID', async () => {
      const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
      mockFacade.getTransactionsByUUID.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/starbank/transactions/user/${VALID_UUID}`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getTransactionsByUUID).toHaveBeenCalledWith(
        VALID_UUID,
        expect.objectContaining({ limit: 50 }),
      );
    });

    it('validates the history range like the per-account route', async () => {
      const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
      mockFacade.getTransactionsByUUID.mockResolvedValue([]);

      const tooMany = await request(app.getHttpServer()).get(
        `/smartrotom/starbank/transactions/user/${VALID_UUID}?limit=501`,
      );
      expect(tooMany.status).toBe(400);

      const ok = await request(app.getHttpServer()).get(
        `/smartrotom/starbank/transactions/user/${VALID_UUID}?before=12&from=2026-12-01T00:00:00Z`,
      );
      expect(ok.status).toBe(200);
      expect(mockFacade.getTransactionsByUUID).toHaveBeenCalledWith(
        VALID_UUID,
        expect.objectContaining({ before: 12, from: '2026-12-01T00:00:00Z' }),
      );
    });
  });

  // ── GET /smartrotom/starbank/recipients ───────────────────────────────────

  describe('GET /smartrotom/starbank/recipients', () => {
    it('searches as the signed-in caller and returns the recipients as given', async () => {
      const recipients = [
        { name: 'Ash', accountId: 11, online: true, lastSeen: null },
      ];
      mockFacade.searchRecipients.mockResolvedValue(recipients);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/starbank/recipients?q=%20As%20',
      );

      expect(res.status).toBe(200);
      expect(res.body).toEqual(recipients);
      // The query is trimmed and the caller comes from the session.
      expect(mockFacade.searchRecipients).toHaveBeenCalledWith(
        'As',
        TEST_MC_UUID,
      );
    });

    it.each([
      ['missing', ''],
      ['one character', '?q=a'],
      ['one character once trimmed', '?q=%20a%20'],
      ['longer than 32 characters', `?q=${'a'.repeat(33)}`],
      ['an unknown parameter', '?q=ash&uuid=someone'],
    ])('returns 400 when q is %s', async (_label, query) => {
      const res = await request(app.getHttpServer()).get(
        `/smartrotom/starbank/recipients${query}`,
      );

      expect(res.status).toBe(400);
      expect(mockFacade.searchRecipients).not.toHaveBeenCalled();
    });
  });

  // ── GET /smartrotom/starbank/transfers/:account ───────────────────────────

  describe('GET /smartrotom/starbank/transfers/:account', () => {
    it('returns 200 and delegates to facade.getTransfers', async () => {
      mockFacade.getTransfers.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        '/smartrotom/starbank/transfers/5',
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getTransfers).toHaveBeenCalledWith(5, TEST_MC_UUID);
    });
  });

  // ── GET /smartrotom/starbank/transfers/user/:uuid ─────────────────────────

  describe('GET /smartrotom/starbank/transfers/user/:uuid', () => {
    it('returns 200 and delegates to facade.getTransfersByUUID', async () => {
      const VALID_UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
      mockFacade.getTransfersByUUID.mockResolvedValue([]);

      const res = await request(app.getHttpServer()).get(
        `/smartrotom/starbank/transfers/user/${VALID_UUID}`,
      );

      expect(res.status).toBe(200);
      expect(mockFacade.getTransfersByUUID).toHaveBeenCalledWith(VALID_UUID);
    });
  });

  describe('GlobalExceptionFilter — error shape contract', () => {
    it('all error responses include statusCode, error, message, timestamp, path', async () => {
      const res = await request(app.getHttpServer())
        .post('/smartrotom/starbank/transfer')
        .send({});

      expect(res.body).toHaveProperty('statusCode', 400);
      expect(res.body).toHaveProperty('error');
      expect(res.body).toHaveProperty('message');
      expect(res.body).toHaveProperty('timestamp');
      expect(res.body).toHaveProperty('path');
    });
  });
});
