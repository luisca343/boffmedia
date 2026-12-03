import { TOOL_ACCESS_STATES as PACKAGE_STATES } from '@boffmedia/tool-access';
import { TOOL_ACCESS_STATES as SCHEMA_STATES } from '@/_db/schema/BoffMedia';
import { AUDIT_SUBJECT } from '@/_db/schema/BoffMediaEvents';
import { NotFoundError } from '@/common/errors/domain-error';
import { ToolAccessService } from './tool-access.service';

type Row = { toolId: string; state: 'enabled' | 'staff' | 'disabled' };

function setup(initial: Row[] = []) {
  const rows = [...initial];
  const repo = {
    findAll: jest.fn(async () => rows.map((r) => ({ ...r }))),
    upsert: jest.fn(async (toolId: string, state: Row['state']) => {
      const i = rows.findIndex((r) => r.toolId === toolId);
      if (i >= 0) rows[i] = { toolId, state };
      else rows.push({ toolId, state });
    }),
    remove: jest.fn(async (toolId: string) => {
      const i = rows.findIndex((r) => r.toolId === toolId);
      if (i >= 0) rows.splice(i, 1);
    }),
  };
  const audit = { record: jest.fn(async (_o: any) => undefined) };
  const service = new ToolAccessService(repo as any, audit as any);
  return { service, repo, audit };
}

describe('ToolAccessService', () => {
  it('schema states deep-equal the package states', () => {
    expect([...SCHEMA_STATES]).toEqual([...PACKAGE_STATES]);
  });

  it('list() returns all 28 entries at defaults when no overrides exist', async () => {
    const { service } = setup();
    const list = await service.list();
    expect(list).toHaveLength(28);
    expect(
      list.every(
        (e) =>
          e.state === 'enabled' &&
          e.effectiveState === 'enabled' &&
          e.overridden === false,
      ),
    ).toBe(true);
  });

  it('list() reflects an override and child inheritance', async () => {
    const { service } = setup([
      { toolId: 'pokemon.tcgpocket', state: 'disabled' },
    ]);
    const list = await service.list();
    const parent = list.find((e) => e.toolId === 'pokemon.tcgpocket')!;
    const child = list.find((e) => e.toolId === 'pokemon.tcgpocket.cards')!;
    expect(parent).toMatchObject({
      state: 'disabled',
      overridden: true,
      effectiveState: 'disabled',
    });
    expect(child).toMatchObject({
      parentId: 'pokemon.tcgpocket',
      state: 'enabled',
      overridden: false,
      effectiveState: 'disabled',
    });
  });

  it('update() with an unknown id throws 404 and writes nothing', async () => {
    const { service, repo, audit } = setup();
    const err = await service.update('nope.tool', 'staff', 1).catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundError);
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('TOOL_ACCESS_UNKNOWN_TOOL');
    expect(repo.upsert).not.toHaveBeenCalled();
    expect(repo.remove).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('update() to a non-default state upserts with the actor and audits once', async () => {
    const { service, repo, audit } = setup();
    const entry = await service.update('pokemon.tcgpocket', 'staff', 7);
    expect(repo.upsert).toHaveBeenCalledWith('pokemon.tcgpocket', 'staff', 7);
    expect(repo.remove).not.toHaveBeenCalled();
    expect(entry).toMatchObject({ state: 'staff', overridden: true });
    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        domain: 'boffmedia',
        subjectType: AUDIT_SUBJECT.TOOL,
        subjectId: 0,
        action: 'tool.access',
        actor: 7,
        metadata: expect.objectContaining({
          toolId: 'pokemon.tcgpocket',
          previousState: 'enabled',
          previousEffective: 'enabled',
          newState: 'staff',
          newEffective: 'staff',
        }),
      }),
    );
  });

  it('update() to the default state removes the override row', async () => {
    const { service, repo, audit } = setup([
      { toolId: 'pokemon.tcgpocket', state: 'disabled' },
    ]);
    const entry = await service.update('pokemon.tcgpocket', 'enabled', 3);
    expect(repo.remove).toHaveBeenCalledWith('pokemon.tcgpocket');
    expect(repo.upsert).not.toHaveBeenCalled();
    expect(entry).toMatchObject({ state: 'enabled', overridden: false });
    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(audit.record.mock.calls[0][0].metadata).toMatchObject({
      previousState: 'disabled',
      previousEffective: 'disabled',
      newState: 'enabled',
      newEffective: 'enabled',
    });
  });
});
