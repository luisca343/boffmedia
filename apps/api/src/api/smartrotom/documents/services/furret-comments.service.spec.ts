import { Test, TestingModule } from '@nestjs/testing';
import { NEWS_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import { StaffNewsCommentRow } from '../repositories/interfaces/news.repository.interface';
import { FurretCommentsService } from './furret-comments.service';

const row = (over: Partial<StaffNewsCommentRow> = {}): StaffNewsCommentRow => ({
  id: 3,
  newsId: 9,
  uuid: '67d9b543-5ac9-41e1-a8a5-20d7689e24a4',
  username: 'Steve',
  body: 'Great read',
  createdAt: new Date('2026-12-01T10:00:00Z'),
  hiddenAt: null,
  ...over,
});

const repo = {
  findAllCommentsByNewsId: jest.fn(),
  setCommentHidden: jest.fn(),
};

describe('FurretCommentsService', () => {
  let service: FurretCommentsService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FurretCommentsService,
        { provide: NEWS_REPOSITORY_TOKEN, useValue: repo },
      ],
    }).compile();
    service = module.get(FurretCommentsService);
  });

  it('hide then restore round trip: stamps the staff user, then clears both', async () => {
    const when = new Date('2026-12-08T09:00:00Z');
    repo.setCommentHidden.mockResolvedValueOnce(row({ hiddenAt: when }));
    const hid = await service.setHidden(3, true, 5);
    expect(repo.setCommentHidden).toHaveBeenLastCalledWith(3, 5);
    expect(hid).toEqual({
      kind: 'ok',
      comment: expect.objectContaining({ id: 3, hidden: true, hiddenAt: when }),
    });

    repo.setCommentHidden.mockResolvedValueOnce(row());
    const shown = await service.setHidden(3, false, 5);
    expect(repo.setCommentHidden).toHaveBeenLastCalledWith(3, null);
    expect(shown).toEqual({
      kind: 'ok',
      comment: expect.objectContaining({ hidden: false, hiddenAt: null }),
    });
  });

  it('an unknown comment id is not_found', async () => {
    repo.setCommentHidden.mockResolvedValue(null);
    expect(await service.setHidden(999, true, 5)).toEqual({
      kind: 'not_found',
    });
  });

  it('the staff list keeps hidden comments, flagged, and drops the staff id', async () => {
    const when = new Date('2026-12-08T09:00:00Z');
    repo.findAllCommentsByNewsId.mockResolvedValue([
      row({ id: 1 }),
      row({ id: 2, hiddenAt: when }),
    ]);
    const list = await service.listForStaff(9);
    expect(repo.findAllCommentsByNewsId).toHaveBeenCalledWith(9);
    expect(list.map((c) => [c.id, c.hidden])).toEqual([
      [1, false],
      [2, true],
    ]);
    expect(list[1]).not.toHaveProperty('hiddenByUserId');
  });
});
