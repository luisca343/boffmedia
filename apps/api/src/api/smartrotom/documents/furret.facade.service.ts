import { Injectable } from '@nestjs/common';
import {
  FurretIssueService,
  FurretIssueState,
  FurretUpdateOutcome,
  FurretVoteOutcome,
  UpdateFurretIssueRequest,
} from './services/furret-issue.service';

// Delegation only: the furret service throws DomainErrors, which the global
// filter already turns into responses, so there is nothing to catch or wrap.
@Injectable()
export class FurretFacadeService {
  constructor(private readonly furretIssueService: FurretIssueService) {}

  getIssue(
    issue: number | 'latest',
    viewerUuid?: string,
  ): Promise<FurretIssueState | null> {
    return this.furretIssueService.getIssue(issue, viewerUuid);
  }

  updateIssue(
    issue: number,
    patch: UpdateFurretIssueRequest,
  ): Promise<FurretUpdateOutcome> {
    return this.furretIssueService.updateIssue(issue, patch);
  }

  vote(
    issue: number,
    userUuid: string,
    option: number,
  ): Promise<FurretVoteOutcome> {
    return this.furretIssueService.vote(issue, userUuid, option);
  }
}
