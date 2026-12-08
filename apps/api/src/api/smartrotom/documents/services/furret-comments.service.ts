import { Inject, Injectable } from '@nestjs/common';
import { NEWS_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import {
  INewsRepository,
  StaffNewsCommentRow,
} from '../repositories/interfaces/news.repository.interface';

// What staff see of a comment: the public fields plus the hidden mark. The
// staff account that hid it stays in the table, not in the response.
export interface FurretCommentView {
  id: number;
  newsId: number;
  uuid: string;
  username: string;
  body: string;
  createdAt: Date;
  hidden: boolean;
  hiddenAt: Date | null;
}

// Controller maps not_found to 404; there is no other way for this to fail.
export type FurretCommentHideOutcome =
  | { kind: 'ok'; comment: FurretCommentView }
  | { kind: 'not_found' };

const toView = (row: StaffNewsCommentRow): FurretCommentView => ({
  id: row.id,
  newsId: row.newsId,
  uuid: row.uuid,
  username: row.username,
  body: row.body,
  createdAt: row.createdAt,
  hidden: row.hiddenAt != null,
  hiddenAt: row.hiddenAt ?? null,
});

// Staff hide a reader comment instead of deleting it (Ocultar / Mostrar). The
// public list drops hidden comments; the staff list keeps them, flagged.
@Injectable()
export class FurretCommentsService {
  constructor(
    @Inject(NEWS_REPOSITORY_TOKEN) private readonly news: INewsRepository,
  ) {}

  async listForStaff(newsId: number): Promise<FurretCommentView[]> {
    const rows = await this.news.findAllCommentsByNewsId(newsId);
    return rows.map(toView);
  }

  // `hidden: true` records who and when; `false` clears both. Repeating either
  // is harmless (the mark is re-stamped / stays clear).
  async setHidden(
    commentId: number,
    hidden: boolean,
    staffUserId: number,
  ): Promise<FurretCommentHideOutcome> {
    const row = await this.news.setCommentHidden(
      commentId,
      hidden ? staffUserId : null,
    );
    return row ? { kind: 'ok', comment: toView(row) } : { kind: 'not_found' };
  }
}
