import { Inject, Injectable } from '@nestjs/common';
import { BIDKEA_PIECES_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
} from '../repositories/interfaces/pieces.repository.interface';
import type { BidkeaPiece } from '../dto/bidkea-responses.dto';

/** Public mapping of a stored piece: no skin id, no buyer data. */
export function toPublicPiece(row: PieceRow): BidkeaPiece {
  return {
    slug: row.slug,
    name: row.name,
    description: row.description,
    room: row.room,
    price: row.price,
    size: { w: row.w, h: row.h, d: row.d },
    code: row.code,
    order: row.sortOrder,
    skinType: row.skinType,
  };
}

@Injectable()
export class BidkeaCatalogueService {
  constructor(
    @Inject(BIDKEA_PIECES_REPOSITORY_TOKEN)
    private readonly pieces: IBidkeaPiecesRepository,
  ) {}

  async list(): Promise<BidkeaPiece[]> {
    return (await this.pieces.findActive()).map(toPublicPiece);
  }
}
