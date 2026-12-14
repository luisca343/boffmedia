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
