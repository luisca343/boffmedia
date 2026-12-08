import { Test, TestingModule } from '@nestjs/testing';
import { NewsService, NewsRuleError } from './news.service';
import { MySqlDialect } from 'drizzle-orm/mysql-core';
import { NewsRepository } from '../repositories/news.repository';
import { NEWS_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';

const mockRepo = {
  findAllNews: jest.fn(),
  findPublishedNews: jest.fn(),
  findNewsById: jest.fn(),
  findFeaturedNews: jest.fn(),
  createNews: jest.fn(),
  updateNews: jest.fn(),
  deleteNews: jest.fn(),
  updateAllNewsPublishedStatus: jest.fn(),
  updateAllNewsFeaturedStatus: jest.fn(),
  updateNewsPublishedStatus: jest.fn(),
  updateNewsFeaturedStatus: jest.fn(),
  findCommentsByNewsId: jest.fn(),
};

const makeNews = (id: number, featured = 0) =>
  ({
    id,
    title: `News ${id}`,
    content: 'content',
    featured,
    published: true,
  }) as any;

describe('NewsService', () => {
  let service: NewsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NewsService,
        { provide: NEWS_REPOSITORY_TOKEN, useValue: mockRepo },
      ],
    }).compile();

    service = module.get<NewsService>(NewsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── getAllNews ────────────────────────────────────────────────────────────────

  describe('getAllNews()', () => {
    it('extracts featured item from all news', async () => {
      const news = [makeNews(1, 0), makeNews(2, 1)];
      mockRepo.findAllNews.mockResolvedValue(news);

      const result = await service.getAllNews();

      expect(result.featured!.id).toBe(2);
      expect(result.news).toHaveLength(2);
    });

    it('returns null featured when no item is featured', async () => {
      mockRepo.findAllNews.mockResolvedValue([makeNews(1, 0)]);

      const result = await service.getAllNews();

      expect(result.featured).toBeNull();
    });
  });

  // ─── getNewsById ──────────────────────────────────────────────────────────────

  describe('getNewsById()', () => {
    it('returns news item when found', async () => {
      const item = makeNews(1);
      mockRepo.findNewsById.mockResolvedValue(item);

      await expect(service.getNewsById(1)).resolves.toEqual(item);
    });

    it('throws when id is 0', async () => {
      await expect(service.getNewsById(0)).rejects.toThrow(
        'Valid news ID is required',
      );
    });

    it('throws when not found', async () => {
      mockRepo.findNewsById.mockResolvedValue(null);

      await expect(service.getNewsById(99)).rejects.toThrow('News not found');
    });
  });

  // ─── createNews ───────────────────────────────────────────────────────────────

  describe('createNews()', () => {
    it('creates news and returns it by insertId', async () => {
      const item = makeNews(1);
      mockRepo.createNews.mockResolvedValue({ insertId: 1 });
      mockRepo.findNewsById.mockResolvedValue(item);

      const result = await service.createNews({
        title: 'Breaking News',
        content: 'Body',
      });

      expect(result).toEqual(item);
    });

    it('throws when title is missing', async () => {
      await expect(
        service.createNews({ title: '', content: 'Body' }),
      ).rejects.toThrow('Title is required');
    });

    it('throws when imageUrl is invalid', async () => {
      await expect(
        service.createNews({ title: 'T', content: 'C', imageUrl: 'not-a-url' }),
      ).rejects.toThrow('Invalid image URL format');
    });

    it('accepts valid imageUrl', async () => {
      mockRepo.createNews.mockResolvedValue({ insertId: 1 });
      mockRepo.findNewsById.mockResolvedValue(makeNews(1));

      await expect(
        service.createNews({
          title: 'T',
          content: 'C',
          imageUrl: 'https://example.com/img.png',
        }),
      ).resolves.toBeDefined();
    });
  });

  // ─── updateNews ───────────────────────────────────────────────────────────────

  describe('updateNews()', () => {
    it('updates existing news', async () => {
      const item = makeNews(1);
      mockRepo.findNewsById.mockResolvedValue(item);
      mockRepo.updateNews.mockResolvedValue(undefined);
      mockRepo.findNewsById.mockResolvedValue({ ...item, title: 'Updated' });

      const result = await service.updateNews(1, { title: 'Updated' });

      expect(result.title).toBe('Updated');
      expect(mockRepo.updateNews).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ title: 'Updated' }),
        undefined,
      );
    });

    it('creates news when not found (upsert)', async () => {
      mockRepo.findNewsById.mockResolvedValueOnce(null);
      const item = makeNews(5);
      mockRepo.createNews.mockResolvedValue({ insertId: 5 });
      mockRepo.findNewsById.mockResolvedValue(item);

      const result = await service.updateNews(99, {
        title: 'New Article',
        content: 'Body',
      });

      expect(result.id).toBe(5);
    });

    it('throws when imageUrl is invalid', async () => {
      mockRepo.findNewsById.mockResolvedValue(makeNews(1));

      await expect(
        service.updateNews(1, { imageUrl: 'bad-url' }),
      ).rejects.toThrow('Invalid image URL format');
    });
  });

  // ─── article extras (RF-46) ───────────────────────────────────────────────────

  describe('aside / event extras', () => {
    beforeEach(() => {
      mockRepo.updateNews.mockResolvedValue(undefined);
      mockRepo.createNews.mockResolvedValue({ insertId: 1 });
      mockRepo.findNewsById.mockResolvedValue({
        ...makeNews(1),
        issue: 1,
        published: true,
      });
    });

    it('stores a trimmed aside, a Date for eventAt and trimmed facts', async () => {
      await service.updateNews(1, {
        aside: '  Ojo  ',
        eventAt: '2026-12-20T18:00:00.000Z',
        eventFacts: ' Gratis ',
      });
      const data = mockRepo.updateNews.mock.calls[0][1];
      expect(data.aside).toBe('Ojo');
      expect(data.eventFacts).toBe('Gratis');
      expect(data.eventAt).toEqual(new Date('2026-12-20T18:00:00.000Z'));
    });

    it('null or blank clears all three on update', async () => {
      await service.updateNews(1, {
        aside: null,
        eventAt: null,
        eventFacts: '  ',
      });
      expect(mockRepo.updateNews.mock.calls[0][1]).toMatchObject({
        aside: null,
        eventAt: null,
        eventFacts: null,
      });
    });

    it('leaves them out of the write when not sent', async () => {
      await service.updateNews(1, { title: 'T' });
      const data = mockRepo.updateNews.mock.calls[0][1];
      expect(data).not.toHaveProperty('aside');
      expect(data).not.toHaveProperty('eventAt');
      expect(data).not.toHaveProperty('eventFacts');
    });

    it('converts eventAt to a Date on create too', async () => {
      await service.createNews({
        title: 'T',
        content: 'C',
        eventAt: '2026-12-20T18:00:00.000Z',
      });
      expect(mockRepo.createNews.mock.calls[0][0].eventAt).toEqual(
        new Date('2026-12-20T18:00:00.000Z'),
      );
    });

    it('refuses an unparseable date when the pipe was skipped', async () => {
      await expect(
        service.updateNews(1, { eventAt: 'nope' }),
      ).rejects.toBeInstanceOf(NewsRuleError);
    });
  });

  // ─── one lead per issue (SC-46, SC-48) ────────────────────────────────────────

  describe('lead rules', () => {
    const stored = (over: Record<string, unknown>) => ({
      ...makeNews(1),
      issue: 5,
      published: true,
      featured: false,
      ...over,
    });

    beforeEach(() => {
      mockRepo.updateNews.mockResolvedValue(undefined);
      mockRepo.createNews.mockResolvedValue({ insertId: 1 });
    });

    it('rejects featured=true on a draft with a NewsRuleError', async () => {
      mockRepo.findNewsById.mockResolvedValue(stored({ published: false }));

      await expect(
        service.updateNews(1, { featured: true }),
      ).rejects.toBeInstanceOf(NewsRuleError);
      expect(mockRepo.updateNews).not.toHaveBeenCalled();
    });

    it('rejects featured=true together with published=false', async () => {
      mockRepo.findNewsById.mockResolvedValue(stored({ published: true }));

      await expect(
        service.updateNews(1, { featured: true, published: false }),
      ).rejects.toBeInstanceOf(NewsRuleError);
    });

    it('rejects creating a featured draft', async () => {
      await expect(
        service.createNews({ title: 'T', content: 'C', featured: true }),
      ).rejects.toBeInstanceOf(NewsRuleError);
      expect(mockRepo.createNews).not.toHaveBeenCalled();
    });

    it('clears the lead flag in the same write when unpublishing', async () => {
      mockRepo.findNewsById.mockResolvedValue(stored({ featured: true }));

      await service.updateNews(1, { published: false });

      expect(mockRepo.updateNews).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ published: false, featured: false }),
        undefined,
      );
    });

    it('passes soleLeadOfIssue = its issue when a published row becomes lead', async () => {
      mockRepo.findNewsById.mockResolvedValue(stored({}));

      await service.updateNews(1, { featured: true });

      expect(mockRepo.updateNews).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ featured: true }),
        { soleLeadOfIssue: 5 },
      );
    });

    it('passes the NEW issue when the lead moves to another issue', async () => {
      mockRepo.findNewsById.mockResolvedValue(stored({ featured: true }));

      await service.updateNews(1, { issue: 6 });

      expect(mockRepo.updateNews).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ issue: 6 }),
        { soleLeadOfIssue: 6 },
      );
    });

    it('passes null for a lead without an issue', async () => {
      mockRepo.findNewsById.mockResolvedValue(stored({ issue: null }));

      await service.updateNews(1, { featured: true });

      expect(mockRepo.updateNews).toHaveBeenCalledWith(1, expect.anything(), {
        soleLeadOfIssue: null,
      });
    });

    it('does not touch the other leads on an unrelated edit of the lead', async () => {
      mockRepo.findNewsById.mockResolvedValue(stored({ featured: true }));

      await service.updateNews(1, { title: 'Renamed' });

      expect(mockRepo.updateNews).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ title: 'Renamed' }),
        undefined,
      );
    });

    it('create with featured+published passes the sole-lead option', async () => {
      mockRepo.findNewsById.mockResolvedValue(stored({}));

      await service.createNews({
        title: 'T',
        content: 'C',
        published: true,
        featured: true,
        issue: 5,
      });

      expect(mockRepo.createNews).toHaveBeenCalledWith(
        expect.objectContaining({ featured: true, issue: 5 }),
        { soleLeadOfIssue: 5 },
      );
    });
  });

  // ─── cover fields (null clears, undefined keeps) ──────────────────────────────

  describe('cover fields', () => {
    it('null clears coverFigure, undefined keeps coverLabel', async () => {
      mockRepo.findNewsById.mockResolvedValue({
        ...makeNews(1),
        coverFigure: '3 vs 3',
        coverLabel: 'Pokémon por lado',
      });
      mockRepo.updateNews.mockResolvedValue(undefined);

      await service.updateNews(1, { coverFigure: null });

      const [, data] = mockRepo.updateNews.mock.calls[0];
      expect(data.coverFigure).toBeNull();
      expect('coverLabel' in data).toBe(false);
    });

    it('maps the new fields on create', async () => {
      mockRepo.createNews.mockResolvedValue({ insertId: 1 });
      mockRepo.findNewsById.mockResolvedValue(makeNews(1));

      await service.createNews({
        title: 'T',
        content: 'C',
        coverFigure: '42',
        coverLabel: 'jugadores',
        bigWords: 3,
        exclusive: true,
      });

      expect(mockRepo.createNews).toHaveBeenCalledWith(
        expect.objectContaining({
          coverFigure: '42',
          coverLabel: 'jugadores',
          bigWords: 3,
          exclusive: true,
        }),
        undefined,
      );
    });
  });

  // ─── deleteNews ───────────────────────────────────────────────────────────────

  describe('deleteNews()', () => {
    it('deletes existing news', async () => {
      mockRepo.findNewsById.mockResolvedValue(makeNews(1));
      mockRepo.deleteNews.mockResolvedValue(undefined);

      await expect(service.deleteNews(1)).resolves.toBeUndefined();
      expect(mockRepo.deleteNews).toHaveBeenCalledWith(1);
    });

    it('throws when news not found', async () => {
      mockRepo.findNewsById.mockResolvedValue(null);

      await expect(service.deleteNews(99)).rejects.toThrow('News not found');
    });
  });

  // ─── updateNewsStatus ─────────────────────────────────────────────────────────

  describe('updateNewsStatus()', () => {
    it('resets all and sets published + featured', async () => {
      mockRepo.findNewsById.mockResolvedValue(makeNews(1)); // featured check
      mockRepo.findNewsById.mockResolvedValue(makeNews(2)); // published[0] check

      mockRepo.findNewsById.mockImplementation((id) =>
        Promise.resolve(makeNews(id)),
      );
      mockRepo.updateAllNewsPublishedStatus.mockResolvedValue(undefined);
      mockRepo.updateAllNewsFeaturedStatus.mockResolvedValue(undefined);
      mockRepo.updateNewsPublishedStatus.mockResolvedValue(undefined);
      mockRepo.updateNewsFeaturedStatus.mockResolvedValue(undefined);

      const result = await service.updateNewsStatus([2, 3], 1);

      expect(result.success).toBe(true);
      expect(mockRepo.updateAllNewsPublishedStatus).toHaveBeenCalledWith(false);
      expect(mockRepo.updateAllNewsFeaturedStatus).toHaveBeenCalledWith(false);
      expect(mockRepo.updateNewsPublishedStatus).toHaveBeenCalledWith(
        [2, 3],
        true,
      );
      expect(mockRepo.updateNewsFeaturedStatus).toHaveBeenCalledWith(1, true);
    });

    it('throws when publishedIds is not an array', async () => {
      await expect(service.updateNewsStatus('bad' as any, 1)).rejects.toThrow(
        'Published IDs must be an array',
      );
    });

    it('throws when featured news not found', async () => {
      mockRepo.findNewsById.mockResolvedValue(null);

      await expect(service.updateNewsStatus([], 99)).rejects.toThrow(
        'Featured news not found',
      );
    });
  });

  // ─── saveNews ─────────────────────────────────────────────────────────────────

  describe('saveNews()', () => {
    it('creates news when newsId is 0', async () => {
      mockRepo.createNews.mockResolvedValue({ insertId: 7 });
      mockRepo.findNewsById.mockResolvedValue(makeNews(7));

      const result = await service.saveNews({ title: 'T', content: 'C' }, 0);

      expect(result.success).toBe(true);
      expect(result.id).toBe(7);
    });

    it('updates news when newsId > 0', async () => {
      mockRepo.findNewsById.mockResolvedValue(makeNews(3));
      mockRepo.updateNews.mockResolvedValue(undefined);
      mockRepo.findNewsById.mockResolvedValue(makeNews(3));

      const result = await service.saveNews(
        { title: 'Updated', content: 'C' },
        3,
      );

      expect(result.success).toBe(true);
      expect(result.id).toBe(3);
    });
  });

  // ─── public comment list omits hidden (SC-91) ────────────────────────────────

  describe('public comment query (NewsRepository)', () => {
    // The service only delegates; the filter lives in the query, so capture the
    // WHERE the repository builds and render it as SQL.
    const whereOf = async (
      call: (repo: NewsRepository) => Promise<unknown>,
    ): Promise<string> => {
      let captured: any;
      const chain: any = {
        from: () => chain,
        innerJoin: () => chain,
        where: (cond: unknown) => {
          captured = cond;
          return chain;
        },
        orderBy: () => Promise.resolve([]),
      };
      const db: any = { select: () => chain };
      await call(new NewsRepository(db));
      return new MySqlDialect().sqlToQuery(captured).sql;
    };

    it('findCommentsByNewsId only reads comments with hidden_at IS NULL', async () => {
      const sql = await whereOf((r) => r.findCommentsByNewsId(9));
      expect(sql).toContain('`rotom_news_comments`.`news_id` = ?');
      expect(sql).toContain('`rotom_news_comments`.`hidden_at` is null');
    });

    it('the staff list does not filter on hidden_at', async () => {
      const sql = await whereOf((r) => r.findAllCommentsByNewsId(9));
      expect(sql).toContain('`rotom_news_comments`.`news_id` = ?');
      expect(sql).not.toContain('hidden_at');
    });

    it('the service public list goes through the filtered query', async () => {
      mockRepo.findCommentsByNewsId.mockResolvedValue([]);
      await service.getComments(9);
      expect(mockRepo.findCommentsByNewsId).toHaveBeenCalledWith(9);
    });
  });
});
