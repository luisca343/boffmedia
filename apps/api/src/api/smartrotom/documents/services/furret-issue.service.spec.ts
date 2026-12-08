import { Test, TestingModule } from '@nestjs/testing';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { FurretIssueService } from './furret-issue.service';
import { FURRET_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import { FurretIssueRow } from '../repositories/interfaces/furret.repository.interface';

const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

const pollRow = (over: Partial<FurretIssueRow> = {}): FurretIssueRow => ({
  issue: 5,
  pollQuestion: 'Which one?',
  pollOptions: ['A', 'B', 'C'],
  pollClosesAt: null,
  pollOpen: true,
  briefTitle: null,
  briefWhen: null,
  posterImageUrl: null,
  posterCaption: null,
  quizTitle: null,
  quiz: null,
  ...over,
});

const ops = {
  countVotes: jest.fn(),
  upsertIssue: jest.fn(),
  upsertVote: jest.fn(),
};

const repo = {
  findIssue: jest.fn(),
  findLatestPublishedIssue: jest.fn(),
  issueHasArticles: jest.fn(),
  countVotesByOption: jest.fn(),
  findVote: jest.fn(),
  // Mirrors the real lock: hands the preset row + ops to the callback.
  withIssueLock: jest.fn(),
};

describe('FurretIssueService', () => {
  let service: FurretIssueService;
  let lockedRow: FurretIssueRow | null;

  beforeEach(async () => {
    jest.resetAllMocks();
    lockedRow = pollRow();
    repo.withIssueLock.mockImplementation((_issue, _opts, work) =>
      work(lockedRow, ops),
    );
    ops.countVotes.mockResolvedValue(0);
    repo.countVotesByOption.mockResolvedValue([]);
    repo.findVote.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FurretIssueService,
        { provide: FURRET_REPOSITORY_TOKEN, useValue: repo },
      ],
    }).compile();
    service = module.get(FurretIssueService);
  });

  describe('getIssue()', () => {
    it('answers defaults when the issue has articles but no row', async () => {
      repo.findIssue.mockResolvedValue(null);
      repo.issueHasArticles.mockResolvedValue(true);

      const state = await service.getIssue(5);

      expect(state).toMatchObject({
        issue: 5,
        hasPoll: false,
        options: [],
        counts: [],
        total: 0,
        myVote: null,
        closed: false,
      });
      expect(repo.issueHasArticles).toHaveBeenCalledWith(5, true);
    });

    it('is null when the issue has neither a row nor published articles', async () => {
      repo.findIssue.mockResolvedValue(null);
      repo.issueHasArticles.mockResolvedValue(false);
      expect(await service.getIssue(99)).toBeNull();
    });

    it('resolves latest to the newest published issue, null when none', async () => {
      repo.findLatestPublishedIssue.mockResolvedValue(null);
      expect(await service.getIssue('latest')).toBeNull();

      repo.findLatestPublishedIssue.mockResolvedValue(7);
      repo.findIssue.mockResolvedValue(pollRow({ issue: 7 }));
      expect((await service.getIssue('latest'))?.issue).toBe(7);
    });

    it('returns counts per option, the total and the viewer vote, never uuids', async () => {
      repo.findIssue.mockResolvedValue(pollRow());
      repo.countVotesByOption.mockResolvedValue([
        { option: 0, votes: 3 },
        { option: 2, votes: 1 },
      ]);
      repo.findVote.mockResolvedValue(2);

      const state = await service.getIssue(5, UUID);

      expect(state).toMatchObject({
        counts: [3, 0, 1],
        total: 4,
        myVote: 2,
        locked: true,
        closed: false,
      });
      expect(JSON.stringify(state)).not.toContain(UUID);
    });

    it('does not look up a vote for an anonymous viewer', async () => {
      repo.findIssue.mockResolvedValue(pollRow());
      await service.getIssue(5);
      expect(repo.findVote).not.toHaveBeenCalled();
    });

    it('is closed when toggled off or past its close time', async () => {
      repo.findIssue.mockResolvedValue(pollRow({ pollOpen: false }));
      expect((await service.getIssue(5))?.closed).toBe(true);

      repo.findIssue.mockResolvedValue(
        pollRow({ pollClosesAt: new Date(Date.now() - 1000) }),
      );
      expect((await service.getIssue(5))?.closed).toBe(true);

      repo.findIssue.mockResolvedValue(
        pollRow({ pollClosesAt: new Date(Date.now() + 60_000) }),
      );
      expect((await service.getIssue(5))?.closed).toBe(false);
    });
  });

  describe('vote()', () => {
    beforeEach(() => {
      repo.findIssue.mockResolvedValue(pollRow());
    });

    it('records the vote under the lock and returns the state with my vote', async () => {
      repo.findVote.mockResolvedValue(1);

      const out = await service.vote(5, UUID, 1);

      expect(repo.withIssueLock).toHaveBeenCalledWith(
        5,
        { create: false },
        expect.any(Function),
      );
      expect(ops.upsertVote).toHaveBeenCalledWith(UUID, 1);
      expect(out.kind).toBe('ok');
    });

    it('a second vote goes through the same upsert (replaces, one row)', async () => {
      await service.vote(5, UUID, 0);
      await service.vote(5, UUID, 2);
      expect(ops.upsertVote).toHaveBeenNthCalledWith(1, UUID, 0);
      expect(ops.upsertVote).toHaveBeenNthCalledWith(2, UUID, 2);
    });

    it('closed (toggled off) -> FURRET_POLL_CLOSED, nothing written', async () => {
      lockedRow = pollRow({ pollOpen: false });
      await expect(service.vote(5, UUID, 0)).rejects.toMatchObject({
        code: ApiErrorCode.FURRET_POLL_CLOSED,
        statusCode: 409,
      });
      expect(ops.upsertVote).not.toHaveBeenCalled();
    });

    it('closed (past close time) -> FURRET_POLL_CLOSED', async () => {
      lockedRow = pollRow({ pollClosesAt: new Date(Date.now() - 1) });
      await expect(service.vote(5, UUID, 0)).rejects.toBeInstanceOf(
        ConflictError,
      );
    });

    it('option out of range -> bad_option, nothing written', async () => {
      expect(await service.vote(5, UUID, 3)).toEqual({ kind: 'bad_option' });
      expect(await service.vote(5, UUID, -1)).toEqual({ kind: 'bad_option' });
      expect(ops.upsertVote).not.toHaveBeenCalled();
    });

    it('no row or no poll -> no_poll', async () => {
      lockedRow = null;
      expect(await service.vote(5, UUID, 0)).toEqual({ kind: 'no_poll' });
      lockedRow = pollRow({ pollQuestion: null });
      expect(await service.vote(5, UUID, 0)).toEqual({ kind: 'no_poll' });
      expect(ops.upsertVote).not.toHaveBeenCalled();
    });
  });

  describe('updateIssue()', () => {
    beforeEach(() => {
      repo.findIssue.mockResolvedValue(pollRow());
      repo.issueHasArticles.mockResolvedValue(true);
    });

    it('no row and no articles -> no_issue, no lock taken', async () => {
      repo.findIssue.mockResolvedValue(null);
      repo.issueHasArticles.mockResolvedValue(false);
      expect(await service.updateIssue(9, { open: true })).toEqual({
        kind: 'no_issue',
      });
      expect(repo.withIssueLock).not.toHaveBeenCalled();
    });

    it('takes the lock with create and writes trimmed text when nothing is voted', async () => {
      lockedRow = null;
      const out = await service.updateIssue(5, {
        question: '  Which one?  ',
        options: [' A ', 'B'],
        open: true,
      });

      expect(repo.withIssueLock).toHaveBeenCalledWith(
        5,
        { create: true },
        expect.any(Function),
      );
      expect(ops.upsertIssue).toHaveBeenCalledWith({
        pollQuestion: 'Which one?',
        pollOptions: ['A', 'B'],
        pollClosesAt: undefined,
        pollOpen: true,
      });
      expect(out.kind).toBe('ok');
    });

    it('a vote exists + changed question -> FURRET_POLL_LOCKED, nothing written', async () => {
      ops.countVotes.mockResolvedValue(1);
      await expect(
        service.updateIssue(5, { question: 'Another?' }),
      ).rejects.toMatchObject({
        code: ApiErrorCode.FURRET_POLL_LOCKED,
        statusCode: 409,
      });
      expect(ops.upsertIssue).not.toHaveBeenCalled();
    });

    it('a vote exists + changed options -> FURRET_POLL_LOCKED', async () => {
      ops.countVotes.mockResolvedValue(2);
      await expect(
        service.updateIssue(5, { options: ['A', 'B'] }),
      ).rejects.toBeInstanceOf(ConflictError);
    });

    it('a vote exists + same text, new close time and toggle -> allowed', async () => {
      ops.countVotes.mockResolvedValue(4);
      const closesAt = new Date('2026-12-10T22:59:59Z');

      const out = await service.updateIssue(5, {
        question: 'Which one?',
        options: ['A', 'B', 'C'],
        closesAt,
        open: false,
      });

      expect(out.kind).toBe('ok');
      expect(ops.upsertIssue).toHaveBeenCalledWith(
        expect.objectContaining({ pollClosesAt: closesAt, pollOpen: false }),
      );
    });

    it('opening a poll without a question or two options -> invalid', async () => {
      lockedRow = null;
      const out = await service.updateIssue(5, {
        question: 'Q?',
        options: ['Only'],
        open: true,
      });
      expect(out.kind).toBe('invalid');
      expect(ops.upsertIssue).not.toHaveBeenCalled();
    });

    it('duplicate or blank options -> invalid before any lock', async () => {
      expect(
        (await service.updateIssue(5, { options: ['A', 'a '] })).kind,
      ).toBe('ok');
      expect((await service.updateIssue(5, { options: ['A', 'A'] })).kind).toBe(
        'invalid',
      );
      expect((await service.updateIssue(5, { options: ['A', ' '] })).kind).toBe(
        'invalid',
      );
    });
  });

  describe('poster and quiz', () => {
    const quiz = {
      title: ' Test ',
      questions: [1, 2, 3].map((n) => ({
        text: `Q${n}`,
        options: ['a', 'b', 'c'],
      })),
      results: (['a', 'b', 'c'] as const).map((letter) => ({
        letter,
        title: `T${letter}`,
        text: `X${letter}`,
      })),
    };

    beforeEach(() => {
      repo.findIssue.mockResolvedValue(pollRow());
      repo.issueHasArticles.mockResolvedValue(true);
    });

    it('writes poster and quiz split across the four columns', async () => {
      await service.updateIssue(5, {
        poster: { imageUrl: '/uploads/furret/p.jpg', caption: ' Cartel ' },
        quiz,
      });
      expect(ops.upsertIssue).toHaveBeenCalledWith(
        expect.objectContaining({
          posterImageUrl: '/uploads/furret/p.jpg',
          posterCaption: 'Cartel',
          quizTitle: 'Test',
          quiz: { questions: expect.any(Array), results: expect.any(Array) },
        }),
      );
    });

    it('null clears all four; omitted keeps them', async () => {
      await service.updateIssue(5, { poster: null, quiz: null });
      expect(ops.upsertIssue).toHaveBeenLastCalledWith(
        expect.objectContaining({
          posterImageUrl: null,
          posterCaption: null,
          quizTitle: null,
          quiz: null,
        }),
      );
      await service.updateIssue(5, { open: false });
      const write =
        ops.upsertIssue.mock.calls[ops.upsertIssue.mock.calls.length - 1][0];
      expect(write.posterImageUrl).toBeUndefined();
      expect(write.quiz).toBeUndefined();
    });

    it('repeated result letters or blank texts -> invalid, no lock', async () => {
      const dup = {
        ...quiz,
        results: quiz.results.map((r) => ({ ...r, letter: 'a' as const })),
      };
      expect((await service.updateIssue(5, { quiz: dup })).kind).toBe(
        'invalid',
      );
      const blank = {
        ...quiz,
        questions: [{ text: ' ', options: ['a', 'b', 'c'] }, ...quiz.questions],
      };
      expect((await service.updateIssue(5, { quiz: blank })).kind).toBe(
        'invalid',
      );
      expect(repo.withIssueLock).not.toHaveBeenCalled();
    });

    it('the state returns poster and quiz, or null for both', async () => {
      repo.issueHasArticles.mockResolvedValue(true);
      repo.findIssue.mockResolvedValue(
        pollRow({
          posterImageUrl: '/uploads/furret/p.jpg',
          posterCaption: null,
          quizTitle: 'Test',
          quiz: { questions: quiz.questions, results: quiz.results },
        }),
      );
      const state = await service.getIssue(5);
      expect(state?.poster).toEqual({
        imageUrl: '/uploads/furret/p.jpg',
        caption: null,
      });
      expect(state?.quiz?.title).toBe('Test');
      repo.findIssue.mockResolvedValue(pollRow());
      const bare = await service.getIssue(5);
      expect(bare?.poster).toBeNull();
      expect(bare?.quiz).toBeNull();
    });
  });
});
