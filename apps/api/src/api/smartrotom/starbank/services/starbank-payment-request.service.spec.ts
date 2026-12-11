import { Logger } from 'nestjs-pino';
import { StarbankPaymentRequestService } from './starbank-payment-request.service';
import { CreatePaymentRequestDto } from '../dto/payment-request.dto';
import type { PaymentRequestRecord } from '../repositories/interfaces/starbank-payment-request.repository';

const REQUESTER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const owners: Record<number, string> = {
  11: 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb',
  12: 'cccccccc-3333-4333-8333-cccccccccccc',
  13: 'dddddddd-4444-4444-8444-dddddddddddd',
};

describe('StarbankPaymentRequestService.create', () => {
  let service: StarbankPaymentRequestService;
  let created: Array<{ amount: number; payerUuid: string }>;
  let remindedAt: Date | null;
  const requestRepository = {
    createMany: jest.fn(),
    findById: jest.fn(),
    markRemindedIfDue: jest.fn(),
    resolveIfPending: jest.fn(),
  };
  const notifications = { createNotification: jest.fn() };
  const accountRepository = {
    findUserMainAccount: jest.fn(),
    findByUuid: jest.fn(),
    findById: jest.fn(),
    findAccountOwnerUuid: jest.fn(),
  };

  const record = (id: number): PaymentRequestRecord => ({
    id,
    groupId: 'g',
    requesterAccountId: 1,
    requesterUuid: REQUESTER,
    requesterName: 'Req',
    payerUuid: created[id - 1]?.payerUuid ?? owners[11],
    payerName: 'Pay',
    amount: created[id - 1]?.amount ?? 0,
    concept: 'c',
    status: 'pending',
    paidTxId: null,
    createdAt: new Date(),
    resolvedAt: null,
    lastRemindedAt: remindedAt,
  });

  beforeEach(() => {
    jest.resetAllMocks();
    created = [];
    remindedAt = null;
    accountRepository.findUserMainAccount.mockResolvedValue({
      id: 1,
      balance: 0,
    });
    accountRepository.findById.mockImplementation(async (id: number) => ({
      id,
      type: 'MAIN',
    }));
    accountRepository.findAccountOwnerUuid.mockImplementation(
      async (id: number) => owners[id] ?? null,
    );
    requestRepository.createMany.mockImplementation(
      async (rows: Array<{ amount: number; payerUuid: string }>) => {
        created = rows;
        return rows.map((_, i) => i + 1);
      },
    );
    requestRepository.findById.mockImplementation(async (id: number) =>
      record(id),
    );
    service = new StarbankPaymentRequestService(
      { error: jest.fn() } as unknown as Logger,
      accountRepository as never,
      {} as never,
      requestRepository as never,
      notifications as never,
    );
  });

  const dto = (
    over: Partial<CreatePaymentRequestDto>,
  ): CreatePaymentRequestDto =>
    ({ payerAccountIds: [11], amount: 100, concept: 'Cena', ...over }) as never;

  it('asks one player for the full amount (Pedir)', async () => {
    const group = await service.create(dto({ amount: 250 }), REQUESTER);
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ amount: 250, payerUuid: owners[11] });
    expect(group.requesterShare).toBe(0);
    expect(notifications.createNotification).toHaveBeenCalledTimes(1);
  });

  it('splits equally and the remainder stays with the requester, counting «Contarme»', async () => {
    const group = await service.create(
      dto({
        payerAccountIds: [11, 12],
        amount: 10,
        split: true,
        includeMe: true,
      }),
      REQUESTER,
    );
    expect(created.map((row) => row.amount)).toEqual([3, 3]);
    expect(group.requesterShare).toBe(4);
    expect(group.requests).toHaveLength(2);
  });

  it('without «Contarme» n is only the payers', async () => {
    const group = await service.create(
      dto({ payerAccountIds: [11, 12, 13], amount: 100, split: true }),
      REQUESTER,
    );
    expect(created.map((row) => row.amount)).toEqual([33, 33, 33]);
    expect(group.requesterShare).toBe(1);
  });

  it('refuses a total too small to divide and asking yourself', async () => {
    await expect(
      service.create(
        dto({
          payerAccountIds: [11, 12],
          amount: 2,
          split: true,
          includeMe: true,
        }),
        REQUESTER,
      ),
    ).rejects.toMatchObject({ code: 'BANK_REQUEST_INVALID' });
    await expect(service.create(dto({}), owners[11])).rejects.toMatchObject({
      code: 'BANK_REQUEST_INVALID',
    });
    expect(requestRepository.createMany).not.toHaveBeenCalled();
  });

  it('allows one reminder per hour: the second is TOO_SOON', async () => {
    created = [{ amount: 5, payerUuid: owners[11] }];
    requestRepository.markRemindedIfDue
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    await service.remind(1, REQUESTER);
    expect(notifications.createNotification).toHaveBeenCalledTimes(1);
    await expect(service.remind(1, REQUESTER)).rejects.toMatchObject({
      code: 'BANK_REQUEST_REMIND_TOO_SOON',
    });
    expect(notifications.createNotification).toHaveBeenCalledTimes(1);
  });
});
