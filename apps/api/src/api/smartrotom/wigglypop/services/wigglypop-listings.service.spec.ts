import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { WigglypopListingsService } from './wigglypop-listings.service';
import { WigglypopValuationService } from './wigglypop-valuation.service';
import { WigglypopSavedSearchesService } from './wigglypop-saved-searches.service';
import { WigglypopListingsRepository } from '../repositories/wigglypop-listings.repository';
import { WigglypopTradingRepository } from '../repositories/wigglypop-trading.repository';
import { WigglypopOrdersRepository } from '../repositories/wigglypop-orders.repository';
import { WingullFacadeService } from '../../wingull/wingull.facade.service';
import { PokemonFacadeService } from '../../pokemon/pokemon.facade.service';
import { pokemonKey } from '../_shared/pokemon-key.util';

const SELLER = 'seller-uuid';

// A real mon sitting in box 2, slot 7 of the seller's live PC.
const LIVE_MON = {
  dex: 445,
  species: 'Garchomp',
  name: 'Garchomp',
  palette: 'none',
  nature: 'Jolly',
  ability: 'Rough Skin',
  level: 100,
  item: 'pixelmon:leftovers',
  ivs: [31, 31, 31, 31, 31, 31],
  evs: [0, 252, 0, 0, 4, 252],
  stats: [341, 359, 226, 176, 206, 333],
  moves: ['Earthquake', 'Dragon Claw', null, null],
};

const LIVE_KEY = pokemonKey({
  dex: LIVE_MON.dex,
  palette: LIVE_MON.palette,
  nature: LIVE_MON.nature,
  ability: LIVE_MON.ability,
  ivs: LIVE_MON.ivs,
});

const PC = {
  boxes: [
    { boxNumber: 0, pokemon: [] },
    { boxNumber: 1, pokemon: [] },
    { boxNumber: 2, pokemon: [{ pokemon: LIVE_MON, box: 2, index: 7 }] },
  ],
};

