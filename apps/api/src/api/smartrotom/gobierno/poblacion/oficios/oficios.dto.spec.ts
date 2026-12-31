import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { OFICIOS } from './oficios.constants';
import { SyncOficiosDto } from './oficios.dto';

const validateReport = (ids: readonly string[]) =>
  validate(
    plainToInstance(SyncOficiosDto, {
      oficios: ids.map((id) => ({ id, uuids: [] })),
    }),
  );

describe('SyncOficiosDto', () => {
  it('accepts the three trade groups in one report', async () => {
    expect(await validateReport(OFICIOS)).toHaveLength(0);
  });

  it('rejects duplicate groups and privileged roles', async () => {
    expect(await validateReport([OFICIOS[1], OFICIOS[1]])).not.toHaveLength(0);
    expect(await validateReport(['WINGULL2_ADMIN'])).not.toHaveLength(0);
  });
});
