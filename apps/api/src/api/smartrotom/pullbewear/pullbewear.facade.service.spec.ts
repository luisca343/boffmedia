import { NotFoundException } from '@nestjs/common';
import * as catalogue from './catalogue';
import { PullbewearFacadeService } from './pullbewear.facade.service';

const GIVER = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';
const FRIEND = '0b6f7c1e-9d7a-4a44-8d11-52d7e1c0c001';

describe('PullbewearFacadeService.checkout notifications', () => {
  const repository = { usernamesOf: jest.fn() };
  const checkoutService = { checkout: jest.fn() };
  const notifications = { createNotification: jest.fn() };
  const logger = { error: jest.fn() };
  let facade: PullbewearFacadeService;

  const ticket = (replayed: boolean, lines: object[]) => ({
    ticketNumber: 1,
    lines,
    total: 0,
    sets: [],
    balanceAfter: 0,
    replayed,
  });
  const gift = {
    garmentId: 'luffy-torso',
    name: 'Torso',
    pricePaid: 5,
    giftTo: FRIEND,
    giftToName: 'Kaede',
  };

  beforeEach(() => {
    jest.resetAllMocks();
    repository.usernamesOf.mockResolvedValue(new Map([[GIVER, 'Luffy']]));
    facade = new PullbewearFacadeService(
      repository as never,
      {} as never,
      checkoutService as never,
      {} as never,
      notifications as never,
      logger as never,
    );
  });

  it('notifies the recipient once, after a fresh purchase', async () => {
    checkoutService.checkout.mockResolvedValue(ticket(false, [gift]));
    await facade.checkout(GIVER, {} as never);
    expect(notifications.createNotification).toHaveBeenCalledTimes(1);
    expect(notifications.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userUuid: FRIEND,
        type: 'pullbewear.gift',
        link: '/smartrotom/pullbewear/recogida',
      }),
    );
  });

  it('does not notify on a replay, nor for a purchase with no gift', async () => {
    checkoutService.checkout.mockResolvedValue(ticket(true, [gift]));
    await facade.checkout(GIVER, {} as never);
    checkoutService.checkout.mockResolvedValue(
      ticket(false, [{ ...gift, giftTo: null, giftToName: null }]),
    );
    await facade.checkout(GIVER, {} as never);
    expect(notifications.createNotification).not.toHaveBeenCalled();
  });

  it('a failing notification only logs: the ticket still comes back', async () => {
    checkoutService.checkout.mockResolvedValue(ticket(false, [gift]));
    notifications.createNotification.mockRejectedValue(new Error('down'));
    await expect(facade.checkout(GIVER, {} as never)).resolves.toMatchObject({
      ticketNumber: 1,
    });
    expect(logger.error).toHaveBeenCalled();
  });
});

describe('PullbewearFacadeService.getCatalogue archive', () => {
  const facade = new PullbewearFacadeService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  const cols = catalogue.PB_COLLECTIONS as catalogue.PbCollectionDef[];
  let original: catalogue.PbCollectionDef;
  beforeEach(() => {
    original = { ...cols[0] };
    cols.splice(0, 1, { ...original, saleEnd: '2026-12-30T00:00:00.000Z' });
  });
  afterEach(() => {
    cols.splice(0, 1, original);
  });

  it('keeps an archived collection and its garments in the catalogue, computed from the dates', () => {
    const open = facade.getCatalogue(new Date('2026-12-29T00:00:00.000Z'));
    expect(open.collections[0]).toMatchObject({
      saleState: 'on',
      daysLeft: 1,
      saleEnd: '2026-12-30T00:00:00.000Z',
    });
    const archived = facade.getCatalogue(new Date('2026-12-30T00:00:00.000Z'));
    expect(archived.collections[0]).toMatchObject({
      saleState: 'ended',
      daysLeft: null,
    });
    expect(archived.garments).toHaveLength(open.garments.length);
    expect(archived.sets).toHaveLength(open.sets.length);
  });
});

describe('PullbewearFacadeService saved', () => {
  const repository = {
    save: jest.fn(),
    unsave: jest.fn(),
    listSaved: jest.fn(),
  };
  const facade = new PullbewearFacadeService(
    repository as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  beforeEach(() => jest.resetAllMocks());

  it('saves a catalogue garment', async () => {
    await facade.save(GIVER, 'luffy-torso');
    expect(repository.save).toHaveBeenCalledWith(GIVER, 'luffy-torso');
  });

  it('refuses an id the catalogue does not know with a 404, writing nothing', async () => {
    await expect(facade.save(GIVER, 'nope')).rejects.toThrow(NotFoundException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('unsaves without looking the id up', async () => {
    await facade.unsave(GIVER, 'nope');
    expect(repository.unsave).toHaveBeenCalledWith(GIVER, 'nope');
  });

  it('lists with ISO dates', async () => {
    repository.listSaved.mockResolvedValue([
      { garmentId: 'luffy-torso', createdAt: new Date('2026-12-01T10:00:00Z') },
    ]);
    expect(await facade.getSaved(GIVER)).toEqual([
      { garmentId: 'luffy-torso', savedAt: '2026-12-01T10:00:00.000Z' },
    ]);
  });
});
