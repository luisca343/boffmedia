import { Injectable, Inject } from '@nestjs/common';
import { NEWS_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import {
  INewsRepository,
  NewsCommentRow,
  EditorialBoardRow,
  NewsIssueRow,
  NewsWriteOptions,
} from '../repositories/interfaces/news.repository.interface';
import { NewsSection } from '@/_db/schema/SmartRotomDocuments';
import { NewsDetails } from '../repositories/documents.repository';
import { sanitizeRichText } from '@/common/html/sanitize-rich-text';

// A broken editorial rule (e.g. a draft cannot lead an issue). The facade maps
// it to a 400; the service stays free of Nest HTTP and domain-error imports.
export class NewsRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NewsRuleError';
  }
}

export interface CreateNewsRequest {
  title: string;
  subtitle?: string;
  category?: NewsSection;
  subcategory?: string;
  published?: boolean;
  featured?: boolean;
  content?: string;
  buttonText?: string;
  imageUrl?: string;
  author?: string;
  authorRole?: string;
  issue?: number;
  // null clears, undefined keeps (update) / leaves empty (create).
  coverFigure?: string | null;
  coverLabel?: string | null;
  bigWords?: number | null;
  exclusive?: boolean;
  aside?: string | null;
  // ISO 8601 string from the DTO; the service turns it into a Date.
  eventAt?: string | null;
  eventFacts?: string | null;
}

export interface UpdateNewsRequest {
  title?: string;
  subtitle?: string;
  category?: NewsSection;
  subcategory?: string;
  published?: boolean;
  featured?: boolean;
  content?: string;
  buttonText?: string;
  imageUrl?: string;
  author?: string;
  authorRole?: string;
  issue?: number;
  coverFigure?: string | null;
  coverLabel?: string | null;
  bigWords?: number | null;
  exclusive?: boolean;
  aside?: string | null;
  // ISO 8601 string from the DTO; the service turns it into a Date.
  eventAt?: string | null;
  eventFacts?: string | null;
}

// aside / eventAt / eventFacts: undefined keeps, null or blank clears, anything
// else is trimmed (eventAt becomes a Date). The DTO already validates; this keeps
// the service honest for callers that skip the pipe.
function normalizeExtras(
  req: Pick<CreateNewsRequest, 'aside' | 'eventAt' | 'eventFacts'>,
): {
  aside?: string | null;
  eventAt?: Date | null;
  eventFacts?: string | null;
} {
  const out: {
    aside?: string | null;
    eventAt?: Date | null;
    eventFacts?: string | null;
  } = {};
  const text = (v: string | null | undefined) =>
    v === undefined ? undefined : v?.trim() || null;
  const aside = text(req.aside);
  if (aside !== undefined) out.aside = aside;
  const facts = text(req.eventFacts);
  if (facts !== undefined) out.eventFacts = facts;
  const at = text(req.eventAt);
  if (at !== undefined) {
    if (at === null) {
      out.eventAt = null;
    } else {
      const date = new Date(at);
      if (Number.isNaN(date.getTime())) {
        throw new NewsRuleError('Invalid event date');
      }
      out.eventAt = date;
    }
  }
  return out;
}

export interface NewsResponse {
  featured: NewsDetails | null;
  news: NewsDetails[];
}

@Injectable()
export class NewsService {
  constructor(
    @Inject(NEWS_REPOSITORY_TOKEN)
    private readonly newsRepository: INewsRepository,
  ) {}

  async getAllNews(): Promise<NewsResponse> {
    const allNews = await this.newsRepository.findAllNews();
    const featured = allNews.find((item) => item.featured) || null;

    return { featured, news: allNews };
  }

  async getPublishedNews(): Promise<NewsResponse> {
    const publishedNews = await this.newsRepository.findPublishedNews();
    const featured = publishedNews.find((item) => item.featured) || null;

    return { featured, news: publishedNews };
  }

  async getNewsById(newsId: number): Promise<NewsDetails> {
    if (!newsId || newsId <= 0) {
      throw new Error('Valid news ID is required');
    }

    const news = await this.newsRepository.findNewsById(newsId);
    if (!news) {
      throw new Error('News not found');
    }

    return news;
  }

