import { Inject, Injectable } from '@nestjs/common';
import {
  BIDKEA_EDITIONS_REPOSITORY_TOKEN,
  BIDKEA_PIECES_REPOSITORY_TOKEN,
} from '@api/_utils/repositories/interfaces/repository.token';
import type {
  IBidkeaPiecesRepository,
  PieceRow,
} from '../repositories/interfaces/pieces.repository.interface';
import type { IBidkeaEditionsRepository } from '../repositories/interfaces/editions.repository.interface';
import type { BidkeaPiece } from '../dto/bidkea-responses.dto';
import type { BidkeaEdition } from '../dto/editions.dto';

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
    @Inject(BIDKEA_EDITIONS_REPOSITORY_TOKEN)
    private readonly editions: IBidkeaEditionsRepository,
  ) {}

  async list(): Promise<BidkeaPiece[]> {
    return (await this.pieces.findActive()).map(toPublicPiece);
  }

  /** Runs of pieces on sale, in catalogue order; `mine` only for the signed-in caller. */
  async listEditions(viewerUuid?: string): Promise<BidkeaEdition[]> {
    return (await this.editions.listForCatalogue(viewerUuid)).map((e) => ({
      slug: e.slug,
      serie: e.serie,
      tirada: e.tirada,
      taken: e.taken,
      startsAt: e.startsAt.toISOString(),
      endsAt: e.endsAt.toISOString(),
      soldOutAt: e.soldOutAt?.toISOString() ?? null,
      mine: e.mine
        ? {
            number: e.mine.number,
            boughtAt: e.mine.boughtAt?.toISOString() ?? null,
          }
        : null,
    }));
  }
}
