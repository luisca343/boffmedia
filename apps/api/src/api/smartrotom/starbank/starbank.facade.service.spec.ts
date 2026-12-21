import { ForbiddenError } from '@/common/errors/domain-error';

/**
 * A5: services throw DOMAIN errors, not Nest HTTP exceptions -- the global
 * filter is what turns one into a response. Asserting the class alone would
 * still pass if the error carried a 500, so `expectForbidden` also asserts the
 * status the filter will read off it. That is the part a user feels.
 */
async function expectForbidden(p: Promise<unknown>): Promise<void> {
  await expect(p).rejects.toBeInstanceOf(ForbiddenError);
  await p.catch((e) => {
    expect((e as ForbiddenError).statusCode).toBe(403);
    expect((e as ForbiddenError).code).toBe('BANK_ACCOUNT_NOT_YOURS');
  });
}
import { Test, TestingModule } from '@nestjs/testing';
import { StarbankFacadeService } from './starbank.facade.service';
import { StarbankAccountService } from './services/starbank-account.service';
import { StarbankTransactionService } from './services/starbank-transaction.service';
import { StarbankPaymentRequestService } from './services/starbank-payment-request.service';
import { StarbankMemberService } from './services/starbank-member.service';
import { StarbankFavoriteService } from './services/starbank-favorite.service';
import { WingullFacadeService } from '../wingull/wingull.facade.service';
import { AccountType } from './enums/account-type.enum';
import { Logger } from 'nestjs-pino';
import { ModerationService } from '@api/boffmedia/moderation/moderation.service';
import { PresenceService } from '@api/_utils/sockets/presence.service';

const mockMainAccount = {
  id: 1,
  uuid: 'test-uuid-1234',
  name: 'Main',
  type: AccountType.MAIN,
  balance: 500,
};

const mockSecondaryAccount = {
  id: 2,
  uuid: 'test-uuid-1234',
  name: 'Savings',
  type: AccountType.SECONDARY,
  balance: 100,
};

const mockTransaction = {
  id: 1,
  from: 1,
  to: 2,
  amount: 100,
  concept: 'test',
  createdAt: new Date(),
};

