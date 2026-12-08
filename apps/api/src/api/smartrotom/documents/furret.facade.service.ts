import { Injectable } from '@nestjs/common';
import {
  FurretIssueService,
  FurretIssueState,
  FurretUpdateOutcome,
  FurretVoteOutcome,
  UpdateFurretIssueRequest,
} from './services/furret-issue.service';
import {
  FurretShowcase,
  FurretSubmissionService,
  FurretSubmissionUpdateOutcome,
  FurretSubmissionView,
  FurretSubmitOutcome,
  SubmitFurretRequest,
  UpdateFurretSubmissionRequest,
} from './services/furret-submission.service';
import {
  FurretCommentHideOutcome,
  FurretCommentsService,
  FurretCommentView,
} from './services/furret-comments.service';
import { SubmissionKind } from '@/_db/schema/SmartRotomDocuments';
import {
  ServerFeedItem,
  ServerFeedService,
} from './services/server-feed.service';

export type FurretIssueView = FurretIssueState & FurretShowcase;
type WithShowcase<O> = O extends { kind: 'ok' }
  ? { kind: 'ok'; state: FurretIssueView }
  : O;

// Delegation only: the furret service throws DomainErrors, which the global
// filter already turns into responses, so there is nothing to catch or wrap.
@Injectable()
export class FurretFacadeService {
  constructor(
    private readonly furretIssueService: FurretIssueService,
    private readonly serverFeedService: ServerFeedService,
    private readonly furretSubmissionService: FurretSubmissionService,
    private readonly furretCommentsService: FurretCommentsService,
  ) {}

  getServerFeed(): Promise<ServerFeedItem[]> {
    return this.serverFeedService.getFeed();
  }

  // The issue state always carries the reader showcase (winner photo,
  // finalists, published letters) so Portada needs one request.
  async getIssue(
    issue: number | 'latest',
    viewerUuid?: string,
  ): Promise<FurretIssueView | null> {
    const state = await this.furretIssueService.getIssue(issue, viewerUuid);
    return state ? this.withShowcase(state) : null;
  }

  async updateIssue(
    issue: number,
    patch: UpdateFurretIssueRequest,
  ): Promise<WithShowcase<FurretUpdateOutcome>> {
    const outcome = await this.furretIssueService.updateIssue(issue, patch);
    if (outcome.kind !== 'ok') return outcome;
    return { kind: 'ok', state: await this.withShowcase(outcome.state) };
  }

  async vote(
    issue: number,
    userUuid: string,
    option: number,
  ): Promise<WithShowcase<FurretVoteOutcome>> {
    const outcome = await this.furretIssueService.vote(issue, userUuid, option);
    if (outcome.kind !== 'ok') return outcome;
    return { kind: 'ok', state: await this.withShowcase(outcome.state) };
  }

  submit(
    userUuid: string,
    request: SubmitFurretRequest,
  ): Promise<FurretSubmitOutcome> {
    return this.furretSubmissionService.submit(userUuid, request);
  }

  listSubmissions(
    issue: number | 'latest',
    kind: SubmissionKind,
  ): Promise<FurretSubmissionView[]> {
    return this.furretSubmissionService.list(issue, kind);
  }

  updateSubmission(
    id: number,
    patch: UpdateFurretSubmissionRequest,
  ): Promise<FurretSubmissionUpdateOutcome> {
    return this.furretSubmissionService.update(id, patch);
  }

  listComments(newsId: number): Promise<FurretCommentView[]> {
    return this.furretCommentsService.listForStaff(newsId);
  }

  setCommentHidden(
    commentId: number,
    hidden: boolean,
    staffUserId: number,
  ): Promise<FurretCommentHideOutcome> {
    return this.furretCommentsService.setHidden(commentId, hidden, staffUserId);
  }

  private async withShowcase(
    state: FurretIssueState,
  ): Promise<FurretIssueView> {
    const showcase: FurretShowcase =
      await this.furretSubmissionService.getShowcase(state.issue);
    return { ...state, ...showcase };
  }
}
