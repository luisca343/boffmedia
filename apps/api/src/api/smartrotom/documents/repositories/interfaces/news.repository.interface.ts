import { NewsSection } from '@/_db/schema/SmartRotomDocuments';
import { NewsDetails } from '../documents.repository';

export interface NewsCommentRow {
  id: number;
  newsId: number;
  uuid: string;
  username: string;
  body: string;
  createdAt: Date;
}

// Staff view of a comment: the public row plus whether it is hidden.
export interface StaffNewsCommentRow extends NewsCommentRow {
  hiddenAt: Date | null;
}

export interface EditorialBoardRow {
  author: string;
  authorRole: string | null;
  articles: number;
}

export interface NewsIssueRow {
  issue: number;
  articles: number;
  headline: string;
  publishedAt: Date;
}

// Fields shared by create and update. The cover fields accept null (clears).
export interface NewsWriteFields {
  subtitle?: string;
  category?: NewsSection;
  subcategory?: string;
  published?: boolean;
  featured?: boolean;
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
  eventAt?: Date | null;
  eventFacts?: string | null;
}

// When present, the write also clears `featured` on every other article of the
// issue (issue IS NULL when null) in one transaction: one lead per issue.
export interface NewsWriteOptions {
  soleLeadOfIssue: number | null;
}

export interface INewsRepository {
  findAllNews(): Promise<NewsDetails[]>;
  findPublishedNews(): Promise<NewsDetails[]>;
  findNewsById(newsId: number): Promise<NewsDetails | null>;
  findFeaturedNews(): Promise<NewsDetails | null>;
  createNews(
    newsData: NewsWriteFields & { title: string; content: string },
    opts?: NewsWriteOptions,
  ): Promise<{ insertId: number }>;
  updateNews(
    newsId: number,
    newsData: NewsWriteFields & { title?: string; content?: string },
    opts?: NewsWriteOptions,
  ): Promise<void>;
  deleteNews(newsId: number): Promise<void>;
  updateAllNewsPublishedStatus(published: boolean): Promise<void>;
  updateNewsPublishedStatus(
    newsIds: number[],
    published: boolean,
  ): Promise<void>;
  updateAllNewsFeaturedStatus(featured: boolean): Promise<void>;
  updateNewsFeaturedStatus(newsId: number, featured: boolean): Promise<void>;

  // Public list: hidden comments are left out.
  findCommentsByNewsId(newsId: number): Promise<NewsCommentRow[]>;
  // Staff list: every comment, hidden ones flagged.
  findAllCommentsByNewsId(newsId: number): Promise<StaffNewsCommentRow[]>;
  // Sets (staff user id) or clears (null) the hidden mark; null when the
  // comment does not exist.
  setCommentHidden(
    commentId: number,
    hiddenByUserId: number | null,
  ): Promise<StaffNewsCommentRow | null>;
  createComment(
    newsId: number,
    uuid: string,
    body: string,
  ): Promise<NewsCommentRow>;
  deleteComment(commentId: number): Promise<void>;

  incrementClaps(newsId: number): Promise<number>;

  findEditorialBoard(): Promise<EditorialBoardRow[]>;
  findIssues(): Promise<NewsIssueRow[]>;

  subscribeNewsletter(email: string): Promise<{ success: boolean }>;
}
