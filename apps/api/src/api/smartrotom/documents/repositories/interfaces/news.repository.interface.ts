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

  findCommentsByNewsId(newsId: number): Promise<NewsCommentRow[]>;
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
