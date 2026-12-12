import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PC_PREFS_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { PcPrefsService } from './pc-prefs.service';
import { UpsertPcPrefsDto } from '../dto/pc-prefs.dto';

const mockRepo = { findByUser: jest.fn(), upsert: jest.fn() };
const UUID = 'player-uuid';

const dto = (over: Partial<UpsertPcPrefsDto> = {}): UpsertPcPrefsDto =>
  ({ boxMeta: [], savedViews: [], settings: {}, ...over }) as UpsertPcPrefsDto;

describe('PcPrefsService', () => {
  let service: PcPrefsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockRepo.upsert.mockImplementation((_u: string, d: object) => ({ ...d }));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PcPrefsService,
        { provide: PC_PREFS_REPOSITORY_TOKEN, useValue: mockRepo },
      ],
    }).compile();
    service = module.get(PcPrefsService);
  });

  it('get returns null when the player has no row', async () => {
    mockRepo.findByUser.mockResolvedValue(null);
    await expect(service.get(UUID)).resolves.toBeNull();
    expect(mockRepo.findByUser).toHaveBeenCalledWith(UUID);
  });

  it('rejects an empty owner uuid', async () => {
    await expect(service.get('')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.put('', dto())).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('put writes under the caller uuid and drops unknown themes', async () => {
    await service.put(
      UUID,
      dto({
        boxMeta: [
          { box: 0, name: 'A', theme: 'forest' },
          { box: 1, theme: 'nope' },
        ],
        settings: { tileMarks: false },
      }),
    );
    expect(mockRepo.upsert).toHaveBeenCalledWith(UUID, {
      boxMeta: [{ box: 0, name: 'A', theme: 'forest' }, { box: 1 }],
      savedViews: [],
      settings: { tileMarks: false },
    });
  });

  it('keeps settings.lastVisit', async () => {
    await service.put(
      UUID,
      dto({ settings: { tileMarks: true, lastVisit: 1765540000000 } }),
    );
    expect(mockRepo.upsert).toHaveBeenCalledWith(
      UUID,
      expect.objectContaining({
        settings: { tileMarks: true, lastVisit: 1765540000000 },
      }),
    );
  });

  it('keeps one entry per box, the last one winning', async () => {
    await service.put(
      UUID,
      dto({
        boxMeta: [
          { box: 2, name: 'old' },
          { box: 2, name: 'new' },
        ],
      }),
    );
    const written = mockRepo.upsert.mock.calls[0][1] as {
      boxMeta: { box: number; name: string }[];
    };
    expect(written.boxMeta).toEqual([{ box: 2, name: 'new' }]);
  });

  it('rejects a saved view whose filters are too large', async () => {
    const big = { q: 'x'.repeat(5000) };
    await expect(
      service.put(
        UUID,
        dto({ savedViews: [{ id: 'v', name: 'V', filters: big }] }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockRepo.upsert).not.toHaveBeenCalled();
  });
});