  /** The article, or null when the id does not exist (callers decide what a miss means). */
  async findNewsById(newsId: number): Promise<NewsDetails | null> {
    if (!newsId || newsId <= 0) return null;
    return (await this.newsRepository.findNewsById(newsId)) ?? null;
  }

  async getFeaturedNews(): Promise<NewsDetails | null> {
    return this.newsRepository.findFeaturedNews();
  }

  async createNews(createNewsRequest: CreateNewsRequest): Promise<NewsDetails> {
    const { title, content, eventAt: _eventAt, ...rest } = createNewsRequest;

    if (!title) {
      throw new Error('Title is required');
    }

    // Validate URL if provided
    if (
      createNewsRequest.imageUrl &&
      !this.isValidUrl(createNewsRequest.imageUrl)
    ) {
      throw new Error('Invalid image URL format');
    }

    // One lead per issue: a draft can never lead, a published lead takes the
    // lead of its issue from the previous one.
    const published = createNewsRequest.published === true;
    const featured = createNewsRequest.featured === true;
    if (featured && !published) {
      throw new NewsRuleError('A draft cannot be the lead of an issue');
    }
    const opts: NewsWriteOptions | undefined = featured
      ? { soleLeadOfIssue: createNewsRequest.issue ?? null }
      : undefined;

    const result = await this.newsRepository.createNews(
      {
        ...rest,
        ...normalizeExtras(createNewsRequest),
        title: title.trim(),
        // CKEditor ships SourceEditing and HtmlEmbed to the newsroom, so `content`
        // is attacker-controlled markup, not just formatted text. Sanitized here
        // rather than in the controller because `saveDocument`-style callers and
        // the version restore path all funnel through the services.
        content: sanitizeRichText(content).trim(),
      },
      opts,
    );

    return this.getNewsById(result.insertId);
  }

  async updateNews(
    newsId: number,
    updateNewsRequest: UpdateNewsRequest,
  ): Promise<NewsDetails> {
    const existingNews = await this.newsRepository.findNewsById(newsId);
    if (!existingNews) {
      const news = await this.createNews(
        updateNewsRequest as CreateNewsRequest,
      );
      const id = news.id;
      return this.getNewsById(id);
    }

    // Validate URL if provided
    if (
      updateNewsRequest.imageUrl &&
      !this.isValidUrl(updateNewsRequest.imageUrl)
    ) {
      throw new Error('Invalid image URL format');
    }

    const updateData: any = {};

    Object.keys(updateNewsRequest).forEach((key) => {
      const value = updateNewsRequest[key as keyof UpdateNewsRequest];
      if (value !== undefined) {
        if (key === 'content' && typeof value === 'string') {
          // The generic string branch below only trims. `content` is the one
          // field that carries editor HTML, so it needs the allowlist too —
          // an update would otherwise be a way around the create-path gate.
          updateData[key] = sanitizeRichText(value).trim();
        } else if (typeof value === 'string') {
          updateData[key] = value.trim();
        } else {
          updateData[key] = value;
        }
      }
    });

    // The three extras are not plain strings: blank clears, eventAt is a Date.
    for (const key of ['aside', 'eventAt', 'eventFacts'] as const) {
      delete updateData[key];
    }
    Object.assign(updateData, normalizeExtras(updateNewsRequest));

    // One lead per issue, from the effective row (request value, else stored).
    const effectivePublished =
      updateNewsRequest.published ?? existingNews.published;
    const effectiveFeatured =
      updateNewsRequest.featured ?? existingNews.featured;
    const effectiveIssue =
      updateNewsRequest.issue !== undefined
        ? updateNewsRequest.issue
        : existingNews.issue;

    if (updateNewsRequest.featured === true && !effectivePublished) {
      throw new NewsRuleError('A draft cannot be the lead of an issue');
    }

    let opts: NewsWriteOptions | undefined;
    if (!effectivePublished) {
      // Unpublishing the lead clears its flag in the same write (a draft never leads).
      updateData.featured = false;
    } else if (
      effectiveFeatured &&
      (updateNewsRequest.featured !== undefined ||
        updateNewsRequest.issue !== undefined ||
        updateNewsRequest.published !== undefined)
    ) {
      opts = { soleLeadOfIssue: effectiveIssue ?? null };
    }

    await this.newsRepository.updateNews(newsId, updateData, opts);
    return this.getNewsById(newsId);
  }