describe('WigglypopListingsService', () => {
  let service: WigglypopListingsService;

  const listingsRepository = {
    create: jest.fn(),
    findById: jest.fn(),
    findSellerUsername: jest.fn(),
    findUsernamesByUuids: jest.fn(),
    findCatalogEntries: jest.fn(),
    listCatalog: jest.fn(),
    findSalePricesByDex: jest.fn(),
    findCustodyLock: jest.fn(),
    lockMon: jest.fn(),
    releaseCustodyByListing: jest.fn(),
    transition: jest.fn(),
    search: jest.fn(),
    delete: jest.fn(),
    update: jest.fn(),
    puestoPage: jest.fn(),
    puestoCounts: jest.fn(),
    puestoKpis: jest.fn(),
  };
  const tradingRepository = {};
  const ordersRepository = {};
  const wingull = { getPC: jest.fn() };
  const pokemon = { getPokemonByDex: jest.fn() };
  const savedSearches = { notifyNewListing: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    wingull.getPC.mockResolvedValue(PC);
    listingsRepository.findSellerUsername.mockResolvedValue('Luisca');
    listingsRepository.findUsernamesByUuids.mockResolvedValue(new Map());
    listingsRepository.findCatalogEntries.mockResolvedValue([]);
    listingsRepository.findCustodyLock.mockResolvedValue(null); // No lock by default
    listingsRepository.lockMon.mockResolvedValue(undefined); // Lock succeeds by default
    listingsRepository.releaseCustodyByListing.mockResolvedValue(undefined);
    listingsRepository.transition.mockResolvedValue(1);
    listingsRepository.search.mockResolvedValue({ items: [], total: 0 });
    savedSearches.notifyNewListing.mockResolvedValue(undefined);
    pokemon.getPokemonByDex.mockReturnValue({
      forms: [{ name: 'Normal', types: ['dragon', 'ground'] }],
    });
    listingsRepository.delete.mockResolvedValue(true);
    listingsRepository.create.mockImplementation(async (listing) => ({
      id: 1,
      ...listing,
      status: 'activo',
      views: 0,
      currentBid: 0,
      bids: 0,
      minIncrement: 50,
      escrow: listing.escrow ?? true,
      startsAt: null,
      soldAt: null,
      soldFor: null,
      soldOrderId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      mons: [],
      items: [],
      watchers: 0,
      offers: 0,
    }));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WigglypopListingsService,
        WigglypopValuationService,
        {
          provide: Logger,
          useValue: { log: jest.fn(), error: jest.fn(), warn: jest.fn() },
        },
        { provide: WigglypopListingsRepository, useValue: listingsRepository },
        { provide: WigglypopTradingRepository, useValue: tradingRepository },
        { provide: WigglypopOrdersRepository, useValue: ordersRepository },
        { provide: WingullFacadeService, useValue: wingull },
        { provide: PokemonFacadeService, useValue: pokemon },
        { provide: WigglypopSavedSearchesService, useValue: savedSearches },
      ],
    }).compile();

    service = module.get(WigglypopListingsService);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // The "Propiedad verificada (PC)" badge means exactly this and nothing else.
  describe('PC ownership verification (kind: mon)', () => {
    it('accepts a mon that really is at the given slot with the given hash', async () => {
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      expect(wingull.getPC).toHaveBeenCalledWith(SELLER);
      expect(listingsRepository.create).toHaveBeenCalled();
    });

    it('hands the created listing to the saved-search alerts once, after it exists', async () => {
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      expect(savedSearches.notifyNewListing).toHaveBeenCalledTimes(1);
      const arg = savedSearches.notifyNewListing.mock.calls[0][0];
      expect(arg).toMatchObject({
        id: 1,
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
      });
      expect(arg.mons[0]).toMatchObject({
        species: 'Garchomp',
        type1: 'dragon',
        type2: 'ground',
      });
    });

    it('does not run the alerts when the create is refused', async () => {
      listingsRepository.findCustodyLock.mockResolvedValue({ id: 9 });
      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'mon',
          format: 'fixed',
          price: 15000,
          mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
        } as any),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(savedSearches.notifyNewListing).not.toHaveBeenCalled();
    });

    it('rejects a mon whose hash does not match the slot — it was moved or swapped', async () => {
      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'mon',
          format: 'fixed',
          price: 15000,
          mon: {
            pokemonKey: 'not-the-real-hash',
            sourceBox: 2,
            sourceIndex: 7,
          },
        } as any),
      ).rejects.toThrow(/is not the one you selected/);

      expect(listingsRepository.create).not.toHaveBeenCalled();
    });

    it('rejects a slot that holds no Pokémon at all', async () => {
      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'mon',
          format: 'fixed',
          price: 15000,
          mon: { pokemonKey: LIVE_KEY, sourceBox: 0, sourceIndex: 3 },
        } as any),
      ).rejects.toThrow(/no Pokémon in box 0, slot 3/);
    });

    it('rebuilds the snapshot from the LIVE PC, ignoring what the client claimed', async () => {
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        // A hostile client claiming a level-1 0IV mon, hoping to be believed.
        mon: {
          pokemonKey: LIVE_KEY,
          sourceBox: 2,
          sourceIndex: 7,
          level: 1,
          ivs: [0, 0, 0, 0, 0, 0],
          species: 'Magikarp',
        },
      } as any);

      const [, mons] = listingsRepository.create.mock.calls[0];
      // The stored snapshot is the REAL mon, not the claimed one.
      expect(mons[0].species).toBe('Garchomp');
      expect(mons[0].level).toBe(100);
      expect(mons[0].ivs).toEqual([31, 31, 31, 31, 31, 31]);
      expect(mons[0].rarity).toBe('epico');
    });

    it('accepts the box/index spelling as well as sourceBox/sourceIndex', async () => {
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, box: 2, index: 7 },
      } as any);

      const [, mons] = listingsRepository.create.mock.calls[0];
      expect(mons[0].sourceBox).toBe(2);
      expect(mons[0].sourceIndex).toBe(7);
    });

    it('needs a slot at all', async () => {
      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'mon',
          format: 'fixed',
          price: 15000,
          mon: { pokemonKey: LIVE_KEY },
        } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('item listings (kind: item)', () => {
    it('records a declared item WITHOUT any ownership check — there is no bag API', async () => {
      listingsRepository.findCatalogEntries.mockResolvedValue([
        {
          id: 'pixelmon:master_ball',
          name: 'Master Ball',
          category: 'pokeballs',
          refPrice: 30000,
          sprite: null,
        },
      ]);
      await service.create({
        sellerUuid: SELLER,
        kind: 'item',
        format: 'fixed',
        title: 'Master Ball',
        price: 30000,
        item: {
          itemId: 'pixelmon:master_ball',
          itemName: 'Master Ball',
          category: 'pokeballs',
          qty: 1,
          unitPrice: 30000,
        },
      } as any);

      // The PC is never even read for an item listing.
      expect(wingull.getPC).not.toHaveBeenCalled();

      const [, , items] = listingsRepository.create.mock.calls[0];
      expect(items[0]).toMatchObject({
        itemId: 'pixelmon:master_ball',
        itemName: 'Master Ball',
        qty: 1,
        unitPrice: 30000,
      });
    });

    it('rejects an item that is not in the catalogue and writes nothing', async () => {
      listingsRepository.findCatalogEntries.mockResolvedValue([]);

      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'item',
          format: 'fixed',
          price: 500,
          item: { itemId: 'pixelmon:mystery', qty: 2, unitPrice: 250 },
        } as any),
      ).rejects.toThrow(/Unknown catalogue item/);
      expect(listingsRepository.create).not.toHaveBeenCalled();
    });

    it('falls back to the catalogue for anything the client did not send', async () => {
      listingsRepository.findCatalogEntries.mockResolvedValue([
        {
          id: 'pixelmon:rare_candy',
          name: 'Rare Candy',
          category: 'consumibles',
          refPrice: 800,
          sprite: null,
        },
      ]);

      await service.create({
        sellerUuid: SELLER,
        kind: 'item',
        format: 'fixed',
        price: 1600,
        item: { itemId: 'pixelmon:rare_candy', qty: 2 },
      } as any);

      const [, , items] = listingsRepository.create.mock.calls[0];
      expect(items[0]).toMatchObject({
        itemName: 'Rare Candy',
        category: 'consumibles',
        unitPrice: 800,
      });
    });

    it('rejects an item listing with no item', async () => {
      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'item',
          format: 'fixed',
          price: 100,
        } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('auction duration', () => {
    it('converts durationDays into an ends_at on the SERVER clock', async () => {
      const before = Date.now();

      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'auction',
        price: 5000,
        durationDays: 3,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      const [listing] = listingsRepository.create.mock.calls[0];
      const expected = before + 3 * 24 * 60 * 60 * 1000;

      expect(listing.endsAt).toBeInstanceOf(Date);
      // Within a second of "now + 3 days" — the client sent no timestamp at all.
      expect(Math.abs(listing.endsAt.getTime() - expected)).toBeLessThan(1000);
    });

    it('refuses an auction with neither a duration nor an end', async () => {
      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'mon',
          format: 'auction',
          price: 5000,
          mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
        } as any),
      ).rejects.toThrow(/durationDays/);
    });

    const auction = (extra: Record<string, unknown>) =>
      ({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'auction',
        price: 5000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
        ...extra,
      }) as any;
    const inHours = (h: number) =>
      new Date(Date.now() + h * 3_600_000).toISOString();

    it('refuses an explicit end date in the past, naming endsAt', async () => {
      await expect(
        service.create(
          auction({ endsAt: new Date(Date.now() - 1000).toISOString() }),
        ),
      ).rejects.toThrow(/^endsAt:/);
      expect(listingsRepository.create).not.toHaveBeenCalled();
    });

    it('refuses an explicit end under one hour away', async () => {
      await expect(
        service.create(auction({ endsAt: inHours(0.5) })),
      ).rejects.toThrow(/^endsAt:/);
    });

    it('refuses an explicit end more than seven days away', async () => {
      await expect(
        service.create(auction({ endsAt: inHours(24 * 7 + 1) })),
      ).rejects.toThrow(/^endsAt:/);
    });

    it('accepts an explicit end inside the window', async () => {
      await service.create(auction({ endsAt: inHours(48) }));
      expect(listingsRepository.create).toHaveBeenCalledTimes(1);
    });

    it('carries the WP_AUCTION_BOUNDS code', async () => {
      const err = await service
        .create(auction({ endsAt: inHours(0.5) }))
        .catch((e) => e);
      expect(err).toBeInstanceOf(BadRequestException);
      expect(err.getResponse()).toMatchObject({ code: 'WP_AUCTION_BOUNDS' });
    });

    it('refuses a buy-now price below the starting price', async () => {
      await expect(
        service.create(auction({ durationDays: 2, buyNow: 4999 })),
      ).rejects.toThrow(/^buyNow:/);
    });

    it('refuses an increment of 0 or above the starting price', async () => {
      await expect(
        service.create(auction({ durationDays: 2, minIncrement: 0 })),
      ).rejects.toThrow(/^minIncrement:/);
      await expect(
        service.create(auction({ durationDays: 2, minIncrement: 5001 })),
      ).rejects.toThrow(/^minIncrement:/);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('listing refusals that carry a code', () => {
    const fixed = {
      sellerUuid: SELLER,
      kind: 'mon',
      format: 'fixed',
      price: 15000,
      mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
    } as any;

    it('a Pokémon already locked is a 409 WP_ALREADY_LISTED', async () => {
      listingsRepository.findCustodyLock.mockResolvedValue(9);
      const err = await service.create(fixed).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'WP_ALREADY_LISTED' });
    });

    it('losing the lock race (ER_DUP_ENTRY) is the same 409 and deletes the listing', async () => {
      listingsRepository.lockMon.mockRejectedValueOnce(
        Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }),
      );
      const err = await service.create(fixed).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'WP_ALREADY_LISTED' });
      expect(listingsRepository.delete).toHaveBeenCalledWith(1);
    });

    it('a Pokémon that left the PC is a 409 WP_MON_GONE', async () => {
      const err = await service
        .create({ ...fixed, mon: { ...fixed.mon, sourceIndex: 99 } })
        .catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'WP_MON_GONE' });
    });

    it('an unreadable PC stays a plain 400', async () => {
      wingull.getPC.mockRejectedValue(new Error('down'));
      await expect(service.create(fixed)).rejects.toThrow(BadRequestException);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('update: only activo <-> pausado (D13)', () => {
    const open = (over: Record<string, unknown> = {}) => ({
      id: 1,
      sellerUuid: SELLER,
      status: 'activo',
      format: 'fixed',
      bids: 0,
      mons: [],
      items: [],
      watchers: 0,
      offers: 0,
      ...over,
    });
    const refused = async (promise: Promise<unknown>) => {
      const err: any = await promise.catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'WP_STATUS_TRANSITION' });
    };

    beforeEach(() => {
      listingsRepository.update = jest
        .fn()
        .mockImplementation(async () => open());
    });

    it.each([
      ['activo', 'pausado'],
      ['pausado', 'activo'],
    ])('allows %s -> %s through a conditional transition', async (from, to) => {
      listingsRepository.findById.mockResolvedValue(open({ status: from }));
      await service.update(1, { status: to, actorUuid: SELLER });
      expect(listingsRepository.transition).toHaveBeenCalledWith(1, [from], to);
    });

    it.each(['reservado', 'vendido', 'cancelado'])(
      'refuses to edit a %s listing',
      async (status) => {
        listingsRepository.findById.mockResolvedValue(open({ status }));
        await refused(service.update(1, { price: 10, actorUuid: SELLER }));
        await refused(
          service.update(1, { status: 'activo', actorUuid: SELLER }),
        );
        expect(listingsRepository.transition).not.toHaveBeenCalled();
      },
    );

    it.each(['reservado', 'vendido', 'cancelado'])(
      'refuses to move a listing TO %s',
      async (target) => {
        listingsRepository.findById.mockResolvedValue(open());
        await refused(service.update(1, { status: target, actorUuid: SELLER }));
      },
    );

    it('an auction with bids cannot be paused or repriced, but a note is fine', async () => {
      listingsRepository.findById.mockResolvedValue(
        open({ format: 'auction', bids: 2 }),
      );
      await refused(
        service.update(1, { status: 'pausado', actorUuid: SELLER }),
      );
      await refused(service.update(1, { price: 10, actorUuid: SELLER }));
      await service.update(1, { note: 'hola', actorUuid: SELLER });
      expect(listingsRepository.update).toHaveBeenCalledWith(1, {
        price: undefined,
        note: 'hola',
      });
    });

    it('an auction without bids may be repriced', async () => {
      listingsRepository.findById.mockResolvedValue(
        open({ format: 'auction' }),
      );
      await service.update(1, { price: 10, actorUuid: SELLER });
      expect(listingsRepository.update).toHaveBeenCalledWith(1, {
        price: 10,
        note: undefined,
      });
    });

    it('a status change that loses the race to an order is refused', async () => {
      listingsRepository.findById.mockResolvedValue(open());
      listingsRepository.transition.mockResolvedValue(0);
      await refused(
        service.update(1, { status: 'pausado', actorUuid: SELLER }),
      );
    });

    it('refuses another seller', async () => {
      listingsRepository.findById.mockResolvedValue(open());
      await expect(
        service.update(1, { status: 'pausado', actorUuid: 'someone-else' }),
      ).rejects.toThrow('Only the seller');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('remove: reservado and vendido are not deletable (D13)', () => {
    it.each(['reservado', 'vendido'])(
      'refuses a %s listing with WP_STATUS_TRANSITION',
      async (status) => {
        listingsRepository.findById.mockResolvedValue({
          id: 1,
          sellerUuid: SELLER,
          status,
        });
        const err = await service.remove(1, SELLER).catch((e) => e);
        expect(err).toBeInstanceOf(ConflictException);
        expect(err.getResponse()).toMatchObject({
          code: 'WP_STATUS_TRANSITION',
        });
        expect(listingsRepository.transition).not.toHaveBeenCalled();
        expect(listingsRepository.delete).not.toHaveBeenCalled();
      },
    );

    it.each(['activo', 'pausado'])(
      'deletes a %s listing after releasing the lock',
      async (status) => {
        listingsRepository.findById.mockResolvedValue({
          id: 1,
          sellerUuid: SELLER,
          status,
        });
        await service.remove(1, SELLER);
        expect(listingsRepository.transition).toHaveBeenCalledWith(
          1,
          ['activo', 'pausado', 'cancelado'],
          'cancelado',
        );
        expect(listingsRepository.delete).toHaveBeenCalledWith(1);
      },
    );
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('puesto (the seller board)', () => {
    const counts = { activos: 2, pausados: 1, vendidos: 3, todos: 6 };
    const kpis = {
      enVenta: 2,
      vendidoMes: 900,
      valoracion: 5000,
      porCobrar: 300,
    };

    beforeEach(() => {
      listingsRepository.puestoPage.mockResolvedValue({
        items: [
          {
            id: 4,
            sellerUuid: SELLER,
            status: 'vendido',
            soldFor: 1200,
            soldAt: new Date(),
            watchers: 3,
            offers: 0,
            mons: [],
            items: [],
          },
        ],
        total: 1,
      });
      listingsRepository.puestoCounts.mockResolvedValue(counts);
      listingsRepository.puestoKpis.mockResolvedValue(kpis);
    });

    it('reads only the uuid it is given, with any status the tab covers', async () => {
      const res = await service.puesto(SELLER, {
        tab: 'vendidos',
        page: 2,
        limit: 5,
      });

      expect(listingsRepository.puestoPage).toHaveBeenCalledWith(
        SELLER,
        'vendidos',
        2,
        5,
      );
      expect(listingsRepository.puestoCounts).toHaveBeenCalledWith(SELLER);
      expect(listingsRepository.puestoKpis).toHaveBeenCalledWith(
        SELLER,
        expect.any(Date),
      );
      expect(res).toMatchObject({ total: 1, page: 2, limit: 5, counts, kpis });
    });

    it('each row carries saves, soldPrice and soldAt', async () => {
      const res = await service.puesto(SELLER, {});
      expect(res.items[0]).toMatchObject({ saves: 3, soldPrice: 1200 });
      expect(res.items[0].soldAt).toBeInstanceOf(Date);
    });

    it('defaults to the activos tab, page 1, 20 rows', async () => {
      await service.puesto(SELLER, {});
      expect(listingsRepository.puestoPage).toHaveBeenCalledWith(
        SELLER,
        'activos',
        1,
        20,
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('price history', () => {
    it('returns [] on a single sale — one point is not a trend, and inventing one is worse', async () => {
      listingsRepository.findSalePricesByDex.mockResolvedValue([12000]);
      expect(await service.priceHistory(445)).toEqual([]);
    });

    it('returns the real series once there are two or more sales', async () => {
      listingsRepository.findSalePricesByDex.mockResolvedValue([12000, 15000]);
      expect(await service.priceHistory(445)).toEqual([12000, 15000]);
    });

    it('returns [] when nobody has ever sold one', async () => {
      listingsRepository.findSalePricesByDex.mockResolvedValue([]);
      expect(await service.priceHistory(445)).toEqual([]);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('custody locks (S9 audit finding)', () => {
    it('rejects a double-listing attempt with "This Pokémon is already listed"', async () => {
      // First listing succeeds
      listingsRepository.findCustodyLock.mockResolvedValue(null);
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      // Second listing attempt finds the lock
      listingsRepository.findCustodyLock.mockResolvedValue(1);
      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'mon',
          format: 'fixed',
          price: 15000,
          mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
        } as any),
      ).rejects.toThrow('This Pokémon is already listed');

      // Listing creation is never called
      expect(listingsRepository.create).toHaveBeenCalledTimes(1);
    });

    it('locks the mon immediately after creating the listing', async () => {
      listingsRepository.findCustodyLock.mockResolvedValue(null);
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      // lockMon must be called with seller, key, and listing ID
      expect(listingsRepository.lockMon).toHaveBeenCalledWith(
        SELLER,
        LIVE_KEY,
        1,
      );
    });

    it('cascades delete the listing if locking fails — preventing a lingering unlocked listing', async () => {
      listingsRepository.findCustodyLock.mockResolvedValue(null);
      // Lock fails (e.g., unique constraint violation from concurrent request)
      listingsRepository.lockMon.mockRejectedValueOnce(
        new Error('This Pokémon is already listed'),
      );

      await expect(
        service.create({
          sellerUuid: SELLER,
          kind: 'mon',
          format: 'fixed',
          price: 15000,
          mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
        } as any),
      ).rejects.toThrow('This Pokémon is already listed');

      // The created but unlocked listing is deleted
      expect(listingsRepository.delete).toHaveBeenCalledWith(1);
    });

    it('releases custody locks when a listing is deleted — through the transition, before the row goes', async () => {
      listingsRepository.findById.mockResolvedValue({
        id: 1,
        sellerUuid: SELLER,
        status: 'activo',
      });

      await service.remove(1, SELLER);

      // The transition to cancelado is what deletes the lock (same transaction).
      expect(listingsRepository.transition).toHaveBeenCalledWith(
        1,
        ['activo', 'pausado', 'cancelado'],
        'cancelado',
      );
      expect(
        listingsRepository.transition.mock.invocationCallOrder[0],
      ).toBeLessThan(listingsRepository.delete.mock.invocationCallOrder[0]);
      expect(listingsRepository.delete).toHaveBeenCalledWith(1);
    });

    it('does not delete a listing an order reserved since it was read', async () => {
      listingsRepository.findById.mockResolvedValue({
        id: 1,
        sellerUuid: SELLER,
        status: 'activo',
      });
      listingsRepository.transition.mockResolvedValue(0);

      await expect(service.remove(1, SELLER)).rejects.toThrow(/pending order/);
      expect(listingsRepository.delete).not.toHaveBeenCalled();
    });

    it('prevents double-listing rejection for a different seller — seller B can list the same mon as seller A', async () => {
      const sellerA = 'seller-a';
      const sellerB = 'seller-b';

      // Seller A lists the mon
      listingsRepository.findCustodyLock.mockResolvedValue(null);
      await service.create({
        sellerUuid: sellerA,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      // Seller B can list the same mon (same key) because the lock is keyed to (seller, key)
      listingsRepository.findCustodyLock.mockResolvedValue(null);
      await service.create({
        sellerUuid: sellerB,
        kind: 'mon',
        format: 'fixed',
        price: 16000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      // Both succeeded
      expect(listingsRepository.create).toHaveBeenCalledTimes(2);
      // findCustodyLock called twice, once per seller
      expect(listingsRepository.findCustodyLock).toHaveBeenCalledWith(
        sellerA,
        LIVE_KEY,
      );
      expect(listingsRepository.findCustodyLock).toHaveBeenCalledWith(
        sellerB,
        LIVE_KEY,
      );
    });

    it('allows a seller to list a different mon if the original is released', async () => {
      // First mon is listed
      listingsRepository.findCustodyLock.mockResolvedValue(null);
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      // Cancel the listing (releases custody)
      listingsRepository.findById.mockResolvedValue({
        id: 1,
        sellerUuid: SELLER,
        status: 'activo',
      });
      await service.remove(1, SELLER);

      // Now a second mon with the same key can be listed again after the lock is released
      listingsRepository.findCustodyLock.mockResolvedValue(null);
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      // Both succeeded
      expect(listingsRepository.create).toHaveBeenCalledTimes(2);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // ───────────────────────────────────────────────────────────────────────────
  describe('lots (kind: bundle, RF-100)', () => {
    // N distinct Pokémon in box 2: same species, different IVs, so each has its own key.
    const lotMons = (n: number) =>
      Array.from({ length: n }, (_, i) => {
        const ivs = [31, 31, 31, 31, 31, i];
        return {
          pokemon: { ...LIVE_MON, ivs },
          key: pokemonKey({
            dex: LIVE_MON.dex,
            palette: LIVE_MON.palette,
            nature: LIVE_MON.nature,
            ability: LIVE_MON.ability,
            ivs,
          }),
          index: i,
        };
      });
    const setPc = (n: number) => {
      const mons = lotMons(n);
      wingull.getPC.mockResolvedValue({
        boxes: [
          {
            boxNumber: 2,
            pokemon: mons.map((m) => ({
              pokemon: m.pokemon,
              box: 2,
              index: m.index,
            })),
          },
        ],
      });
      return mons;
    };
    const lot = (n: number, over: Record<string, unknown> = {}) => ({
      sellerUuid: SELLER,
      kind: 'bundle',
      format: 'fixed',
      title: 'Equipo de torneo',
      price: 30000,
      mons: setPc(n).map((m) => ({
        pokemonKey: m.key,
        sourceBox: 2,
        sourceIndex: m.index,
      })),
      ...over,
    });

    it('creates one listing with N mon rows and locks every member', async () => {
      await service.create(lot(3) as any);
      const [row, mons] = listingsRepository.create.mock.calls[0];
      expect(row).toMatchObject({ kind: 'bundle', title: 'Equipo de torneo' });
      expect(mons).toHaveLength(3);
      expect(listingsRepository.lockMon).toHaveBeenCalledTimes(3);
      // The lot's valuation is the sum of its members.
      expect(row.value).toBeGreaterThan(0);
    });

    it('refuses fewer than 2 or more than 6 Pokémon', async () => {
      await expect(service.create(lot(1) as any)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.create(lot(7) as any)).rejects.toThrow(
        BadRequestException,
      );
      expect(listingsRepository.create).not.toHaveBeenCalled();
    });

    it('accepts exactly 6', async () => {
      await service.create(lot(6) as any);
      expect(listingsRepository.lockMon).toHaveBeenCalledTimes(6);
    });

    it('needs a title of 3-60 characters, with no fallback', async () => {
      await expect(
        service.create(lot(2, { title: undefined }) as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.create(lot(2, { title: 'ab' }) as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.create(lot(2, { title: 'x'.repeat(61) }) as any),
      ).rejects.toThrow(BadRequestException);
      expect(listingsRepository.create).not.toHaveBeenCalled();
    });

    it('allows only fixed or offer, and a price above 0', async () => {
      await expect(
        service.create(lot(2, { format: 'auction', durationDays: 2 }) as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.create(lot(2, { format: 'trade' }) as any),
      ).rejects.toThrow(BadRequestException);
      await expect(service.create(lot(2, { price: 0 }) as any)).rejects.toThrow(
        BadRequestException,
      );
      await service.create(lot(2, { format: 'offer' }) as any);
    });

    it('refuses the same Pokémon twice', async () => {
      const l: any = lot(2);
      l.mons = [l.mons[0], l.mons[0]];
      await expect(service.create(l)).rejects.toThrow(BadRequestException);
    });

    it('one member already listed refuses the lot with WP_ALREADY_LISTED and locks nothing', async () => {
      listingsRepository.findCustodyLock
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(9);
      const err = await service.create(lot(3) as any).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'WP_ALREADY_LISTED' });
      expect(listingsRepository.create).not.toHaveBeenCalled();
      expect(listingsRepository.lockMon).not.toHaveBeenCalled();
    });

    it('a lock failure on the 3rd member releases every lock and deletes the listing', async () => {
      listingsRepository.lockMon
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(
          Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }),
        );
      const err = await service.create(lot(3) as any).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(listingsRepository.releaseCustodyByListing).toHaveBeenCalledWith(
        1,
      );
      expect(listingsRepository.delete).toHaveBeenCalledWith(1);
      expect(savedSearches.notifyNewListing).not.toHaveBeenCalled();
    });

    it('buy re-check: one missing member cancels the lot and refuses WP_MON_GONE', async () => {
      const mons = setPc(2);
      const listing: any = {
        id: 5,
        code: 'LST-5',
        sellerUuid: SELLER,
        mons: [{ pokemonKey: mons[0].key }, { pokemonKey: 'gone-key' }],
      };
      const err = await service.verifyStillInPc([listing]).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse()).toMatchObject({ code: 'WP_MON_GONE' });
      expect(listingsRepository.transition).toHaveBeenCalledWith(
        5,
        ['activo', 'pausado'],
        'cancelado',
      );
    });

    it('buy re-check passes when every member is still held', async () => {
      const mons = setPc(3);
      const listing: any = {
        id: 5,
        code: 'LST-5',
        sellerUuid: SELLER,
        mons: mons.map((m) => ({ pokemonKey: m.key })),
      };
      await expect(service.verifyStillInPc([listing])).resolves.toBeUndefined();
      expect(listingsRepository.transition).not.toHaveBeenCalled();
    });
  });

  describe('species types on the snapshot (RF-06)', () => {
    it('freezes type1/type2 from the datapack onto the listed mon', async () => {
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      expect(pokemon.getPokemonByDex).toHaveBeenCalledWith(445);
      const [, mons] = listingsRepository.create.mock.calls[0];
      expect(mons[0].type1).toBe('dragon');
      expect(mons[0].type2).toBe('ground');
    });

    it('lists a mon whose species the datapack does not know, with NULL types', async () => {
      pokemon.getPokemonByDex.mockReturnValue(undefined);
      await service.create({
        sellerUuid: SELLER,
        kind: 'mon',
        format: 'fixed',
        price: 15000,
        mon: { pokemonKey: LIVE_KEY, sourceBox: 2, sourceIndex: 7 },
      } as any);

      const [, mons] = listingsRepository.create.mock.calls[0];
      expect(mons[0].type1).toBeNull();
      expect(mons[0].type2).toBeNull();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('listing filters (RF-27)', () => {
    it('hands types, sellerUuid and priceMin to the query untouched', async () => {
      await service.list({
        types: ['dragon'],
        sellerUuid: SELLER,
        priceMin: 100,
        priceMax: 900,
      } as any);

      expect(listingsRepository.search).toHaveBeenCalledWith(
        expect.objectContaining({
          types: ['dragon'],
          sellerUuid: SELLER,
          priceMin: 100,
          priceMax: 900,
        }),
      );
    });

    it('refuses priceMin above priceMax', async () => {
      await expect(
        service.list({ priceMin: 500, priceMax: 100 } as any),
      ).rejects.toThrow(BadRequestException);
      expect(listingsRepository.search).not.toHaveBeenCalled();
    });

    it('clamps the public statuses to activo and vendido', async () => {
      await service.list({
        statuses: ['activo', 'pausado', 'cancelado', 'vendido'],
      } as any);

      expect(listingsRepository.search).toHaveBeenCalledWith(
        expect.objectContaining({ statuses: ['activo', 'vendido'] }),
      );
    });

    it('hands ids to the query untouched, without a public status clamp (RF-51)', async () => {
      await service.list({ ids: [4, 9, 12] } as any);

      const calls = listingsRepository.search.mock.calls;
      const arg = calls[calls.length - 1][0];
      expect(arg.ids).toEqual([4, 9, 12]);
      expect(arg.statuses).toBeUndefined();
    });

    it('falls back to activo when every requested status is private', async () => {
      await service.list({ statuses: ['pausado', 'cancelado'] } as any);

      expect(listingsRepository.search).toHaveBeenCalledWith(
        expect.objectContaining({ statuses: ['activo'] }),
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  describe('verifyStillInPc (RF-15)', () => {
    const monListing = (id: number, key = LIVE_KEY) =>
      ({
        id,
        code: `WP-${id}`,
        sellerUuid: SELLER,
        kind: 'mon',
        mons: [{ pokemonKey: key }],
      }) as any;

    it('passes when the Pokémon is still there, in ANY box (a moved mon is still theirs)', async () => {
      await expect(
        service.verifyStillInPc([monListing(1)]),
      ).resolves.toBeUndefined();
      expect(listingsRepository.transition).not.toHaveBeenCalled();
    });

    it('cancels the listing (releasing its lock) and refuses WP_MON_GONE when the read succeeds and the key is absent', async () => {
      const err: any = await service
        .verifyStillInPc([monListing(1, 'gone')])
        .catch((e) => e);

      expect(err).toBeInstanceOf(ConflictException);
      expect(err.getResponse().code).toBe('WP_MON_GONE');
      expect(listingsRepository.transition).toHaveBeenCalledWith(
        1,
        ['activo', 'pausado'],
        'cancelado',
      );
    });

    it('lets the purchase continue when the PC cannot be read', async () => {
      wingull.getPC.mockRejectedValue(new Error('mod down'));

      await expect(
        service.verifyStillInPc([monListing(1, 'gone')]),
      ).resolves.toBeUndefined();
      expect(listingsRepository.transition).not.toHaveBeenCalled();
    });

    it('reads each seller PC once however many of their listings are in the order', async () => {
      await service.verifyStillInPc([monListing(1), monListing(2)]);

      expect(wingull.getPC).toHaveBeenCalledTimes(1);
    });

    it('ignores item listings: there is nothing to look for in a PC', async () => {
      await service.verifyStillInPc([
        { id: 3, sellerUuid: SELLER, kind: 'item', mons: [] } as any,
      ]);

      expect(wingull.getPC).not.toHaveBeenCalled();
    });
  });
});
