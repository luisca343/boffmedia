import { Inject, Injectable } from '@nestjs/common';
import {
  BIDKEA_PIECES_REPOSITORY_TOKEN,
  BIDKEA_SAVED_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import { NotFoundError } from '@/common/errors/domain-error';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import type { IBidkeaPiecesRepository } from '../repositories/interfaces/pieces.repository.interface';
import type { IBidkeaSavedRepository } from '../repositories/interfaces/saved.repository.interface';
import type { BidkeaSavedPiece } from '../dto/saved.dto';
import { toPublicPiece } from './catalogue.service';

/** Guardados: the pieces a player marked with the heart, by slug (never by uuid in the path). */
@Injectable()
export class BidkeaSavedService {
  constructor(
    @Inject(BIDKEA_SAVED_REPOSITORY_TOKEN)
    private readonly saved: IBidkeaSavedRepository,
    @Inject(BIDKEA_PIECES_REPOSITORY_TOKEN)
    private readonly pieces: IBidkeaPiecesRepository,
  ) {}

  /** Newest first. Pieces taken off sale stay listed with `active: false`. */
  async list(uuid: string): Promise<BidkeaSavedPiece[]> {
    return (await this.saved.listByUuid(uuid)).map((row) => ({
      ...toPublicPiece(row.piece),
      active: row.piece.active,
      savedAt: row.savedAt.toISOString(),
    }));
  }

  /** Idempotent. Only a piece on sale can be saved. */
  async save(uuid: string, slug: string): Promise<void> {
    const [piece] = await this.pieces.findBySlugs([slug]);
    if (!piece?.active) {
      throw new NotFoundError(
        ApiErrorCode.BIDKEA_PIECE_UNAVAILABLE,
        `Bidkea piece "${slug}" is not on sale`,
      );
    }
    await this.saved.add(uuid, piece.id);
  }

  /** Idempotent: removing an unknown or unsaved piece changes nothing. Works for pieces off sale. */
  async unsave(uuid: string, slug: string): Promise<void> {
    const [piece] = await this.pieces.findBySlugs([slug]);
    if (!piece) return;
    await this.saved.remove(uuid, piece.id);
  }
}
