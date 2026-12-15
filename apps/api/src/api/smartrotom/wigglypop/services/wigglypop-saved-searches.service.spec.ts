import { Logger } from 'nestjs-pino';
import { env } from '@/config/env';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/user-error';
import {
  AlertListing,
  WigglypopSavedSearchesService,
} from './wigglypop-saved-searches.service';

// The kill switch is read at call time, so the flag is swapped per test.
jest.mock('@/config/env', () => ({
  env: { WIGGLYPOP_SAVED_SEARCH_ALERTS: true },
}));

const OWNER = 'owner-uuid';
const SELLER = 'seller-uuid';

const row = (over: Record<string, unknown> = {}) => ({
  id: 1,
  uuid: OWNER,
  name: 'Garchomp',
  criteria: { search: 'garchomp' },
  alerts: true,
  createdAt: new Date(),
  lastNotifiedAt: null,
  ...over,
});

const listing = (over: Partial<AlertListing> = {}): AlertListing => ({
  id: 77,
  sellerUuid: SELLER,
  title: 'Garchomp 6IV',
  kind: 'mon',
  format: 'fixed',
  price: 5000,
  mons: [
    {
      species: 'Garchomp',
      rarity: 'epico',
      shiny: false,
      legendary: false,
      ivs: [31, 31, 31, 31, 31, 31],
      type1: 'dragon',
      type2: 'ground',
    },
  ],
  items: [],
  ...over,
});

describe('WigglypopSavedSearchesService', () => {
  const repository = {
    listByOwner: jest.fn(),
    countByOwner: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    deleteOwned: jest.fn(),
    listAlertCandidates: jest.fn(),
    claimAlert: jest.fn(),
  };
  const notify = { savedSearchMatch: jest.fn() };
  const logger = { error: jest.fn() };
  let service: WigglypopSavedSearchesService;

  beforeEach(() => {
    jest.clearAllMocks();
    (env as any).WIGGLYPOP_SAVED_SEARCH_ALERTS = true;
    repository.listAlertCandidates.mockResolvedValue([row()]);
    repository.claimAlert.mockResolvedValue(true);
    notify.savedSearchMatch.mockResolvedValue(undefined);
    service = new WigglypopSavedSearchesService(
      logger as unknown as Logger,
      repository as any,
      notify as any,
    );
  });

  describe('create', () => {
    it('refuses the 11th search with WP_SAVED_LIMIT and writes nothing', async () => {
      repository.countByOwner.mockResolvedValue(10);
      await expect(
        service.create(OWNER, { name: 'x', criteria: {} } as any),
      ).rejects.toMatchObject({
        constructor: ConflictError,
        code: ApiErrorCode.WP_SAVED_LIMIT,
      });
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('saves a normalised criteria with alerts off by default', async () => {
      repository.countByOwner.mockResolvedValue(9);
      repository.create.mockResolvedValue(row({ alerts: false }));
      await service.create(OWNER, {
        name: 'Mi búsqueda',
        criteria: {
          search: ' garchomp ',
          formats: [],
          shinyOnly: false,
          priceMax: 100,
        },
      } as any);
      expect(repository.create).toHaveBeenCalledWith(
        OWNER,
        'Mi búsqueda',
        { search: 'garchomp', priceMax: 100 },
        false,
      );
    });
  });

  describe('owner-only reads and writes', () => {
    it("update and remove report a search that is not the caller's as missing", async () => {
      repository.update.mockResolvedValue(null);
      repository.deleteOwned.mockResolvedValue(false);
      expect(
        await service.update(OWNER, 5, { alerts: true } as any),
      ).toBeNull();
      expect(await service.remove(OWNER, 5)).toBe(false);
      expect(repository.update).toHaveBeenCalledWith(5, OWNER, {
        name: undefined,
        alerts: true,
      });
      expect(repository.deleteOwned).toHaveBeenCalledWith(5, OWNER);
    });
  });

  describe('notifyNewListing', () => {
    it('notifies the owner of a matching search with a link target of the listing id', async () => {
      await service.notifyNewListing(listing());
      expect(repository.listAlertCandidates).toHaveBeenCalledWith(
        SELLER,
        'mon',
        60,
      );
      expect(repository.claimAlert).toHaveBeenCalledWith(1, 60);
      expect(notify.savedSearchMatch).toHaveBeenCalledWith(
        OWNER,
        'Garchomp',
        77,
      );
    });

    it('sends nothing when the kill switch is off, and does not even read', async () => {
      (env as any).WIGGLYPOP_SAVED_SEARCH_ALERTS = false;
      await service.notifyNewListing(listing());
      expect(repository.listAlertCandidates).not.toHaveBeenCalled();
      expect(notify.savedSearchMatch).not.toHaveBeenCalled();
    });

    it('skips a search the listing does not match, without claiming it', async () => {
      await service.notifyNewListing(listing({ title: 'Pikachu', mons: [] }));
      expect(repository.claimAlert).not.toHaveBeenCalled();
      expect(notify.savedSearchMatch).not.toHaveBeenCalled();
    });

    it('throttle: a lost claim (affectedRows 0) sends nothing', async () => {
      repository.claimAlert.mockResolvedValue(false);
      await service.notifyNewListing(listing());
      expect(repository.claimAlert).toHaveBeenCalledTimes(1);
      expect(notify.savedSearchMatch).not.toHaveBeenCalled();
    });

    it("the seller's own search and searches with alerts off are excluded by the candidate read", async () => {
      // The exclusion lives in the SQL (alerts = 1, uuid <> seller): the service must pass the
      // seller and trust the read. A repository that returns nothing yields no notification.
      repository.listAlertCandidates.mockResolvedValue([]);
      await service.notifyNewListing(listing());
      expect(repository.listAlertCandidates.mock.calls[0][0]).toBe(SELLER);
      expect(notify.savedSearchMatch).not.toHaveBeenCalled();
    });

    it('notifies each matching search once and only the ones it claimed', async () => {
      repository.listAlertCandidates.mockResolvedValue([
        row({ id: 1, uuid: 'a', name: 'A' }),
        row({ id: 2, uuid: 'b', name: 'B' }),
        row({ id: 3, uuid: 'c', name: 'C' }),
      ]);
      repository.claimAlert
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);
      await service.notifyNewListing(listing());
      expect(notify.savedSearchMatch).toHaveBeenCalledTimes(2);
      expect(notify.savedSearchMatch).toHaveBeenCalledWith('a', 'A', 77);
      expect(notify.savedSearchMatch).toHaveBeenCalledWith('c', 'C', 77);
    });

    it('never throws: a failing read is logged and swallowed', async () => {
      repository.listAlertCandidates.mockRejectedValue(new Error('db down'));
      await expect(
        service.notifyNewListing(listing()),
      ).resolves.toBeUndefined();
      expect(logger.error).toHaveBeenCalled();
    });
  });
});
