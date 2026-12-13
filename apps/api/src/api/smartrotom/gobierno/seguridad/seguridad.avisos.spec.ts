import { RESERVED_PERSON } from '../_shared/entities/person-ref.entity';
import { SeguridadService } from './seguridad.service';

const WANTED = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const CITIZEN = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const OFFICER = 'cccccccc-3333-4333-8333-cccccccccccc';
const OTHER = 'dddddddd-4444-4444-8444-dddddddddddd';

const NAMES = new Map([
  [WANTED, 'Wanted'],
  [CITIZEN, 'Citizen'],
  [OFFICER, 'Officer'],
  [OTHER, 'Other'],
]);

const buscado = (over: Record<string, unknown> = {}) => ({
  id: 1,
  code: 'BUS-1',
  playerUuid: WANTED,
  severity: 'high',
  status: 'active',
  bounty: 400,
  offense: 'x',
  reportedByUuid: OFFICER,
  lastSeen: null,
  notes: null,
  capturedByUuid: null,
  capturedAt: null,
  payoutTxId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

const aviso = (over: Record<string, unknown> = {}) => ({
  id: 5,
  code: 'V-0005',
  buscadoId: 1,
  reporterUuid: CITIZEN,
  place: 'Puerto',
  text: 'Lo vi entrar en la lonja',
  status: 'pending',
  resolvedByUuid: null,
  resolution: null,
  createdAt: new Date(1),
  updatedAt: new Date(2),
  ...over,
});

function build(repoOver: Record<string, unknown> = {}, balance = 10_000) {
  const repo = {
    findBuscado: jest.fn().mockResolvedValue(buscado()),
    findAviso: jest.fn().mockResolvedValue(aviso()),
    createAviso: jest.fn().mockResolvedValue(aviso()),
    resolveAviso: jest.fn().mockResolvedValue(true),
    setLastSeen: jest.fn().mockResolvedValue(undefined),
    findFirstConfirmedAviso: jest.fn().mockResolvedValue(null),
    confirmPendingAvisos: jest.fn().mockResolvedValue([]),
    captureBuscado: jest.fn().mockResolvedValue(true),
    setBuscadoPayout: jest.fn().mockResolvedValue(undefined),
    releaseBuscadoCapture: jest.fn().mockResolvedValue(true),
    withdrawBuscado: jest.fn().mockResolvedValue(true),
    countAvisosByBuscado: jest.fn().mockResolvedValue(new Map()),
    payoutRecipients: jest.fn().mockResolvedValue(new Map()),
    listAvisos: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    ...repoOver,
  };
  const treasury = {
    debit: jest.fn().mockResolvedValue(77),
    getBalance: jest.fn().mockResolvedValue(balance),
  };
  const notices = { notify: jest.fn() };
  const audit = { log: jest.fn() };
  const service = new SeguridadService(
    { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
    repo as any,
    { findUsernames: jest.fn().mockResolvedValue(NAMES) } as any,
    audit as any,
    treasury as any,
    { emit: jest.fn() } as any,
    notices as any,
  );
  return { service, repo, treasury, notices, audit };
}

const dto = { place: 'Puerto de Mizu', text: 'Lo vi entrar en la lonja' };

describe('SeguridadService.createAviso', () => {
  it('files a pending aviso for a live order and returns it to the sender unmasked', async () => {
    const { service, repo } = build();
    const out = await service.createAviso(1, dto, CITIZEN);
    expect(repo.createAviso).toHaveBeenCalledWith({
      buscadoId: 1,
      reporterUuid: CITIZEN,
      place: 'Puerto de Mizu',
      text: 'Lo vi entrar en la lonja',
    });
    expect(out.reporter.username).toBe('Citizen');
  });

  it('refuses an aviso about your own order with 403 and writes nothing', async () => {
    const { service, repo } = build();
    const err = await service.createAviso(1, dto, WANTED).catch((e) => e);
    expect(err.getStatus()).toBe(403);
    expect(err.getResponse().userMessage).toMatch(/propia orden/);
    expect(repo.createAviso).not.toHaveBeenCalled();
  });

  it('refuses a closed order with 400', async () => {
    const { service, repo } = build({
      findBuscado: jest.fn().mockResolvedValue(buscado({ status: 'captured' })),
    });
    const err = await service.createAviso(1, dto, CITIZEN).catch((e) => e);
    expect(err.getStatus()).toBe(400);
    expect(repo.createAviso).not.toHaveBeenCalled();
  });

  it('refuses a place under 4 or a text under 10 characters, trimmed', async () => {
    const { service, repo } = build();
    await expect(
      service.createAviso(1, { place: ' abc ', text: dto.text }, CITIZEN),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.createAviso(1, { place: dto.place, text: ' corto ' }, CITIZEN),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.createAviso).not.toHaveBeenCalled();
  });
});

describe('SeguridadService.resolveAviso', () => {
  it('confirming updates the order last-seen, audits and tells only the sender', async () => {
    const { service, repo, audit, notices } = build();
    await service.resolveAviso(5, { action: 'confirm' }, OFFICER);
    expect(repo.resolveAviso).toHaveBeenCalledWith(
      5,
      'confirmed',
      OFFICER,
      null,
    );
    expect(repo.setLastSeen.mock.calls[0][0]).toBe(1);
    expect(repo.setLastSeen.mock.calls[0][1]).toMatch(/^Puerto · \d{4}-/);
    expect(audit.log.mock.calls[0][0]).toMatchObject({
      action: 'confirm',
      target: 'aviso V-0005',
    });
    expect(notices.notify).toHaveBeenCalledTimes(1);
    expect(notices.notify.mock.calls[0][0]).toBe(CITIZEN);
  });

  it('discarding closes it with the note and leaves the order untouched', async () => {
    const { service, repo } = build();
    await service.resolveAviso(
      5,
      { action: 'discard', note: 'no coincide' },
      OFFICER,
    );
    expect(repo.resolveAviso).toHaveBeenCalledWith(
      5,
      'discarded',
      OFFICER,
      'no coincide',
    );
    expect(repo.setLastSeen).not.toHaveBeenCalled();
  });

  it('an aviso already resolved is 400', async () => {
    const { service, repo } = build({
      findAviso: jest.fn().mockResolvedValue(aviso({ status: 'confirmed' })),
    });
    await expect(
      service.resolveAviso(5, { action: 'discard' }, OFFICER),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.resolveAviso).not.toHaveBeenCalled();
  });

  it('the wanted officer cannot rule on avisos against themselves', async () => {
    const { service, repo } = build();
    await expect(
      service.resolveAviso(5, { action: 'discard' }, WANTED),
    ).rejects.toMatchObject({ status: 403 });
    expect(repo.resolveAviso).not.toHaveBeenCalled();
  });
});

describe('SeguridadService.captureBuscado — bounty payout', () => {
  it('payee aviso pays the sender of that confirmed aviso once, under the per-order key', async () => {
    const { service, treasury, repo, notices } = build({
      findAviso: jest.fn().mockResolvedValue(aviso({ status: 'confirmed' })),
    });
    await service.captureBuscado(
      1,
      { payee: 'aviso', avisoId: 5 } as any,
      OFFICER,
    );
    expect(treasury.debit).toHaveBeenCalledWith(
      CITIZEN,
      400,
      expect.anything(),
      expect.any(String),
      'bounty:buscado:1',
    );
    expect(repo.captureBuscado).toHaveBeenCalledWith(1, OFFICER);
    expect(repo.setBuscadoPayout).toHaveBeenCalledWith(1, 77);
    expect(repo.confirmPendingAvisos).toHaveBeenCalledWith(
      1,
      OFFICER,
      expect.any(String),
    );
    expect(notices.notify.mock.calls[0][0]).toBe(CITIZEN);
  });

  it('payee oficial pays the capturing officer', async () => {
    const { service, treasury } = build();
    await service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER);
    expect(treasury.debit.mock.calls[0][0]).toBe(OFFICER);
  });

  it('payee nadie moves no money and still captures', async () => {
    const { service, treasury, repo, notices } = build();
    await service.captureBuscado(1, { payee: 'nadie' } as any, OFFICER);
    expect(treasury.debit).not.toHaveBeenCalled();
    expect(repo.captureBuscado).toHaveBeenCalledWith(1, OFFICER);
    expect(repo.setBuscadoPayout).not.toHaveBeenCalled();
    expect(notices.notify).not.toHaveBeenCalled();
  });

  it('with no payee given, the earliest confirmed aviso is paid, else the officer', async () => {
    const withAviso = build({
      findFirstConfirmedAviso: jest
        .fn()
        .mockResolvedValue(aviso({ status: 'confirmed' })),
    });
    await withAviso.service.captureBuscado(1, {} as any, OFFICER);
    expect(withAviso.treasury.debit.mock.calls[0][0]).toBe(CITIZEN);

    const without = build();
    await without.service.captureBuscado(1, {} as any, OFFICER);
    expect(without.treasury.debit.mock.calls[0][0]).toBe(OFFICER);
  });

  it('an aviso of another order, a discarded one or a still pending one is refused before any money moves', async () => {
    for (const bad of [
      aviso({ buscadoId: 99 }),
      aviso({ status: 'discarded' }),
      aviso({ status: 'pending' }),
      null,
    ]) {
      const { service, treasury, repo } = build({
        findAviso: jest.fn().mockResolvedValue(bad),
      });
      await expect(
        service.captureBuscado(
          1,
          { payee: 'aviso', avisoId: 5 } as any,
          OFFICER,
        ),
      ).rejects.toMatchObject({ status: 400 });
      expect(treasury.debit).not.toHaveBeenCalled();
      expect(repo.captureBuscado).not.toHaveBeenCalled();
    }
  });

  it('a Treasury below the bounty is refused with 400 and nothing is paid or closed', async () => {
    const { service, treasury, repo } = build({}, 399);
    await expect(
      service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER),
    ).rejects.toMatchObject({ status: 400 });
    expect(treasury.debit).not.toHaveBeenCalled();
    expect(repo.captureBuscado).not.toHaveBeenCalled();
  });

  it('a zero bounty pays nobody', async () => {
    const { service, treasury } = build({
      findBuscado: jest.fn().mockResolvedValue(buscado({ bounty: 0 })),
    });
    await service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER);
    expect(treasury.debit).not.toHaveBeenCalled();
  });

  it('a closed order cannot be captured, so it cannot be paid twice', async () => {
    const { service, treasury } = build({
      findBuscado: jest.fn().mockResolvedValue(buscado({ status: 'captured' })),
    });
    await expect(
      service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER),
    ).rejects.toMatchObject({ status: 400 });
    expect(treasury.debit).not.toHaveBeenCalled();
  });

  it('losing the race to a withdraw pays nothing and closes nothing more', async () => {
    const { service, treasury, repo, notices } = build({
      captureBuscado: jest.fn().mockResolvedValue(false),
    });
    await expect(
      service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER),
    ).rejects.toMatchObject({ status: 400 });
    expect(treasury.debit).not.toHaveBeenCalled();
    expect(repo.setBuscadoPayout).not.toHaveBeenCalled();
    expect(repo.confirmPendingAvisos).not.toHaveBeenCalled();
    expect(notices.notify).not.toHaveBeenCalled();
  });

  it('claims the order before it debits', async () => {
    const { service, treasury, repo } = build();
    await service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER);
    expect(repo.captureBuscado.mock.invocationCallOrder[0]).toBeLessThan(
      treasury.debit.mock.invocationCallOrder[0],
    );
  });

  it('a failed debit puts the order back to active and surfaces the error', async () => {
    const boom = new Error('bank down');
    const { service, treasury, repo, notices } = build();
    treasury.debit.mockRejectedValueOnce(boom);
    await expect(
      service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER),
    ).rejects.toBe(boom);
    expect(repo.releaseBuscadoCapture).toHaveBeenCalledWith(1, OFFICER);
    expect(repo.setBuscadoPayout).not.toHaveBeenCalled();
    expect(repo.confirmPendingAvisos).not.toHaveBeenCalled();
    expect(notices.notify).not.toHaveBeenCalled();
  });

  it('a retry after a failed debit reuses the same key, so it cannot pay twice', async () => {
    const { service, treasury } = build();
    treasury.debit.mockRejectedValueOnce(new Error('timeout'));
    await expect(
      service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER),
    ).rejects.toThrow('timeout');
    await service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER);
    expect(treasury.debit).toHaveBeenCalledTimes(2);
    expect(treasury.debit.mock.calls[0][4]).toBe('bounty:buscado:1');
    expect(treasury.debit.mock.calls[1][4]).toBe('bounty:buscado:1');
  });

  it('avisos are confirmed and notices sent only after the debit succeeded', async () => {
    const { service, treasury, repo, notices } = build();
    await service.captureBuscado(1, { payee: 'oficial' } as any, OFFICER);
    expect(
      repo.confirmPendingAvisos.mock.invocationCallOrder[0],
    ).toBeGreaterThan(treasury.debit.mock.invocationCallOrder[0]);
    expect(notices.notify).toHaveBeenCalledTimes(1);
  });

  it('the wanted officer cannot capture their own order', async () => {
    const { service, treasury } = build();
    await expect(
      service.captureBuscado(1, { payee: 'oficial' } as any, WANTED),
    ).rejects.toMatchObject({ status: 403 });
    expect(treasury.debit).not.toHaveBeenCalled();
  });
});

