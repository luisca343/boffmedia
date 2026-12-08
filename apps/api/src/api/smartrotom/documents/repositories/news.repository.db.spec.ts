import { eq, like } from 'drizzle-orm';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { rotomNews } from '@/_db/schema/SmartRotomDocuments';
import { NewsRepository } from './news.repository';

const PREFIX = 'lead-fx-';

describeIntegration('NewsRepository sole lead (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repo: NewsRepository;

  const seed = async (
    name: string,
    issue: number | null,
    featured: boolean,
  ): Promise<number> => {
    const { insertId } = await repo.createNews({
      title: `${PREFIX}${name}`,
      content: 'body',
      published: true,
      featured,
      ...(issue === null ? {} : { issue }),
    });
    return insertId;
  };

  const featuredIds = async (issue: number | null): Promise<number[]> => {
    const rows = await db
      .select({
        id: rotomNews.id,
        issue: rotomNews.issue,
        featured: rotomNews.featured,
      })
      .from(rotomNews)
      .where(like(rotomNews.title, `${PREFIX}%`));
    return rows
      .filter((r) => r.featured && (r.issue ?? null) === issue)
      .map((r) => r.id);
  };

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repo = new NewsRepository(db as never);
  });

  beforeEach(async () => {
    await db.delete(rotomNews).where(like(rotomNews.title, `${PREFIX}%`));
  });

  afterAll(async () => {
    await db.delete(rotomNews).where(like(rotomNews.title, `${PREFIX}%`));
    await teardownIntegration();
  });

  it('leaves exactly one lead in the issue and does not touch other issues', async () => {
    const a = await seed('a', 5, true);
    const b = await seed('b', 5, true);
    const c = await seed('c', 5, false);
    const other = await seed('other', 4, true);

    await repo.updateNews(c, { featured: true }, { soleLeadOfIssue: 5 });

    expect(await featuredIds(5)).toEqual([c]);
    expect(await featuredIds(4)).toEqual([other]);
    expect([a, b]).not.toContain(c);
  });

  it('without the option an update leaves the other leads alone', async () => {
    const a = await seed('a', 5, true);
    const c = await seed('c', 5, false);

    await repo.updateNews(c, { featured: true });

    expect((await featuredIds(5)).sort()).toEqual([a, c].sort());
  });

  it('handles the group of articles with no issue (issue IS NULL)', async () => {
    const a = await seed('a', null, true);
    const b = await seed('b', null, false);
    const inIssue = await seed('in-issue', 5, true);

    await repo.updateNews(b, { featured: true }, { soleLeadOfIssue: null });

    expect(await featuredIds(null)).toEqual([b]);
    expect(await featuredIds(5)).toEqual([inIssue]);
    expect(a).not.toBe(b);
  });

  it('create with the option clears the siblings of its issue', async () => {
    const old = await seed('old', 5, true);

    const { insertId } = await repo.createNews(
      {
        title: `${PREFIX}new`,
        content: 'body',
        published: true,
        featured: true,
        issue: 5,
      },
      { soleLeadOfIssue: 5 },
    );

    expect(await featuredIds(5)).toEqual([insertId]);
    const [oldRow] = await db
      .select({ featured: rotomNews.featured })
      .from(rotomNews)
      .where(eq(rotomNews.id, old));
    expect(oldRow.featured).toBe(false);
  });

  it('persists and reads back the cover fields, null clears them', async () => {
    const { insertId } = await repo.createNews({
      title: `${PREFIX}cover`,
      content: 'body',
      published: true,
      coverFigure: '3 vs 3',
      coverLabel: 'Pokémon por lado',
      bigWords: 4,
      exclusive: true,
    });

    const created = await repo.findNewsById(insertId);
    expect(created).toMatchObject({
      category: 'servidor',
      coverFigure: '3 vs 3',
      coverLabel: 'Pokémon por lado',
      bigWords: 4,
      exclusive: true,
    });

    await repo.updateNews(insertId, { coverFigure: null, bigWords: null });
    const cleared = await repo.findNewsById(insertId);
    expect(cleared).toMatchObject({
      coverFigure: null,
      coverLabel: 'Pokémon por lado',
      bigWords: null,
    });
  });
});
