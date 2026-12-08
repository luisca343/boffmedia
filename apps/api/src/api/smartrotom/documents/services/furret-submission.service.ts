import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConflictError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import {
  SubmissionKind,
  SubmissionStatus,
} from '@/_db/schema/SmartRotomDocuments';
import { FURRET_REPOSITORY_TOKEN } from '../repositories/interfaces/documents.repository.token';
import {
  FurretSubmissionRow,
  IFurretRepository,
} from '../repositories/interfaces/furret.repository.interface';
import {
  FurretPhotoFile,
  FurretPhotoStorageService,
} from './furret-photo-storage.service';

export const FURRET_PHOTO_CAPTION_MAX = 120;
export const FURRET_LETTER_MAX = 300;
export const FURRET_MAX_FINALISTS = 2;
export const FURRET_MAX_PUBLISHED_LETTERS = 2;

// A player holds at most one submission per kind per issue in these states;
// `dropped` frees the slot.
const ACTIVE: readonly SubmissionStatus[] = [
  'pending',
  'finalist',
  'winner',
  'published',
];

const STATUSES_BY_KIND: Record<SubmissionKind, readonly SubmissionStatus[]> = {
  foto: ['pending', 'finalist', 'winner', 'dropped'],
  carta: ['pending', 'published', 'dropped'],
};

// The staff view: everything but the player's uuid.
export interface FurretSubmissionView {
  id: number;
  issue: number;
  kind: SubmissionKind;
  username: string | null;
  imageUrl: string | null;
  text: string | null;
  reply: string | null;
  status: SubmissionStatus;
  createdAt: Date;
}

// What readers see of a winner, finalist or published letter.
export interface FurretPublicSubmission {
  id: number;
  by: string | null;
  imageUrl: string | null;
  text: string | null;
  reply: string | null;
}

export interface FurretShowcase {
  winnerPhoto: FurretPublicSubmission | null;
  finalistPhotos: FurretPublicSubmission[];
  letters: FurretPublicSubmission[];
}

export interface SubmitFurretRequest {
  kind: SubmissionKind;
  text?: string | null;
  file?: FurretPhotoFile;
}

export interface UpdateFurretSubmissionRequest {
  status?: SubmissionStatus;
  // Empty or null clears; undefined keeps the stored value.
  reply?: string | null;
}

// Outcomes the controller maps to 404/400. The three rules that change what a
// client does are DomainErrors (FURRET_SUBMISSION_QUOTA / FURRET_LIMIT_REACHED).
export type FurretSubmitOutcome =
  | { kind: 'ok'; submission: FurretSubmissionView }
  | { kind: 'no_issue' }
  | { kind: 'invalid'; reason: string };

export type FurretSubmissionUpdateOutcome =
  | { kind: 'ok'; submission: FurretSubmissionView }
  | { kind: 'not_found' }
  | { kind: 'invalid'; reason: string };

const toView = (row: FurretSubmissionRow): FurretSubmissionView => ({
  id: row.id,
  issue: row.issue,
  kind: row.kind,
  username: row.username,
  imageUrl: row.imageUrl,
  text: row.text,
  reply: row.reply,
  status: row.status,
  createdAt: row.createdAt,
});

const toPublic = (row: FurretSubmissionRow): FurretPublicSubmission => ({
  id: row.id,
  by: row.username,
  imageUrl: row.imageUrl,
  text: row.text,
  reply: row.reply,
});

@Injectable()
export class FurretSubmissionService {
  private readonly logger = new Logger(FurretSubmissionService.name);

  constructor(
    @Inject(FURRET_REPOSITORY_TOKEN) private readonly repo: IFurretRepository,
    private readonly storage: FurretPhotoStorageService,
  ) {}

  /**
   * A player's photo or letter for the latest published issue. The file is
   * checked before anything is stored; the quota check, the insert and the
   * file write happen under the issue lock, so a failed write rolls the row
   * back and two racing requests cannot both take the slot.
   */
  async submit(
    userUuid: string,
    request: SubmitFurretRequest,
  ): Promise<FurretSubmitOutcome> {
    const text = request.text?.trim() || null;
    const isPhoto = request.kind === 'foto';

    if (isPhoto) {
      if (!request.file)
        return { kind: 'invalid', reason: 'A photo needs an image' };
      if (text && text.length > FURRET_PHOTO_CAPTION_MAX) {
        return { kind: 'invalid', reason: 'The caption is too long' };
      }
    } else {
      if (request.file) {
        return { kind: 'invalid', reason: 'A letter takes no image' };
      }
      if (!text) return { kind: 'invalid', reason: 'A letter needs text' };
      if (text.length > FURRET_LETTER_MAX) {
        return { kind: 'invalid', reason: 'The letter is too long' };
      }
    }

    let extension: string | null = null;
    if (request.file) {
      const check = this.storage.inspect(request.file);
      if (!check.ok) return { kind: 'invalid', reason: check.reason };
      extension = check.extension;
    }

    const issue = await this.repo.findLatestPublishedIssue();
    if (issue === null) return { kind: 'no_issue' };

    let savedId: number | null = null;
    try {
      const row = await this.repo.withIssueLock(
        issue,
        { create: true },
        async (_issueRow, ops) => {
          const held = await ops.countSubmissions(request.kind, ACTIVE, {
            userUuid,
          });
          if (held > 0) {
            throw new ConflictError(
              ApiErrorCode.FURRET_SUBMISSION_QUOTA,
              `Player already has a ${request.kind} in issue ${issue}`,
            );
          }
          const id = await ops.insertSubmission({
            kind: request.kind,
            userUuid,
            text,
          });
          if (request.file && extension) {
            savedId = id;
            const imageUrl = await this.storage.save(
              id,
              extension,
              request.file.buffer,
            );
            await ops.updateSubmission(id, { imageUrl });
          }
          return ops.findSubmission(id);
        },
      );
      return { kind: 'ok', submission: toView(row as FurretSubmissionRow) };
    } catch (error) {
      // The transaction rolled the row back; make sure no file outlives it.
      if (savedId !== null && extension) {
        await this.storage.remove(savedId, extension);
      }
      throw error;
    }
  }

