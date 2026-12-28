import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { ForbiddenError } from '@/common/errors/domain-error';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { NotasService } from './notas.service';

const REPORTER = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
const ACCUSED = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
const OFFICER = 'cccccccc-3333-4333-8333-cccccccccccc';

const citizen = (mcUuid?: string) => ({ mcUuid, roles: [] as string[] }) as any;
const officer = {
  mcUuid: OFFICER,
  roles: [USER_ROLES.WINGULL2_GOBIERNO],
} as any;

function build(open = true) {
  const repo = {
    findCase: jest.fn().mockResolvedValue({
      code: 'DEN-1',
      citizenUuid: REPORTER,
      open,
    }),
    list: jest.fn().mockResolvedValue([
      {
        id: 1,
        caseKind: 'denuncia',
        caseId: 2,
        authorUuid: REPORTER,
        text: 'más info',
        createdAt: new Date(),
      },
    ]),
    create: jest.fn().mockImplementation(async (d: any) => ({
      id: 9,
      caseKind: d.kind,
      caseId: d.id,
      authorUuid: d.authorUuid,
      text: d.text,
      createdAt: new Date(),
    })),
  };
  const audit = { log: jest.fn() };
  const service = new NotasService(
    repo as any,
    { findUsernames: jest.fn().mockResolvedValue(new Map()) } as any,
    audit as any,
  );
  return { service, repo, audit };
}

const q = { kind: 'denuncia', id: 2 } as any;
const text = (n: number) => 'x'.repeat(n);

describe('NotasService.create — citizen information (RF-34)', () => {
  it('the reporter adds 10+ characters to their own open report', async () => {
    const { service, repo } = build();
    const nota = await service.create(q, { text: text(10) }, citizen(REPORTER));
    expect(repo.create).toHaveBeenCalledTimes(1);
    expect(nota.byCitizen).toBe(true);
  });

  it('refuses fewer than 10 characters', async () => {
    const { service, repo } = build();
    await expect(
      service.create(q, { text: text(9) }, citizen(REPORTER)),
    ).rejects.toBeDefined();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses a closed report', async () => {
    const { service, repo } = build(false);
    await expect(
      service.create(q, { text: text(20) }, citizen(REPORTER)),
    ).rejects.toBeDefined();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses someone else (403) and any non-report case', async () => {
    const { service, repo } = build();
    const err = await service
      .create(q, { text: text(20) }, citizen(ACCUSED))
      .catch((e: any) => e);
    expect(err.getStatus()).toBe(403);
    expect(err.getResponse().code).toBe(ApiErrorCode.ACTOR_NOT_SELF);
    await expect(
      service.create(
        { kind: 'multa', id: 2 } as any,
        { text: text(20) },
        citizen(REPORTER),
      ),
    ).rejects.toBeDefined();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('a session without a linked account is 403 ACTOR_NOT_SELF', async () => {
    const { service } = build();
    const err = await service
      .create(q, { text: text(20) }, citizen(undefined))
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenError);
  });
});

describe('NotasService.create — officer diligencia (RF-35)', () => {
  it('an Agente writes 6+ characters on any case, audited', async () => {
    const { service, audit } = build(false);
    const nota = await service.create(q, { text: text(6) }, officer);
    expect(nota.byCitizen).toBe(false);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'note', target: 'denuncia DEN-1' }),
    );
  });

  it('refuses fewer than 6 characters', async () => {
    const { service } = build();
    await expect(
      service.create(q, { text: text(5) }, officer),
    ).rejects.toBeDefined();
  });
});

describe('NotasService.list — who reads what', () => {
  it('the reporter and staff read; the reported player gets 404', async () => {
    const { service } = build();
    expect(await service.list(q, citizen(REPORTER))).toHaveLength(1);
    expect(await service.list(q, officer)).toHaveLength(1);
    const err = await service.list(q, citizen(ACCUSED)).catch((e: any) => e);
    expect(err.getStatus()).toBe(404);
  });

  it('a citizen never reads notes of an expediente about themselves', async () => {
    const { service, repo } = build();
    repo.findCase.mockResolvedValue({
      code: 'EXP-1',
      citizenUuid: ACCUSED,
      open: true,
    });
    const own = { kind: 'expediente', id: 3 } as any;
    const err = await service.list(own, citizen(ACCUSED)).catch((e: any) => e);
    expect(err.getStatus()).toBe(404);
    expect(await service.list(own, officer)).toHaveLength(1);
  });

  it('a citizen still reads notes of their own fine and appeal', async () => {
    const { service } = build();
    for (const kind of ['multa', 'apelacion']) {
      expect(
        await service.list({ kind, id: 2 } as any, citizen(REPORTER)),
      ).toHaveLength(1);
    }
  });

  it('a session without an account reads nothing', async () => {
    const { service } = build();
    await expect(service.list(q, citizen(undefined))).rejects.toBeDefined();
  });
});

// ---- A-mask: the accused never learns who reported them ----

describe('NotasService.list — reporter masking for the accused', () => {
  function buildMasked() {
    const note = (id: number, authorUuid: string) => ({
      id,
      caseKind: 'denuncia',
      caseId: 2,
      authorUuid,
      text: 'texto',
      createdAt: new Date(),
    });
    const repo = {
      findCase: jest.fn().mockResolvedValue({
        code: 'DEN-1',
        citizenUuid: REPORTER,
        accusedUuid: ACCUSED,
        open: true,
      }),
      list: jest.fn().mockResolvedValue([note(1, REPORTER), note(2, OFFICER)]),
    };
    const service = new NotasService(
      repo as any,
      {
        findUsernames: jest.fn().mockResolvedValue(
          new Map([
            [REPORTER, 'Reporter'],
            [OFFICER, 'Officer'],
          ]),
        ),
      } as any,
      { log: jest.fn() } as any,
    );
    return service;
  }

  const accusedStaff = {
    mcUuid: ACCUSED,
    roles: [USER_ROLES.WINGULL2_GOBIERNO],
  } as any;

  it("blanks the author of the reporter's notes when the viewer is the accused", async () => {
    const out = await buildMasked().list(q, accusedStaff);
    expect(out[0].author).toEqual({ uuid: 'reservado', username: 'Reservado' });
    expect(out[0].byCitizen).toBe(true);
    expect(out[1].author.username).toBe('Officer');
    expect(JSON.stringify(out)).not.toContain(REPORTER);
  });

  it('any other officer still sees the author', async () => {
    const out = await buildMasked().list(q, officer);
    expect(out[0].author.username).toBe('Reporter');
  });
});
