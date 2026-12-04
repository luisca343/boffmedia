import { ThreadsService } from './threads.service';
import { ForumThreadsRepository } from '../repositories/forum-threads.repository';
import { ForumPostsRepository } from '../repositories/forum-posts.repository';
import { ForumVotesRepository } from '../repositories/forum-votes.repository';
import { NotificationsService } from '@api/boffmedia/notifications/notifications.service';

describe('ThreadsService.getThreadById()', () => {
  const repo = { findById: jest.fn(), incrementViewCount: jest.fn() };
  const service = new ThreadsService(
    repo as unknown as ForumThreadsRepository,
    {} as ForumPostsRepository,
    {} as ForumVotesRepository,
    {} as NotificationsService,
  );

  const row = {
    id: 5,
    catSlug: 'general',
    catName: 'General',
    catHue: 1,
    title: 'Hello',
    authorId: 12,
    authorUsername: 'Nautilus',
    authorPicture: null,
    lastUserId: null,
    lastUsername: null,
    lastPicture: null,
    lastPostAt: null,
    createdAt: new Date(),
    pinned: false,
    locked: false,
    solved: false,
    replyCount: 0,
    viewCount: 9,
    voteCount: 0,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    repo.findById.mockResolvedValue(row);
  });

  it('counts a view by default, so old clients keep counting', async () => {
    const thread = await service.getThreadById(5);

    expect(repo.incrementViewCount).toHaveBeenCalledWith(5);
    expect(thread?.views).toBe(10);
  });

  it('reads without counting when asked (refetch after a vote or reply)', async () => {
    const thread = await service.getThreadById(5, false);

    expect(repo.incrementViewCount).not.toHaveBeenCalled();
    expect(thread?.views).toBe(9);
  });

  it('exposes the author handle for profile links', async () => {
    const thread = await service.getThreadById(5, false);

    expect(thread?.author.handle).toBe('Nautilus');
  });

  it('returns null for an unknown thread without counting', async () => {
    repo.findById.mockResolvedValue(undefined);

    await expect(service.getThreadById(404)).resolves.toBeNull();
    expect(repo.incrementViewCount).not.toHaveBeenCalled();
  });
});
