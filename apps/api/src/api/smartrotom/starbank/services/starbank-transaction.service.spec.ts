import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from 'nestjs-pino';
import { StarbankTransactionService } from './starbank-transaction.service';
import { StarbankHouseAccountService } from './starbank-house-account.service';
import {
  STARBANK_ACCOUNT_REPOSITORY_TOKEN,
  STARBANK_TRANSACTION_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { TransactionType } from '../enums/transaction-type.enum';
import { CreateTransferDto } from '../dto/create-transfer.dto';
import { CreateShopTransactionDto } from '../dto/create-shop-transaction.dto';

const SYSTEM_ID = 2;
const SERVER = { serverAuthed: true };

const mockAccount = (id: number, balance: number) => ({
  id,
  uuid: 'test-uuid',
  name: 'Test Account',
  balance,
  type: 'MAIN',
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('StarbankTransactionService', () => {
  let service: StarbankTransactionService;
  let accountRepository: {
    findById: jest.Mock;
    findUserMainAccount: jest.Mock;
    findAll: jest.Mock;
    findByUuid: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    exists: jest.Mock;
    findByType: jest.Mock;
    updateBalance: jest.Mock;
    getUserBalance: jest.Mock;
    checkAccountExists: jest.Mock;
  };
  let houseAccounts: { resolveAccountId: jest.Mock };
  let transactionRepository: {
    create: jest.Mock;
    settleShop: jest.Mock;
    createInTransaction: jest.Mock;
    findByAccountId: jest.Mock;
    findByUserUuid: jest.Mock;
    findTransfersByAccount: jest.Mock;
    findTransfersByUser: jest.Mock;
    findByType: jest.Mock;
  };

  beforeEach(async () => {
    accountRepository = {
      findById: jest.fn(),
      findUserMainAccount: jest.fn(),
      findAll: jest.fn(),
      findByUuid: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      exists: jest.fn(),
      findByType: jest.fn(),
      updateBalance: jest.fn(),
      getUserBalance: jest.fn(),
      checkAccountExists: jest.fn(),
    };

    houseAccounts = {
      resolveAccountId: jest.fn().mockResolvedValue(SYSTEM_ID),
    };

    transactionRepository = {
      create: jest.fn(),
      settleShop: jest.fn(),
      createInTransaction: jest.fn(),
      findByAccountId: jest.fn(),
      findByUserUuid: jest.fn(),
      findTransfersByAccount: jest.fn(),
      findTransfersByUser: jest.fn(),
      findByType: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StarbankTransactionService,
        {
          provide: Logger,
          useValue: { log: jest.fn(), error: jest.fn(), warn: jest.fn() },
        },
        {
          provide: STARBANK_ACCOUNT_REPOSITORY_TOKEN,
          useValue: accountRepository,
        },
        {
          provide: STARBANK_TRANSACTION_REPOSITORY_TOKEN,
          useValue: transactionRepository,
        },
        {
          // The SYSTEM account is a seeded row, so the id is whatever the seed assigned —
          // any non-zero id exercises the same code path.
          provide: StarbankHouseAccountService,
          useValue: houseAccounts,
        },
      ],
    }).compile();

    service = module.get<StarbankTransactionService>(
      StarbankTransactionService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('transfer()', () => {
    const transferDto: CreateTransferDto = {
      from: 1,
      to: 2,
      amount: 100,
      concept: 'Test transfer',
    };

    it('returns the ledger id as the transfer result', async () => {
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100));
      transactionRepository.create.mockResolvedValue({
        success: true,
        transactionId: 4821,
      });

      await expect(service.transfer(transferDto, SERVER)).resolves.toEqual({
        transactionId: 4821,
      });
    });

    it('should complete a valid transfer', async () => {
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100));
      transactionRepository.create.mockResolvedValue({
        success: true,
        transactionId: 7,
      });

      await expect(service.transfer(transferDto, SERVER)).resolves.toEqual({
        transactionId: 7,
      });
      expect(transactionRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ from: 1, to: 2, amount: 100 }),
      );
    });

    it('should reject zero amount', async () => {
      await expect(
        service.transfer({ ...transferDto, amount: 0 }, SERVER),
      ).rejects.toThrow('Transfer amount must be positive');
      expect(accountRepository.findById).not.toHaveBeenCalled();
    });

    it('should reject negative amount', async () => {
      await expect(
        service.transfer({ ...transferDto, amount: -50 }, SERVER),
      ).rejects.toThrow('Transfer amount must be positive');
    });

    it('should reject transfer to same account', async () => {
      await expect(
        service.transfer({ ...transferDto, from: 1, to: 1 }, SERVER),
      ).rejects.toThrow('Source and destination accounts must be different');
    });

    it('should throw when source account not found', async () => {
      accountRepository.findById.mockResolvedValueOnce(null);

      await expect(service.transfer(transferDto, SERVER)).rejects.toThrow(
        'Source account not found',
      );
      expect(transactionRepository.create).not.toHaveBeenCalled();
    });

    it('should throw when destination account not found', async () => {
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(null);

      await expect(service.transfer(transferDto, SERVER)).rejects.toThrow(
        'Destination account not found',
      );
    });

    it('should throw on insufficient balance', async () => {
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 50))
        .mockResolvedValueOnce(mockAccount(2, 100));

      await expect(service.transfer(transferDto, SERVER)).rejects.toThrow(
        'Insufficient balance',
      );
    });

    it('should throw when transaction creation fails', async () => {
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100));
      transactionRepository.create.mockResolvedValue({
        success: false,
        message: 'DB error',
      });

      await expect(service.transfer(transferDto, SERVER)).rejects.toThrow(
        'DB error',
      );
    });
  });

  describe('transfer() ownership', () => {
    const transferDto: CreateTransferDto = {
      from: 1,
      to: 2,
      amount: 100,
      concept: 'Test transfer',
    };

    const proceed = () => {
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100));
      transactionRepository.create.mockResolvedValue({
        success: true,
        transactionId: 7,
      });
    };

    it('lets the trusted game server move any account (ownership skipped)', async () => {
      proceed();
      await expect(
        service.transfer(transferDto, { serverAuthed: true }),
      ).resolves.toEqual({ transactionId: 7 });
      expect(accountRepository.findByUuid).not.toHaveBeenCalled();
      expect(transactionRepository.create).toHaveBeenCalled();
    });

    it('allows a user to transfer from an account they own', async () => {
      accountRepository.findByUuid.mockResolvedValue([mockAccount(1, 500)]);
      proceed();
      await expect(
        service.transfer(transferDto, {
          serverAuthed: false,
          mcUuid: 'owner-uuid',
        }),
      ).resolves.toEqual({ transactionId: 7 });
      expect(accountRepository.findByUuid).toHaveBeenCalledWith('owner-uuid');
      expect(transactionRepository.create).toHaveBeenCalled();
    });

    it('forbids a user from transferring out of an account they do not own', async () => {
      accountRepository.findByUuid.mockResolvedValue([mockAccount(99, 500)]);
      await expect(
        service.transfer(transferDto, {
          serverAuthed: false,
          mcUuid: 'attacker-uuid',
        }),
      ).rejects.toThrow('does not own the source account');
      expect(transactionRepository.create).not.toHaveBeenCalled();
    });

    it('refuses a user session with no linked mcUuid (403)', async () => {
      proceed();
      await expect(
        service.transfer(transferDto, { serverAuthed: false }),
      ).rejects.toMatchObject({ status: 403 });
      await expect(service.transfer(transferDto)).rejects.toMatchObject({
        status: 403,
      });
      expect(transactionRepository.create).not.toHaveBeenCalled();
    });

    it('refuses transferFromMain for a user session with no mcUuid (403)', async () => {
      await expect(
        service.transferFromMain(
          { uuid: 'owner-uuid', to: 5, amount: 10, concept: 'x' } as any,
          { serverAuthed: false },
        ),
      ).rejects.toMatchObject({ status: 403 });
    });
  });

  describe('transferFromMain() ownership', () => {
    it('forbids spending from a main account the user does not own', async () => {
      await expect(
        service.transferFromMain(
          { uuid: 'victim-uuid', to: 2, amount: 100, concept: 'x' },
          { serverAuthed: false, mcUuid: 'attacker-uuid' },
        ),
      ).rejects.toThrow('does not own the main account');
      expect(accountRepository.findUserMainAccount).not.toHaveBeenCalled();
    });

    it('allows spending from the user own main account', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue(
        mockAccount(1, 500),
      );
      accountRepository.findByUuid.mockResolvedValue([mockAccount(1, 500)]);
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100));
      transactionRepository.create.mockResolvedValue({
        success: true,
        transactionId: 7,
      });

      await expect(
        service.transferFromMain(
          { uuid: 'owner-uuid', to: 2, amount: 100, concept: 'x' },
          { serverAuthed: false, mcUuid: 'owner-uuid' },
        ),
      ).resolves.toBeUndefined();
      expect(transactionRepository.create).toHaveBeenCalled();
    });
  });

  it.each(['COMPRA', 'VENTA'])(
    'settles %s using the durable decision even with zero cached balance',
    async (operation) => {
      accountRepository.findUserMainAccount.mockResolvedValue(
        mockAccount(1, 0),
      );
      houseAccounts.resolveAccountId.mockResolvedValue(SYSTEM_ID);
      transactionRepository.settleShop.mockResolvedValue({
        decision: 'accepted',
        balance: 0,
        transactionId: 8,
      });
      const dto = {
        operationId: 'id',
        uuid: 'player',
        unitPrice: 50,
        count: 2,
        itemName: 'Ball',
        npcName: 'NPC',
        operation,
      };
      expect(await service.settleShop(dto)).toEqual({
        operationId: 'id',
        decision: 'accepted',
        balance: 0,
        transactionId: 8,
      });
      expect(transactionRepository.settleShop).toHaveBeenCalledWith(
        'id',
        1,
        expect.objectContaining({
          amount: 100,
          type: operation,
          from: operation === 'COMPRA' ? 1 : SYSTEM_ID,
          to: operation === 'COMPRA' ? SYSTEM_ID : 1,
        }),
        ['player', 'Ball', 'NPC', 50, 2],
      );
      await expect(
        service.settleShop({ ...dto, unitPrice: Number.MAX_SAFE_INTEGER }),
      ).rejects.toThrow();
    },
  );

  it.each([
    [50, TransactionType.AJUSTE, SYSTEM_ID, 1],
    [-50, TransactionType.AJUSTE, 1, SYSTEM_ID],
    [50, TransactionType.DERROTA_ENTRENADOR, SYSTEM_ID, 1],
  ] as const)('settles %d as %s', async (delta, type, from, to) => {
    accountRepository.findUserMainAccount.mockResolvedValue(mockAccount(1, 0));
    houseAccounts.resolveAccountId.mockResolvedValue(SYSTEM_ID);
    const receipt = { decision: 'accepted', balance: 9, transactionId: 8 };
    transactionRepository.settleShop.mockResolvedValue(receipt);
    const dto = {
      operationId: 'id',
      uuid: 'player',
      delta,
      type,
      concept: 'texto',
    };
    expect(await service.settleMovement(dto)).toEqual({
      operationId: 'id',
      ...receipt,
    });
    expect(transactionRepository.settleShop).toHaveBeenCalledWith(
      'id',
      1,
      { from, to, amount: 50, reason: 'texto', type },
      ['player', 'texto'],
    );
    await expect(service.settleMovement({ ...dto, delta: 0 })).rejects.toThrow(
      'Invalid movement',
    );
  });

  describe('processShopTransaction()', () => {
    const mainAccount = { id: 10, balance: 1000 };
    const buyDto: CreateShopTransactionDto = {
      uuid: 'player-uuid',
      itemName: 'Potion',
      npcName: 'Shop',
      unitPrice: 100,
      count: 2,
      operation: TransactionType.COMPRA,
    };

    it('should process a purchase successfully', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue(mainAccount);
      transactionRepository.create.mockResolvedValue({
        success: true,
        transactionId: 7,
      });

      await expect(
        service.processShopTransaction(buyDto),
      ).resolves.toBeUndefined();
      expect(transactionRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ from: 10, to: SYSTEM_ID, amount: 200 }),
      );
    });

    it('should reject purchase with insufficient balance', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue({
        id: 10,
        balance: 100,
      });

      await expect(service.processShopTransaction(buyDto)).rejects.toThrow(
        'Insufficient balance for purchase',
      );
    });

    it('should process a sale successfully', async () => {
      const sellDto: CreateShopTransactionDto = {
        ...buyDto,
        operation: TransactionType.VENTA,
      };
      accountRepository.findUserMainAccount.mockResolvedValue(mainAccount);
      transactionRepository.create.mockResolvedValue({
        success: true,
        transactionId: 7,
      });

      await expect(
        service.processShopTransaction(sellDto),
      ).resolves.toBeUndefined();
      expect(transactionRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ from: SYSTEM_ID, to: 10, amount: 200 }),
      );
    });

    it('should throw when main account not found', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue(null);

      await expect(service.processShopTransaction(buyDto)).rejects.toThrow(
        'Main account not found',
      );
    });
  });

  describe('transfer() with idempotency', () => {
    const transferDto: CreateTransferDto = {
      from: 1,
      to: 2,
      amount: 100,
      concept: 'test-transfer',
    };

    it('should accept idempotency key and pass to repository', async () => {
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100));
      transactionRepository.create.mockResolvedValue({
        success: true,
        transactionId: 7,
      });

      const idempotencyKey = 'transfer:test-key';
      await service.transfer(transferDto, SERVER, idempotencyKey);

      expect(transactionRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 1,
          to: 2,
          amount: 100,
          idempotencyKey,
        }),
      );
    });

    it('should replay identical transfer and return success', async () => {
      // Setup for first call (2 findById calls) and second call (2 findById calls)
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100))
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100));
      // Simulate replay: repository returns success with same transaction ID
      transactionRepository.create.mockResolvedValue({
        success: true,
        transactionId: 123,
      });

      const idempotencyKey = 'transfer:replay-key';
      await service.transfer(transferDto, SERVER, idempotencyKey);
      // Second request with same key
      await service.transfer(transferDto, SERVER, idempotencyKey);

      // Both calls should succeed
      expect(transactionRepository.create).toHaveBeenCalledTimes(2);
      expect(transactionRepository.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ idempotencyKey }),
      );
      expect(transactionRepository.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ idempotencyKey }),
      );
    });

    it('should not move money twice on replay (idempotent at repository level)', async () => {
      // Setup for first call (2 findById calls) and second call (2 findById calls)
      accountRepository.findById
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100))
        .mockResolvedValueOnce(mockAccount(1, 500))
        .mockResolvedValueOnce(mockAccount(2, 100));
      // First call creates transaction with id 123
      // Second call (replay) returns the same id without creating a new one
      transactionRepository.create
        .mockResolvedValueOnce({ success: true, transactionId: 123 })
        .mockResolvedValueOnce({ success: true, transactionId: 123 });

      const idempotencyKey = 'transfer:money-once-key';
      await service.transfer(transferDto, SERVER, idempotencyKey);
      await service.transfer(transferDto, SERVER, idempotencyKey);

      // Repository is called twice, but returns the same transactionId both times
      expect(transactionRepository.create).toHaveBeenCalledTimes(2);
      // Both calls have the same idempotency key
      expect(transactionRepository.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ idempotencyKey }),
      );
      expect(transactionRepository.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ idempotencyKey }),
      );
    });
  });

  describe('resolveMintAccounts()', () => {
    it('returns the MAIN and SYSTEM ids', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue(
        mockAccount(7, 0),
      );

      await expect(service.resolveMintAccounts('uuid-1')).resolves.toEqual({
        toAccountId: 7,
        fromAccountId: SYSTEM_ID,
      });
      expect(accountRepository.findUserMainAccount).toHaveBeenCalledWith(
        'uuid-1',
      );
    });

    it('returns null without a MAIN account', async () => {
      accountRepository.findUserMainAccount.mockResolvedValue(null);

      await expect(service.resolveMintAccounts('uuid-1')).resolves.toBeNull();
    });
  });

  describe('mintToMainInTransaction()', () => {
    const tx = { marker: 'tx' } as never;
    const data = {
      toAccountId: 7,
      fromAccountId: SYSTEM_ID,
      amount: 500,
      reason: 'Racha Arcade día 4',
      idempotencyKey: 'streak:uuid-1:2026-12-08',
    };

    it('writes a RECOMPENSA on the caller transaction with the key passed through', async () => {
      transactionRepository.createInTransaction.mockResolvedValue({
        transactionId: 9,
        replayed: false,
      });

      await expect(service.mintToMainInTransaction(tx, data)).resolves.toEqual({
        transactionId: 9,
        replayed: false,
      });
      expect(transactionRepository.createInTransaction).toHaveBeenCalledWith(
        tx,
        {
          from: SYSTEM_ID,
          to: 7,
          amount: 500,
          reason: 'Racha Arcade día 4',
          type: TransactionType.RECOMPENSA,
          idempotencyKey: 'streak:uuid-1:2026-12-08',
        },
      );
    });

    it('does not read through the account repository', async () => {
      transactionRepository.createInTransaction.mockResolvedValue({
        transactionId: 9,
        replayed: false,
      });

      await service.mintToMainInTransaction(tx, data);

      expect(accountRepository.findUserMainAccount).not.toHaveBeenCalled();
      expect(accountRepository.findById).not.toHaveBeenCalled();
      expect(accountRepository.findByUuid).not.toHaveBeenCalled();
      expect(houseAccounts.resolveAccountId).not.toHaveBeenCalled();
    });

    it.each([0, -5, 1.5, Number.MAX_SAFE_INTEGER + 2, Number.NaN])(
      'rejects the amount %p',
      async (amount) => {
        await expect(
          service.mintToMainInTransaction(tx, { ...data, amount }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(
          transactionRepository.createInTransaction,
        ).not.toHaveBeenCalled();
      },
    );
  });

  describe('getAccountTransactions()', () => {
    it('should return transactions for an account', async () => {
      const mockTxns = [
        { id: 1, amount: 100 },
        { id: 2, amount: 50 },
      ];
      transactionRepository.findByAccountId.mockResolvedValue(mockTxns);

      const result = await service.getAccountTransactions(1, { limit: 10 });

      expect(result).toEqual(mockTxns);
      expect(transactionRepository.findByAccountId).toHaveBeenCalledWith(
        1,
        { limit: 10 },
        undefined,
      );
    });

    it('forwards the whole range to the repository', async () => {
      transactionRepository.findByAccountId.mockResolvedValue([]);
      const range = {
        limit: 500,
        before: 90,
        from: '2026-12-01T00:00:00.000Z',
        to: '2027-01-01T00:00:00.000Z',
      };

      await service.getAccountTransactions(1, range);

      expect(transactionRepository.findByAccountId).toHaveBeenCalledWith(
        1,
        range,
        undefined,
      );
    });

    it('passes an empty range when none is given', async () => {
      transactionRepository.findByAccountId.mockResolvedValue([]);

      await service.getAccountTransactions(1);

      expect(transactionRepository.findByAccountId).toHaveBeenCalledWith(
        1,
        {},
        undefined,
      );
    });

    it('forwards the caller uuid so the repository can flag owned sides', async () => {
      transactionRepository.findByAccountId.mockResolvedValue([]);

      await service.getAccountTransactions(1, {}, 'caller-uuid');

      expect(transactionRepository.findByAccountId).toHaveBeenCalledWith(
        1,
        {},
        'caller-uuid',
      );
    });
  });
});