  /** Staff list for one issue and kind, every status, newest first. */
  async list(
    issue: number | 'latest',
    kind: SubmissionKind,
  ): Promise<FurretSubmissionView[]> {
    const n =
      issue === 'latest' ? await this.repo.findLatestPublishedIssue() : issue;
    if (n === null) return [];
    return (await this.repo.listSubmissions(n, kind)).map(toView);
  }

  /**
   * Staff decision on one submission: status (the same status again returns it
   * to pending) and, for a letter, Furret's reply. Every limit is decided under
   * the issue lock.
   */
  async update(
    id: number,
    patch: UpdateFurretSubmissionRequest,
  ): Promise<FurretSubmissionUpdateOutcome> {
    const found = await this.repo.findSubmission(id);
    if (!found) return { kind: 'not_found' };

    return this.repo.withIssueLock(
      found.issue,
      { create: true },
      async (_issueRow, ops): Promise<FurretSubmissionUpdateOutcome> => {
        const row = await ops.findSubmission(id);
        if (!row) return { kind: 'not_found' };

        if (
          patch.status &&
          !STATUSES_BY_KIND[row.kind].includes(patch.status)
        ) {
          return {
            kind: 'invalid',
            reason: `A ${row.kind} cannot be ${patch.status}`,
          };
        }
        if (patch.reply !== undefined && row.kind !== 'carta') {
          return { kind: 'invalid', reason: 'Only letters take a reply' };
        }

        const target: SubmissionStatus =
          patch.status === undefined
            ? row.status
            : patch.status === row.status
              ? 'pending'
              : patch.status;
        const reply =
          patch.reply === undefined ? row.reply : patch.reply?.trim() || null;

        if (target === 'published' && !reply) {
          return {
            kind: 'invalid',
            reason: "A published letter needs Furret's reply",
          };
        }

        if (target !== row.status) {
          // Bringing a dropped one back must not give the player two slots.
          if (row.status === 'dropped') {
            const held = await ops.countSubmissions(row.kind, ACTIVE, {
              userUuid: row.userUuid,
              excludeId: id,
            });
            if (held > 0) {
              throw new ConflictError(
                ApiErrorCode.FURRET_SUBMISSION_QUOTA,
                `Player already has another ${row.kind} in issue ${row.issue}`,
              );
            }
          }
          if (target === 'finalist') {
            await this.assertRoom(
              ops.countSubmissions('foto', ['finalist'], { excludeId: id }),
              FURRET_MAX_FINALISTS,
              'finalists',
            );
          }
          if (target === 'published') {
            await this.assertRoom(
              ops.countSubmissions('carta', ['published'], { excludeId: id }),
              FURRET_MAX_PUBLISHED_LETTERS,
              'published letters',
            );
          }
          if (target === 'winner') await ops.demoteWinners(id);
        }

        await ops.updateSubmission(id, {
          status: target === row.status ? undefined : target,
          reply: patch.reply === undefined ? undefined : reply,
        });
        const updated = await ops.findSubmission(id);
        return {
          kind: 'ok',
          submission: toView(updated as FurretSubmissionRow),
        };
      },
    );
  }

  /** Winner, finalists and published letters of an issue: all readers may see. */
  async getShowcase(issue: number): Promise<FurretShowcase> {
    const empty: FurretShowcase = {
      winnerPhoto: null,
      finalistPhotos: [],
      letters: [],
    };
    try {
      const rows = await this.repo.listShowcase(issue);
      return {
        winnerPhoto: toPublicOrNull(rows.find((r) => r.status === 'winner')),
        finalistPhotos: rows
          .filter((r) => r.status === 'finalist')
          .map(toPublic),
        letters: rows.filter((r) => r.status === 'published').map(toPublic),
      };
    } catch (error) {
      // Portada must still load if this block cannot (e.g. the submissions
      // table is not migrated yet): same skip-on-failure rule as the server feed.
      this.logger.warn(
        `Showcase of issue ${issue} unavailable: ${(error as Error).message}`,
      );
      return empty;
    }
  }

  private async assertRoom(
    others: Promise<number>,
    max: number,
    label: string,
  ): Promise<void> {
    if ((await others) >= max) {
      throw new ConflictError(
        ApiErrorCode.FURRET_LIMIT_REACHED,
        `At most ${max} ${label} per issue`,
      );
    }
  }
}

function toPublicOrNull(
  row: FurretSubmissionRow | undefined,
): FurretPublicSubmission | null {
  return row ? toPublic(row) : null;
}