describe('SeguridadService.updateBuscado — withdraw', () => {
  const withdraw = {
    status: 'withdrawn',
    reason: 'Orden emitida por error',
  } as any;

  it('an Agente (rank 1) cannot withdraw', async () => {
    const { service, repo } = build();
    await expect(
      service.updateBuscado(1, withdraw, OFFICER, 1),
    ).rejects.toMatchObject({ status: 403 });
    expect(repo.withdrawBuscado).not.toHaveBeenCalled();
  });

  it('an Inspector needs a reason of 6 or more characters', async () => {
    const { service, repo } = build();
    await expect(
      service.updateBuscado(
        1,
        { status: 'withdrawn', reason: ' no ' } as any,
        OFFICER,
        2,
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.withdrawBuscado).not.toHaveBeenCalled();
  });

  it('an Inspector withdraws an active order, audited, with no payment', async () => {
    const { service, repo, treasury, audit } = build();
    await service.updateBuscado(1, withdraw, OFFICER, 2);
    expect(repo.withdrawBuscado).toHaveBeenCalledWith(
      1,
      'Retirada: Orden emitida por error',
    );
    expect(treasury.debit).not.toHaveBeenCalled();
    expect(audit.log.mock.calls[0][0]).toMatchObject({
      action: 'withdraw',
      target: 'buscado BUS-1',
    });
  });
});

// ---- A-mask: the reporter is never shown to the person they reported ----

describe('masking the reporter from the accused / wanted person', () => {
  const denuncia = {
    id: 9,
    code: 'DEN-9',
    town: null,
    plotNumber: null,
    accusedUuid: OFFICER,
    reporterUuid: CITIZEN,
    category: 'ruido',
    status: 'resolved',
    description: 'x',
    resolution: 'ok',
    resolvedByUuid: CITIZEN,
    resolvedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function buildReports() {
    const repo = {
      findDenuncia: jest.fn().mockResolvedValue(denuncia),
      listDenuncias: jest
        .fn()
        .mockResolvedValue({ items: [denuncia], total: 1 }),
    };
    const service = new SeguridadService(
      { log: jest.fn(), warn: jest.fn(), error: jest.fn() } as any,
      repo as any,
      { findUsernames: jest.fn().mockResolvedValue(NAMES) } as any,
      { log: jest.fn() } as any,
      {} as any,
      { emit: jest.fn() } as any,
      { notify: jest.fn() } as any,
    );
    return { service, repo };
  }

  it('the accused officer sees the reporter reserved in detail and in lists', async () => {
    const { service } = buildReports();
    const one = await service.getDenuncia(9, OFFICER);
    expect(one.reporter).toEqual(RESERVED_PERSON);
    expect(one.resolvedBy).toEqual(RESERVED_PERSON);
    expect(one.accused?.uuid).toBe(OFFICER);
    const list = await service.listDenuncias({} as any, OFFICER);
    expect(list.items[0].reporter).toEqual(RESERVED_PERSON);
    expect(JSON.stringify(list)).not.toContain(CITIZEN);
  });

  it('any other officer, and the reporter, still see the reporter', async () => {
    const { service } = buildReports();
    expect((await service.getDenuncia(9, OTHER)).reporter.uuid).toBe(CITIZEN);
    expect((await service.getDenuncia(9, CITIZEN)).reporter.uuid).toBe(CITIZEN);
  });

  it("a reporter filter never returns the viewer's own reports", async () => {
    const { service, repo } = buildReports();
    await service.listDenuncias({ reporter: CITIZEN } as any, OFFICER);
    expect(repo.listDenuncias.mock.calls[0][2].excludeAccused).toBe(OFFICER);
    await service.listDenuncias({ reporter: OFFICER } as any, OFFICER);
    expect(repo.listDenuncias.mock.calls[1][2].excludeAccused).toBeUndefined();
  });

  it('the wanted person never sees who sent an aviso against them', async () => {
    const { service } = build({
      listAvisos: jest.fn().mockResolvedValue({
        items: [
          {
            aviso: aviso({ resolvedByUuid: CITIZEN }),
            buscadoCode: 'BUS-1',
            buscadoPlayerUuid: WANTED,
          },
        ],
        total: 1,
      }),
    });
    const asWanted = await service.listAvisos({} as any, WANTED);
    expect(asWanted.items[0].reporter).toEqual(RESERVED_PERSON);
    expect(JSON.stringify(asWanted)).not.toContain(CITIZEN);
    const asOfficer = await service.listAvisos({} as any, OFFICER);
    expect(asOfficer.items[0].reporter.uuid).toBe(CITIZEN);
  });

  it('a bounty paid for an aviso hides the payee from the wanted person only', async () => {
    const captured = buscado({
      status: 'captured',
      capturedByUuid: OFFICER,
      payoutTxId: 77,
    });
    const over = {
      findBuscado: jest.fn().mockResolvedValue(captured),
      payoutRecipients: jest.fn().mockResolvedValue(new Map([[77, CITIZEN]])),
    };
    const { service } = build(over);
    const asWanted = await service.getBuscado(1, WANTED);
    expect(asWanted.outcome).toMatchObject({
      paidFor: 'aviso',
      payee: RESERVED_PERSON,
    });
    const asAnyone = await service.getBuscado(1, OTHER);
    expect(asAnyone.outcome?.payee?.uuid).toBe(CITIZEN);
    expect(asAnyone.outcome?.captor?.uuid).toBe(OFFICER);
  });

  it('a bounty paid to the captor or to nobody is not masked', async () => {
    const own = build({
      findBuscado: jest.fn().mockResolvedValue(
        buscado({
          status: 'captured',
          capturedByUuid: OFFICER,
          payoutTxId: 77,
        }),
      ),
      payoutRecipients: jest.fn().mockResolvedValue(new Map([[77, OFFICER]])),
    });
    expect((await own.service.getBuscado(1, WANTED)).outcome).toMatchObject({
      paidFor: 'oficial',
    });
    const none = build({
      findBuscado: jest
        .fn()
        .mockResolvedValue(
          buscado({ status: 'captured', capturedByUuid: OFFICER }),
        ),
    });
    expect((await none.service.getBuscado(1, WANTED)).outcome).toMatchObject({
      paidFor: 'nadie',
      payee: null,
    });
  });

  it('exposes the notice count of the order', async () => {
    const { service } = build({
      countAvisosByBuscado: jest.fn().mockResolvedValue(new Map([[1, 3]])),
    });
    expect((await service.getBuscado(1, OTHER)).noticeCount).toBe(3);
  });
});