  async deleteNews(newsId: number): Promise<void> {
    const existingNews = await this.newsRepository.findNewsById(newsId);
    if (!existingNews) {
      throw new Error('News not found');
    }

    await this.newsRepository.deleteNews(newsId);
  }

  async updateNewsStatus(
    publishedIds: number[],
    featuredId: number,
  ): Promise<{ success: boolean }> {
    // Validate published IDs
    if (!Array.isArray(publishedIds)) {
      throw new Error('Published IDs must be an array');
    }

    if (!featuredId || featuredId <= 0) {
      throw new Error('Valid featured ID is required');
    }

    // Check if featured news exists
    const featuredNews = await this.newsRepository.findNewsById(featuredId);
    if (!featuredNews) {
      throw new Error('Featured news not found');
    }

    // Validate all published news exist
    for (const id of publishedIds) {
      const news = await this.newsRepository.findNewsById(id);
      if (!news) {
        throw new Error(`News with ID ${id} not found`);
      }
    }

    // Reset all news to unpublished and unfeatured
    await this.newsRepository.updateAllNewsPublishedStatus(false);
    await this.newsRepository.updateAllNewsFeaturedStatus(false);

    // Set published status for specified news
    if (publishedIds.length > 0) {
      await this.newsRepository.updateNewsPublishedStatus(publishedIds, true);
    }

    // Set featured status
    await this.newsRepository.updateNewsFeaturedStatus(featuredId, true);

    return { success: true };
  }

  async saveNews(
    news: CreateNewsRequest,
    newsId: number,
  ): Promise<{ success: boolean; id: number }> {
    // Legacy method for backward compatibility
    if (newsId === 0) {
      const newNews = await this.createNews(news);
      return { success: true, id: newNews.id };
    } else {
      const updatedNews = await this.updateNews(newsId, news);
      return { success: true, id: updatedNews.id };
    }
  }

  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  // ==================== COMMENTS ====================

  async getComments(newsId: number): Promise<NewsCommentRow[]> {
    if (!newsId || newsId <= 0) {
      throw new Error('Valid news ID is required');
    }
    return this.newsRepository.findCommentsByNewsId(newsId);
  }

  async addComment(
    newsId: number,
    uuid: string,
    body: string,
  ): Promise<NewsCommentRow> {
    if (!newsId || newsId <= 0) {
      throw new Error('Valid news ID is required');
    }
    if (!uuid) {
      throw new Error('User UUID is required');
    }
    if (!body || !body.trim()) {
      throw new Error('Comment body is required');
    }

    const news = await this.newsRepository.findNewsById(newsId);
    if (!news) {
      throw new Error('News not found');
    }

    return this.newsRepository.createComment(newsId, uuid, body.trim());
  }

  async removeComment(commentId: number): Promise<void> {
    if (!commentId || commentId <= 0) {
      throw new Error('Valid comment ID is required');
    }
    await this.newsRepository.deleteComment(commentId);
  }

  // ==================== CLAPS ====================

  async clapNews(newsId: number): Promise<{ id: number; claps: number }> {
    const news = await this.newsRepository.findNewsById(newsId);
    if (!news) {
      throw new Error('News not found');
    }

    const claps = await this.newsRepository.incrementClaps(newsId);
    return { id: newsId, claps };
  }

  // ==================== EDITORIAL BOARD & ISSUES ====================

  async getEditorialBoard(): Promise<EditorialBoardRow[]> {
    return this.newsRepository.findEditorialBoard();
  }

  async getIssues(): Promise<NewsIssueRow[]> {
    return this.newsRepository.findIssues();
  }

  // ==================== NEWSLETTER ====================

  async subscribeNewsletter(email: string): Promise<{ success: boolean }> {
    if (!email || !email.trim()) {
      throw new Error('Email is required');
    }
    return this.newsRepository.subscribeNewsletter(email.trim().toLowerCase());
  }
}
