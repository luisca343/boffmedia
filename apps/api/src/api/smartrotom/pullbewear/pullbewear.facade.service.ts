import { Inject, Injectable } from '@nestjs/common';
import { PULLBEWEAR_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { StarbankHouseAccountService } from '../starbank/services/starbank-house-account.service';
import {
  collectionById,
  daysLeft,
  PB_COLLECTIONS,
  PB_GARMENTS,
  PB_SETS,
  quoteScope,
  saleState,
  setShares,
} from './catalogue';
import { CheckoutDto, QuoteDto } from './dto/pullbewear.dto';
import {
  PbCatalogue,
  PbQuote,
  PbTicket,
  PbWardrobeItem,
} from './entities/pullbewear.entity';
import type { IPullbewearRepository } from './repositories/interfaces/pullbewear.repository.interface';
import { BasketService } from './services/basket.service';
import { CheckoutService } from './services/checkout.service';

/** Wires the catalogue, the basket pricing, the checkout and the reads. No logic of its own. */
@Injectable()
export class PullbewearFacadeService {
  constructor(
    @Inject(PULLBEWEAR_REPOSITORY_TOKEN)
    private readonly repository: IPullbewearRepository,
    private readonly basket: BasketService,
    private readonly checkoutService: CheckoutService,
    private readonly houseAccounts: StarbankHouseAccountService,
  ) {}

  /** The public shape: no skin id, no carrier item. */
  getCatalogue(now: Date = new Date()): PbCatalogue {
    return {
      collections: PB_COLLECTIONS.map((c) => ({
        id: c.id,
        name: c.name,
        accent: c.accent,
        saleState: saleState(c, now),
        daysLeft: daysLeft(c, now),
        saleEnd: c.saleEnd ?? null,
      })),
      garments: PB_GARMENTS.filter((g) => collectionById(g.collectionId)).map(
        (g) => ({
          id: g.id,
          collectionId: g.collectionId,
          slot: g.slot,
          name: g.name,
          ref: g.ref,
          description: g.description,
          price: g.price,
          asset: g.asset,
        }),
      ),
      sets: PB_SETS.filter((set) => collectionById(set.collectionId)).map(
        (set) => {
          const shares = setShares(set);
          return {
            id: set.id,
            collectionId: set.collectionId,
            name: set.name,
            ref: set.ref,
            price: set.price,
            items: set.items.map((garmentId) => ({
              garmentId,
              share: shares[garmentId],
            })),
          };
        },
      ),
    };
  }

  async getWardrobe(uuid: string): Promise<PbWardrobeItem[]> {
    const rows = await this.repository.findWardrobe(uuid);
    return rows.map((r) => ({
      garmentId: r.garmentId,
      origin: r.origin,
      createdAt: r.createdAt.toISOString(),
      pricePaid: r.pricePaid,
      inventoryId: r.inventoryId,
      state:
        r.amount !== null && (r.used ?? 0) < r.amount ? 'pending' : 'delivered',
      deliveredAt: r.deliveredAt ? r.deliveredAt.toISOString() : null,
    }));
  }

  async quote(
    uuid: string,
    lines: QuoteDto['lines'],
    now: Date = new Date(),
  ): Promise<PbQuote> {
    const owned = await this.repository.ownedAmong(
      quoteScope(lines.map((l) => l.garmentId)).map((garmentId) => ({
        uuid,
        garmentId,
      })),
    );
    const quote = this.basket.quote(
      lines,
      owned.map((o) => o.garmentId),
      now,
    );
    return {
      lines: quote.lines.map((l) => ({
        garmentId: l.garmentId,
        status: l.status,
        price: l.price,
        listPrice: l.listPrice,
      })),
      total: quote.total,
      sets: quote.sets,
      balance: await this.houseAccounts.playerMainBalance(uuid),
    };
  }

  async checkout(uuid: string, dto: CheckoutDto): Promise<PbTicket> {
    return this.checkoutService.checkout(uuid, dto);
  }
}