describe('StarbankFacadeService', () => {
  let service: StarbankFacadeService;
  let accountService: jest.Mocked<
    Pick<
      StarbankAccountService,
      | 'createAccount'
      | 'createMainAccount'
      | 'getAllAccounts'
      | 'getUserAccounts'
      | 'getUserMainAccount'
      | 'getUserBalance'
      | 'getAccountInfo'
      | 'searchRecipients'
      | 'listRecipientsByUuids'
    >
  >;
  let transactionService: jest.Mocked<
    Pick<
      StarbankTransactionService,
      | 'transfer'
      | 'transferFromMain'
      | 'transferFromSystem'
      | 'processShopTransaction'
      | 'processTrainerDefeat'
      | 'getAccountTransactions'
      | 'getUserTransactions'
      | 'getAccountTransfers'
      | 'getUserTransfers'
      | 'resolveMintAccounts'
      | 'mintToMainInTransaction'
      | 'isPartyToTransaction'
      | 'findWebsiteUserId'
    >
  >;
  let wingullFacadeService: jest.Mocked<
    Pick<WingullFacadeService, 'updateBalance' | 'getCurrentBalance'>
  >;
  let logger: jest.Mocked<Pick<Logger, 'log' | 'warn' | 'error'>>;
  let presence: { isOnline: jest.Mock; onlineUuids: jest.Mock };
  let mockFavoriteService: {
    list: jest.Mock;
    add: jest.Mock;
    remove: jest.Mock;
  };
  let moderation: jest.Mocked<Pick<ModerationService, 'report'>>;

  beforeEach(async () => {
    const mockAccountService = {
      createAccount: jest.fn(),
      createMainAccount: jest.fn(),
      getAllAccounts: jest.fn(),
      getUserAccounts: jest.fn(),
      getUserMainAccount: jest.fn(),
      getUserBalance: jest.fn(),
      getAccountInfo: jest.fn(),
      searchRecipients: jest.fn(),
      listRecipientsByUuids: jest.fn(),
    };

    const mockTransactionService = {
      transfer: jest.fn(),
      transferFromMain: jest.fn(),
      transferFromSystem: jest.fn(),
      processShopTransaction: jest.fn(),
      processTrainerDefeat: jest.fn(),
      getAccountTransactions: jest.fn(),
      getUserTransactions: jest.fn(),
      getAccountTransfers: jest.fn(),
      getUserTransfers: jest.fn(),
      resolveMintAccounts: jest.fn(),
      mintToMainInTransaction: jest.fn(),
      isPartyToTransaction: jest.fn(),
      findWebsiteUserId: jest.fn(),
    };

    const mockModeration = { report: jest.fn() };

    const mockWingullFacadeService = {
      updateBalance: jest.fn(),
      getCurrentBalance: jest.fn(),
    };

    const mockPresence = { isOnline: jest.fn(), onlineUuids: jest.fn() };

    mockFavoriteService = {
      list: jest.fn(),
      add: jest.fn(),
      remove: jest.fn(),
    };

    const mockLogger = {
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StarbankFacadeService,
        { provide: StarbankAccountService, useValue: mockAccountService },
        {
          provide: StarbankTransactionService,
          useValue: mockTransactionService,
        },
        { provide: WingullFacadeService, useValue: mockWingullFacadeService },
        { provide: PresenceService, useValue: mockPresence },
        { provide: StarbankPaymentRequestService, useValue: {} },
        { provide: StarbankMemberService, useValue: {} },
        { provide: StarbankFavoriteService, useValue: mockFavoriteService },
        { provide: ModerationService, useValue: mockModeration },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<StarbankFacadeService>(StarbankFacadeService);
    accountService = module.get(StarbankAccountService);
    transactionService = module.get(StarbankTransactionService);
    wingullFacadeService = module.get(WingullFacadeService);
    logger = module.get(Logger);
    presence = module.get(PresenceService);
    moderation = module.get(ModerationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('favorites', () => {
    it('lists the starred players with presence and no uuid', async () => {
      mockFavoriteService.list.mockResolvedValue([
        {
          uuid: 'u-1',
          name: 'Brisa',
          accountId: 7,
          lastSeenAt: new Date('2026-12-11T10:00:00.000Z'),
        },
        { uuid: 'u-2', name: 'Nuez', accountId: 8, lastSeenAt: null },
      ]);
      presence.isOnline.mockImplementation((uuid: string) => uuid === 'u-2');

      const result = await service.listFavorites('caller-uuid');

      expect(mockFavoriteService.list).toHaveBeenCalledWith('caller-uuid');
      expect(result).toEqual([
        {
          name: 'Brisa',
          accountId: 7,
          online: false,
          lastSeen: '2026-12-11T10:00:00.000Z',
        },
        { name: 'Nuez', accountId: 8, online: true, lastSeen: null },
      ]);
    });

    it('stars and unstars under the caller uuid', async () => {
      await service.addFavorite('caller-uuid', 7);
      await service.removeFavorite('caller-uuid', 7);
      expect(mockFavoriteService.add).toHaveBeenCalledWith('caller-uuid', 7);
      expect(mockFavoriteService.remove).toHaveBeenCalledWith('caller-uuid', 7);
    });
  });

  describe('createAccount', () => {
    it('should create a MAIN account when name is empty', async () => {
      accountService.createMainAccount.mockResolvedValue(
        mockMainAccount as any,
      );

      const result = await service.createAccount('test-uuid-1234', '');

      expect(accountService.createMainAccount).toHaveBeenCalledWith(
        'test-uuid-1234',
        '',
      );
      expect(result).toEqual(mockMainAccount);
    });

    it('should create a SECONDARY account when name is provided', async () => {
      accountService.createAccount.mockResolvedValue(
        mockSecondaryAccount as any,
      );

      const result = await service.createAccount('test-uuid-1234', 'Savings');

      expect(accountService.createAccount).toHaveBeenCalledWith({
        uuid: 'test-uuid-1234',
        name: 'Savings',
        type: AccountType.SECONDARY,
        image: undefined,
      });
      expect(result).toEqual(mockSecondaryAccount);
    });
  });

  describe('createMainAccount', () => {
    it('should delegate to accountService.createMainAccount', async () => {
      accountService.createMainAccount.mockResolvedValue(
        mockMainAccount as any,
      );

      const result = await service.createMainAccount(
        'test-uuid-1234',
        'TestUser',
      );

      expect(accountService.createMainAccount).toHaveBeenCalledWith(
        'test-uuid-1234',
        'TestUser',
      );
      expect(result).toEqual(mockMainAccount);
    });
  });

  describe('getAllAccounts', () => {
    it('should return all accounts', async () => {
      accountService.getAllAccounts.mockResolvedValue([mockMainAccount] as any);

      const result = await service.getAllAccounts();

      expect(accountService.getAllAccounts).toHaveBeenCalledTimes(1);
      expect(result).toEqual([mockMainAccount]);
    });
  });

  describe('getAccounts', () => {
    it('should return accounts for a player', async () => {
      accountService.getUserAccounts.mockResolvedValue([
        mockMainAccount,
      ] as any);

      const result = await service.getAccounts('test-uuid-1234');

      expect(accountService.getUserAccounts).toHaveBeenCalledWith(
        'test-uuid-1234',
      );
      expect(result).toEqual([mockMainAccount]);
    });
  });

  describe('getMainAccount', () => {
    it('should return main account for a player', async () => {
      accountService.getUserMainAccount.mockResolvedValue({
        id: 1,
        balance: 500,
      });

      const result = await service.getMainAccount('test-uuid-1234');

      expect(accountService.getUserMainAccount).toHaveBeenCalledWith(
        'test-uuid-1234',
      );
      expect(result).toEqual({ id: 1, balance: 500 });
    });

    it('should return null when no main account', async () => {
      accountService.getUserMainAccount.mockResolvedValue(null);

      const result = await service.getMainAccount('no-account-uuid');

      expect(result).toBeNull();
    });
  });

  describe('getBalance', () => {
    it('should return balance for a player', async () => {
      accountService.getUserBalance.mockResolvedValue({ balance: 500 });

      const result = await service.getBalance('test-uuid-1234');

      expect(accountService.getUserBalance).toHaveBeenCalledWith(
        'test-uuid-1234',
      );
      expect(result).toEqual({ balance: 500 });
    });
  });

  describe('getAccountInfo', () => {
    it('should return account info', async () => {
      accountService.getAccountInfo.mockResolvedValue(mockMainAccount as any);

      const result = await service.getAccountInfo(1);

      expect(accountService.getAccountInfo).toHaveBeenCalledWith(1);
      expect(result).toEqual(mockMainAccount);
    });

    it('should return null when account not found', async () => {
      accountService.getAccountInfo.mockResolvedValue(null);

      const result = await service.getAccountInfo(999);

      expect(result).toBeNull();
    });
  });

  describe('transfer', () => {
    it('should transfer and attempt to sync in-game balance for MAIN accounts', async () => {
      transactionService.transfer.mockResolvedValue({ transactionId: 55 });
      accountService.getAccountInfo
        .mockResolvedValueOnce(mockMainAccount as any)
        .mockResolvedValueOnce(mockSecondaryAccount as any);
      wingullFacadeService.updateBalance.mockResolvedValue(undefined);

      const result = await service.transfer(1, 2, 100, 'test transfer');

      expect(result).toEqual({ transactionId: 55 });

      expect(transactionService.transfer).toHaveBeenCalledWith(
        {
          from: 1,
          to: 2,
          amount: 100,
          concept: 'test transfer',
        },
        undefined,
        undefined,
      );
      // Only MAIN account should trigger balance sync
      expect(wingullFacadeService.updateBalance).toHaveBeenCalledTimes(1);
    });

    it('should not throw if in-game balance sync fails after transfer', async () => {
      transactionService.transfer.mockResolvedValue({ transactionId: 56 });
      accountService.getAccountInfo.mockRejectedValue(
        new Error('wingull down'),
      );

      await expect(service.transfer(1, 2, 50, 'test')).resolves.toEqual({
        transactionId: 56,
      });
      expect(logger.warn).toHaveBeenCalled();
    });
  });

  describe('transferFromMain', () => {
    it('should transfer from main and sync in-game balance', async () => {
      transactionService.transferFromMain.mockResolvedValue(undefined);
      accountService.getUserMainAccount.mockResolvedValue({
        id: 1,
        balance: 400,
      });
      wingullFacadeService.updateBalance.mockResolvedValue(undefined);

      await service.transferFromMain('test-uuid-1234', 2, 100, 'rent');

      expect(transactionService.transferFromMain).toHaveBeenCalledWith(
        {
          uuid: 'test-uuid-1234',
          to: 2,
          amount: 100,
          concept: 'rent',
        },
        undefined,
      );
      expect(wingullFacadeService.updateBalance).toHaveBeenCalled();
    });

    it('should not throw if in-game balance sync fails', async () => {
      transactionService.transferFromMain.mockResolvedValue(undefined);
      accountService.getUserMainAccount.mockRejectedValue(new Error('timeout'));

      await expect(
        service.transferFromMain('test-uuid-1234', 2, 50, 'test'),
      ).resolves.not.toThrow();
      expect(logger.warn).toHaveBeenCalled();
    });
  });

  describe('transferFromSystem', () => {
    it('should transfer from system and sync balance for MAIN accounts', async () => {
      transactionService.transferFromSystem.mockResolvedValue(undefined);
      accountService.getAccountInfo.mockResolvedValue(mockMainAccount as any);
      wingullFacadeService.updateBalance.mockResolvedValue(undefined);

      await service.transferFromSystem(1, 100, 'welcome bonus');

      expect(transactionService.transferFromSystem).toHaveBeenCalledWith(
        1,
        100,
        'welcome bonus',
      );
      expect(wingullFacadeService.updateBalance).toHaveBeenCalled();
    });

    it('should not sync balance for SECONDARY accounts', async () => {
      transactionService.transferFromSystem.mockResolvedValue(undefined);
      accountService.getAccountInfo.mockResolvedValue(
        mockSecondaryAccount as any,
      );

      await service.transferFromSystem(2, 50, 'reward');

      expect(wingullFacadeService.updateBalance).not.toHaveBeenCalled();
    });
  });

  describe('shop', () => {
    it('should process shop transaction and sync balance', async () => {
      const shopData = { uuid: 'test-uuid-1234', items: [], total: 100 };
      transactionService.processShopTransaction.mockResolvedValue(undefined);
      accountService.getUserMainAccount.mockResolvedValue({
        id: 1,
        balance: 400,
      });
      wingullFacadeService.updateBalance.mockResolvedValue(undefined);

      await service.shop(shopData as any);

      expect(transactionService.processShopTransaction).toHaveBeenCalledWith(
        shopData,
      );
      expect(wingullFacadeService.updateBalance).toHaveBeenCalled();
    });
  });

  describe('trainerDefeat', () => {
    it('should get current balance and process trainer defeat', async () => {
      wingullFacadeService.getCurrentBalance.mockResolvedValue(1000);
      transactionService.processTrainerDefeat.mockResolvedValue(undefined);

      await service.trainerDefeat(200, 'test-uuid-1234');

      expect(wingullFacadeService.getCurrentBalance).toHaveBeenCalledWith(
        'test-uuid-1234',
        200,
      );
      expect(transactionService.processTrainerDefeat).toHaveBeenCalledWith(
        { uuid: 'test-uuid-1234', money: 200 },
        1000,
      );
    });
  });

  /**
   * These two read a per-ACCOUNT history by numeric id, so they carry an
   * ownership check the per-uuid reads do not need. The caller uuid is the
   * third argument, and the account must be one of theirs.
   */
  describe('getTransactions', () => {
    const OWNER = 'test-uuid-1234';
    const ownsAccountOne = () =>
      accountService.getUserAccounts.mockResolvedValue([{ id: 1 }] as any);

    it('should return transactions with default limit', async () => {
      ownsAccountOne();
      transactionService.getAccountTransactions.mockResolvedValue([
        mockTransaction,
      ] as any);

      const result = await service.getTransactions(1, { limit: 50 }, OWNER);

      expect(transactionService.getAccountTransactions).toHaveBeenCalledWith(
        1,
        { limit: 50 },
        OWNER,
      );
      expect(result).toEqual([mockTransaction]);
    });

    it('should pass custom limit', async () => {
      ownsAccountOne();
      transactionService.getAccountTransactions.mockResolvedValue([]);

      await service.getTransactions(1, { limit: 10 }, OWNER);

      expect(transactionService.getAccountTransactions).toHaveBeenCalledWith(
        1,
        { limit: 10 },
        OWNER,
      );
    });

    it('forwards before / from / to to the service', async () => {
      ownsAccountOne();
      transactionService.getAccountTransactions.mockResolvedValue([]);
      const range = {
        limit: 500,
        before: 90,
        from: '2026-12-01T00:00:00.000Z',
        to: '2027-01-01T00:00:00.000Z',
      };

      await service.getTransactions(1, range, OWNER);

      expect(transactionService.getAccountTransactions).toHaveBeenCalledWith(
        1,
        range,
        OWNER,
      );
    });

    it('refuses an account the caller does not own', async () => {
      accountService.getUserAccounts.mockResolvedValue([{ id: 99 }] as any);

      await expectForbidden(service.getTransactions(1, { limit: 50 }, OWNER));
      // The read must not happen at all, not merely be discarded afterwards.
      expect(transactionService.getAccountTransactions).not.toHaveBeenCalled();
    });

    it('refuses when no caller is supplied', async () => {
      await expectForbidden(service.getTransactions(1, { limit: 50 }));
      expect(transactionService.getAccountTransactions).not.toHaveBeenCalled();
    });
  });

  describe('getTransactionsByUUID', () => {
    it('should return transactions for user by UUID with default limit', async () => {
      transactionService.getUserTransactions.mockResolvedValue([
        mockTransaction,
      ] as any);

      const result = await service.getTransactionsByUUID('test-uuid-1234', {
        limit: 50,
      });

      expect(transactionService.getUserTransactions).toHaveBeenCalledWith(
        'test-uuid-1234',
        { limit: 50 },
      );
      expect(result).toEqual([mockTransaction]);
    });
  });

  describe('listOnlineRecipients', () => {
    it('asks for the online uuids, excludes the caller and returns uuid-free recipients', async () => {
      presence.onlineUuids.mockReturnValue(['u-1', 'u-2']);
      accountService.listRecipientsByUuids.mockResolvedValue([
        { uuid: 'u-1', name: 'Ash', accountId: 11, lastSeenAt: null },
      ]);

      const result = await service.listOnlineRecipients('caller-uuid');

      expect(accountService.listRecipientsByUuids).toHaveBeenCalledWith(
        ['u-1', 'u-2'],
        'caller-uuid',
      );
      expect(result).toEqual([
        { name: 'Ash', accountId: 11, online: true, lastSeen: null },
      ]);
    });
  });

  describe('searchRecipients', () => {
    const SEEN = new Date('2026-12-10T08:00:00.000Z');

    it('maps presence to online, drops the uuid and sends lastSeen only when offline', async () => {
      accountService.searchRecipients.mockResolvedValue([
        { uuid: 'u-on', name: 'Ash', accountId: 11, lastSeenAt: SEEN },
        { uuid: 'u-off', name: 'Ashley', accountId: 12, lastSeenAt: SEEN },
        { uuid: 'u-new', name: 'Asher', accountId: 13, lastSeenAt: null },
      ]);
      presence.isOnline.mockImplementation((uuid: string) => uuid === 'u-on');

      const result = await service.searchRecipients('As', 'caller-uuid');

      expect(accountService.searchRecipients).toHaveBeenCalledWith(
        'As',
        'caller-uuid',
      );
      expect(result).toEqual([
        { name: 'Ash', accountId: 11, online: true, lastSeen: null },
        {
          name: 'Ashley',
          accountId: 12,
          online: false,
          lastSeen: SEEN.toISOString(),
        },
        { name: 'Asher', accountId: 13, online: false, lastSeen: null },
      ]);
      // The response carries no uuid and no balance.
      for (const recipient of result) {
        expect(Object.keys(recipient).sort()).toEqual([
          'accountId',
          'lastSeen',
          'name',
          'online',
        ]);
      }
    });
  });

  describe('getTransfers', () => {
    it('refuses an account the caller does not own', async () => {
      accountService.getUserAccounts.mockResolvedValue([{ id: 99 }] as any);

      await expectForbidden(service.getTransfers(1, 'test-uuid-1234'));
      expect(transactionService.getAccountTransfers).not.toHaveBeenCalled();
    });

    it('should return last 10 transfers for account', async () => {
      transactionService.getAccountTransfers.mockResolvedValue([
        mockTransaction,
      ] as any);

      accountService.getUserAccounts.mockResolvedValue([{ id: 1 }] as any);

      const result = await service.getTransfers(1, 'test-uuid-1234');

      expect(transactionService.getAccountTransfers).toHaveBeenCalledWith(
        1,
        10,
      );
      expect(result).toEqual([mockTransaction]);
    });
  });

  describe('getTransfersByUUID', () => {
    it('should return last 10 transfers for player by UUID', async () => {
      transactionService.getUserTransfers.mockResolvedValue([
        mockTransaction,
      ] as any);

      const result = await service.getTransfersByUUID('test-uuid-1234');

      expect(transactionService.getUserTransfers).toHaveBeenCalledWith(
        'test-uuid-1234',
        10,
      );
      expect(result).toEqual([mockTransaction]);
    });
  });

  describe('reward mint', () => {
    const tx = { marker: 'tx' } as never;
    const mint = {
      toAccountId: 1,
      fromAccountId: 9,
      amount: 500,
      reason: 'Racha Arcade día 4',
      idempotencyKey: 'streak:test-uuid-1234:2026-12-08',
    };

    it('resolveMintAccounts passes through', async () => {
      transactionService.resolveMintAccounts.mockResolvedValue({
        toAccountId: 1,
        fromAccountId: 9,
      });

      await expect(
        service.resolveMintAccounts('test-uuid-1234'),
      ).resolves.toEqual({ toAccountId: 1, fromAccountId: 9 });
      expect(transactionService.resolveMintAccounts).toHaveBeenCalledWith(
        'test-uuid-1234',
      );
    });

    it('mintRewardInTransaction mints on the given tx and does not push', async () => {
      transactionService.mintToMainInTransaction.mockResolvedValue({
        transactionId: 3,
        replayed: false,
      });

      await expect(service.mintRewardInTransaction(tx, mint)).resolves.toEqual({
        transactionId: 3,
        replayed: false,
      });
      expect(transactionService.mintToMainInTransaction).toHaveBeenCalledWith(
        tx,
        mint,
      );
      expect(wingullFacadeService.updateBalance).not.toHaveBeenCalled();
      expect(accountService.getUserMainAccount).not.toHaveBeenCalled();
    });

    it('pushBalanceToGame sends the committed MAIN balance', async () => {
      accountService.getUserMainAccount.mockResolvedValue(mockMainAccount);
      wingullFacadeService.updateBalance.mockResolvedValue(undefined as any);

      await service.pushBalanceToGame('test-uuid-1234');

      expect(wingullFacadeService.updateBalance).toHaveBeenCalledWith({
        balance: 500,
        type: AccountType.MAIN,
        uuid: 'test-uuid-1234',
      });
    });

    it('pushBalanceToGame swallows a game failure and warns', async () => {
      accountService.getUserMainAccount.mockResolvedValue(mockMainAccount);
      wingullFacadeService.updateBalance.mockRejectedValue(new Error('down'));

      await expect(
        service.pushBalanceToGame('test-uuid-1234'),
      ).resolves.toBeUndefined();
      expect(logger.warn).toHaveBeenCalled();
    });

    it('pushBalanceToGame does nothing without a MAIN account', async () => {
      accountService.getUserMainAccount.mockResolvedValue(null);

      await service.pushBalanceToGame('test-uuid-1234');

      expect(wingullFacadeService.updateBalance).not.toHaveBeenCalled();
    });
  });

  describe('reportMovement', () => {
    it('refuses a player who is not a party to the movement', async () => {
      transactionService.isPartyToTransaction.mockResolvedValue(false);

      await expect(
        service.reportMovement(9, { reason: 'other' }, 'test-uuid-1234'),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(moderation.report).not.toHaveBeenCalled();
    });

    it('refuses a player with no linked website account', async () => {
      transactionService.isPartyToTransaction.mockResolvedValue(true);
      transactionService.findWebsiteUserId.mockResolvedValue(null);

      await expect(
        service.reportMovement(9, { reason: 'other' }, 'test-uuid-1234'),
      ).rejects.toMatchObject({ code: 'BANK_REPORT_NO_WEB_ACCOUNT' });
      expect(moderation.report).not.toHaveBeenCalled();
    });

    it('files reason other with the Starbank reason and the text in detail', async () => {
      transactionService.isPartyToTransaction.mockResolvedValue(true);
      transactionService.findWebsiteUserId.mockResolvedValue(5);
      moderation.report.mockResolvedValue({
        received: true,
        duplicate: false,
        reportId: 31,
      });

      const res = await service.reportMovement(
        9,
        { reason: 'wrong_amount', detail: 'Eran 500' },
        'test-uuid-1234',
      );

      expect(res).toEqual({ reportId: 31, duplicate: false });
      expect(moderation.report).toHaveBeenCalledWith(
        5,
        {
          contentType: 'starbank_movement',
          contentId: '9',
          reason: 'other',
          detail: 'El importe no es correcto: Eran 500',
        },
        { dedicatedEntry: true },
      );
    });

    it('throws instead of showing R-0000 when the report id cannot be read back', async () => {
      transactionService.isPartyToTransaction.mockResolvedValue(true);
      transactionService.findWebsiteUserId.mockResolvedValue(5);
      moderation.report.mockResolvedValue({
        received: true,
        duplicate: false,
      } as any);

      await expect(
        service.reportMovement(9, { reason: 'other' }, 'test-uuid-1234'),
      ).rejects.toThrow(/could not be read back/);
    });
  });
});
